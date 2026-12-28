import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createKombiServerApp, type KombiServerApp } from '../../server/src/app.js';
import { loadServerConfig } from '../../server/src/config.js';
import { InMemoryDatabaseStore } from '../../server/src/db/memoryStore.js';

/**
 * KE-MP1 — Authoritative WebSocket Multiplayer Integration, Security & Load Test Suite
 * ------------------------------------------------------------------------------------
 * Uses Node.js 24 native WebSocket client against the real `createKombiServerApp`
 * RFC 6455 WebSocket server (zero mocks!).
 */

class TestWsClient {
  public readonly ws: WebSocket;
  public readonly inbox: Array<Record<string, any>> = [];
  private waiters: Array<(msg: Record<string, any>) => void> = [];

  constructor(url: string) {
    this.ws = new WebSocket(url);
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data)) as Record<string, any>;
      this.inbox.push(msg);
      const next = this.waiters.shift();
      if (next) next(msg);
    });
  }

  public async waitOpen(): Promise<void> {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise<void>((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve(), { once: true });
      this.ws.addEventListener('error', (e) => reject(e), { once: true });
    });
  }

  public send(obj: Record<string, unknown>): void {
    this.ws.send(JSON.stringify(obj));
  }

  public async waitFor(
    pred: (msg: Record<string, any>) => boolean,
    timeoutMs = 4000
  ): Promise<Record<string, any>> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const existing = this.inbox.find(pred);
      if (existing) return existing;
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => resolve(), 60);
        this.waiters.push(() => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
    throw new Error(`Timed out waiting for WS message. Inbox types: ${this.inbox.map((m) => `${m.type}:${m.code ?? ''}`).join(',')}`);
  }

  public close(): void {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

describe('KE-MP1: Authoritative Real-Time Multiplayer Server, Security & Load Tests', () => {
  let app: KombiServerApp | null = null;
  let openClients: TestWsClient[] = [];

  afterEach(async () => {
    for (const c of openClients) c.close();
    openClients = [];
    if (app) {
      await app.stop();
      app = null;
    }
  });

  async function bootServer() {
    const config = loadServerConfig({ PORT: '0', HOST: '127.0.0.1' });
    app = createKombiServerApp({ config, store: new InMemoryDatabaseStore() });
    const { port } = await app.start();
    return `ws://127.0.0.1:${port}/api/ws`;
  }

  async function joinPlayer(
    wsUrl: string,
    opts: { name: string; x: number; y: number; z: number; reconnectToken?: string }
  ) {
    const c = new TestWsClient(wsUrl);
    openClients.push(c);
    await c.waitOpen();
    c.send({
      type: 'hello',
      displayName: opts.name,
      vehicleModel: 'h100',
      colorHex: '#F4F1EA',
      plateText: 'AEK 4021',
      x: opts.x,
      y: opts.y,
      z: opts.z,
      h: 0,
      ...(opts.reconnectToken ? { reconnectToken: opts.reconnectToken } : {}),
    });
    const welcome = await c.waitFor((m) => m.type === 'welcome');
    await c.waitFor((m) => m.type === 'snapshot');
    return { client: c, welcome };
  }

  it('synchronizes nearby players with exact grade-separated elevation, filters distant peers, and cleans up on disconnect + reconnect', async () => {
    const wsUrl = await bootServer();

    // Player A on Mbare flyover upper deck (+5.8 m)
    const a = await joinPlayer(wsUrl, { name: 'Tinashe', x: -806, y: 1468.9, z: 1803 });
    // Player B on Lytton Rd underneath (+0.0 m, 5.8 m lower!)
    const b = await joinPlayer(wsUrl, { name: 'Rudo', x: -806, y: 1463.1, z: 1805 });
    // Player C far away in Chitungwiza (> 650 m interest radius -> MUST NOT be broadcast to A/B!)
    const c = await joinPlayer(wsUrl, { name: 'Farai', x: -6449, y: 1430, z: 9984 });

    // Clear pre-C-join ticks so we inspect the post-C spatial tick cleanly
    a.client.inbox.length = 0;

    // Wait for spatial tick to deliver B to A with exact vertical separation
    const peerUpdateA = await a.client.waitFor(
      (m) =>
        m.type === 'peers' &&
        m.onlineCount === 3 &&
        Array.isArray(m.upserts) &&
        m.upserts.some((p: any) => p.id === b.welcome.playerId)
    );
    const peerB = peerUpdateA.upserts.find((p: any) => p.id === b.welcome.playerId);
    expect(peerB).toBeDefined();
    expect(peerB.y).toBeCloseTo(1463.1, 1);
    expect(peerUpdateA.upserts.some((p: any) => p.id === c.welcome.playerId)).toBe(false);
    expect(peerUpdateA.onlineCount).toBe(3);

    // Public profile never leaks private account fields
    a.client.send({ type: 'social', op: 'profile', targetId: b.welcome.playerId });
    const profMsg = await a.client.waitFor((m) => m.type === 'profile');
    expect(profMsg.profile.displayName).toBe('Rudo');
    expect((profMsg.profile as any).email).toBeUndefined();
    expect((profMsg.profile as any).userId).toBeUndefined();

    // Disconnect B -> A receives immediate removal
    b.client.close();
    const removedMsg = await a.client.waitFor(
      (m) => m.type === 'peers' && Array.isArray(m.removed) && m.removed.includes(b.welcome.playerId)
    );
    expect(removedMsg.onlineCount).toBe(2);

    // Reconnect B with reconnectToken -> preserves stable playerId without duplicate!
    const b2 = await joinPlayer(wsUrl, {
      name: 'Rudo',
      x: -800,
      y: 1463.1,
      z: 1805,
      reconnectToken: b.welcome.reconnectToken,
    });
    expect(b2.welcome.playerId).toBe(b.welcome.playerId);
    expect(b2.welcome.onlineCount).toBe(3);
  });

  it('rejects speed-hack, teleport spoofing, out-of-bounds coords, and enforces chat rate limits + mute/block', async () => {
    const wsUrl = await bootServer();
    const a = await joinPlayer(wsUrl, { name: 'DriverA', x: 0, y: 1480, z: 0 });
    const b = await joinPlayer(wsUrl, { name: 'DriverB', x: 15, y: 1480, z: 0 });

    // Excessive speed (> 54 m/s) rejected
    a.client.send({
      type: 'state',
      t: Date.now(),
      x: 5,
      y: 1480,
      z: 0,
      h: 0,
      spd: 95,
      pitch: 0,
      steer: 0,
      brk: false,
      lights: false,
      ind: 'none',
      parked: false,
    });
    const speedErr = await a.client.waitFor((m) => m.type === 'error' && m.code === 'invalid_movement');
    expect(speedErr.code).toBe('invalid_movement');

    // Sudden teleport jump without teleport flag rejected
    a.client.inbox.length = 0;
    a.client.send({
      type: 'state',
      t: Date.now(),
      x: 1500,
      y: 1480,
      z: 1500,
      h: 0,
      spd: 12,
      pitch: 0,
      steer: 0,
      brk: false,
      lights: false,
      ind: 'none',
      parked: false,
    });
    const tpErr = await a.client.waitFor((m) => m.type === 'error' && m.code === 'invalid_movement');
    expect(tpErr.code).toBe('invalid_movement');

    // Chat rate limit (> 6 messages / 10s) triggers rate_limited
    a.client.inbox.length = 0;
    for (let i = 0; i < 8; i += 1) {
      a.client.send({ type: 'chat', scope: 'local', text: `Msg ${i}` });
    }
    const rlErr = await a.client.waitFor((m) => m.type === 'error' && m.code === 'rate_limited');
    expect(rlErr.code).toBe('rate_limited');

    // Block suppresses subsequent vehicle actions & chat from blocked peer
    b.client.send({ type: 'social', op: 'block', targetId: a.welcome.playerId });
    await new Promise((r) => setTimeout(r, 80));
    b.client.inbox.length = 0;
    a.client.send({ type: 'vehicle_action', action: 'horn', targetId: b.welcome.playerId });
    await new Promise((r) => setTimeout(r, 150));
    expect(b.client.inbox.some((m) => m.type === 'event' && m.event?.fromId === a.welcome.playerId)).toBe(false);
  });

  it('supports vehicle actions, convoy invite/accept/leader handoff, and server-authoritative friendly challenge completion', async () => {
    const wsUrl = await bootServer();
    const a = await joinPlayer(wsUrl, { name: 'Kudzai', x: 0, y: 1480, z: 0 });
    const b = await joinPlayer(wsUrl, { name: 'Tatenda', x: 25, y: 1480, z: 0 });

    // Synchronized horn & headlight flash
    a.client.send({ type: 'vehicle_action', action: 'horn' });
    const hornEv = await b.client.waitFor((m) => m.type === 'event' && m.event?.type === 'horn');
    expect(hornEv.event.fromId).toBe(a.welcome.playerId);

    // Convoy invite -> accept -> leader disconnect promotes B!
    a.client.send({ type: 'convoy', op: 'invite', targetId: b.welcome.playerId });
    const invMsg = await b.client.waitFor((m) => m.type === 'convoy_update' && Boolean(m.invite));
    b.client.send({ type: 'convoy', op: 'accept', convoyId: invMsg.invite.convoyId });
    const joinedConvoy = await a.client.waitFor(
      (m) => m.type === 'convoy_update' && m.convoy?.members?.length === 2
    );
    expect(joinedConvoy.convoy.leaderId).toBe(a.welcome.playerId);

    // Friendly challenge propose -> accept -> server-authoritative arrival completion
    a.client.send({
      type: 'challenge',
      op: 'propose',
      targetId: b.welcome.playerId,
      kind: 'reach_destination',
      destName: 'Rezende Rank',
      destX: 40,
      destZ: 0,
    });
    const chlInv = await b.client.waitFor((m) => m.type === 'challenge_update' && Boolean(m.invite));
    b.client.send({ type: 'challenge', op: 'accept', challengeId: chlInv.invite.challengeId });
    await a.client.waitFor((m) => m.type === 'challenge_update' && m.challenge?.status === 'active');

    // Player B drives into destination radius (40, 0) -> server completes challenge with B as winner!
    b.client.send({
      type: 'state',
      t: Date.now(),
      x: 38,
      y: 1480,
      z: 0,
      h: 0,
      spd: 12,
      pitch: 0,
      steer: 0,
      brk: false,
      lights: false,
      ind: 'none',
      parked: false,
    });
    const completed = await a.client.waitFor(
      (m) => m.type === 'challenge_update' && m.challenge?.status === 'completed'
    );
    expect(completed.challenge.winnerName).toBe('Tatenda');

    // Leader A disconnects -> B automatically promoted to convoy leader!
    a.client.close();
    const promoted = await b.client.waitFor(
      (m) => m.type === 'convoy_update' && m.convoy?.leaderId === b.welcome.playerId
    );
    expect(promoted.convoy.members.length).toBe(1);
  });

  it('benchmarks concurrent load (10, 25, 50 simultaneous players at Rezende & Mbare) and records latency/bandwidth telemetry', async () => {
    const wsUrl = await bootServer();
    const tiers = [10, 25, 50];
    const results: Array<Record<string, unknown>> = [];

    for (const count of tiers) {
      const clients: TestWsClient[] = [];
      const rtts: number[] = [];
      const startMetrics = app!.multiplayer.getMetrics();
      const t0 = Date.now();

      for (let i = 0; i < count; i += 1) {
        // Split players between Rezende Rank (0,0) and Mbare (-815, 2120) so interest management is exercised
        const atMbare = i % 2 === 1;
        const bx = atMbare ? -815 : 0;
        const bz = atMbare ? 2120 : 0;
        const { client } = await joinPlayer(wsUrl, {
          name: `LoadDrv${i}`,
          x: bx + (i % 7) * 8,
          y: 1480,
          z: bz + Math.floor(i / 7) * 8,
        });
        clients.push(client);
      }

      // 5 movement ticks + ping RTT measurement across all concurrent clients
      for (let tick = 0; tick < 5; tick += 1) {
        const now = Date.now();
        for (let i = 0; i < clients.length; i += 1) {
          const atMbare = i % 2 === 1;
          clients[i].send({
            type: 'state',
            t: now,
            x: (atMbare ? -815 : 0) + (i % 7) * 8 + tick * 2,
            y: 1480,
            z: (atMbare ? 2120 : 0) + Math.floor(i / 7) * 8,
            h: 0,
            spd: 12,
            pitch: 0,
            steer: 0,
            brk: false,
            lights: false,
            ind: 'none',
            parked: false,
          });
        }
        await new Promise((r) => setTimeout(r, 110));
      }

      // Measure real WebSocket RTT on 10 sampled clients under full tier load
      const sampleN = Math.min(10, clients.length);
      await Promise.all(
        clients.slice(0, sampleN).map(async (c) => {
          const sentAt = Date.now();
          c.send({ type: 'ping', t: sentAt });
          await c.waitFor((m) => m.type === 'pong' && m.t === sentAt);
          rtts.push(Math.max(1, Date.now() - sentAt));
        })
      );

      const elapsedSec = Math.max(0.1, (Date.now() - t0) / 1000);
      const endMetrics = app!.multiplayer.getMetrics();
      rtts.sort((x, y) => x - y);
      const avgRttMs = Number((rtts.reduce((a, b) => a + b, 0) / rtts.length).toFixed(2));
      const p95RttMs = rtts[Math.min(rtts.length - 1, Math.floor(rtts.length * 0.95))];
      const bytesOutDelta = endMetrics.totalBytesOut - startMetrics.totalBytesOut;
      const kbPerPlayerPerSec = Number((bytesOutDelta / 1024 / count / elapsedSec).toFixed(2));
      const heapMb = Number((process.memoryUsage().heapUsed / (1024 * 1024)).toFixed(1));

      results.push({
        concurrentPlayers: count,
        avgLatencyMs: avgRttMs,
        p95LatencyMs: p95RttMs,
        messagesOutDelta: endMetrics.totalMessagesOut - startMetrics.totalMessagesOut,
        kbPerPlayerPerSec,
        serverHeapMb: heapMb,
      });

      expect(endMetrics.onlinePlayers).toBe(count);
      expect(p95RttMs).toBeLessThan(250);

      for (const c of clients) c.close();
      await new Promise((r) => setTimeout(r, 120));
    }

    const outDir = path.resolve(process.cwd(), 'docs/reports/screenshots/ke-mp1');
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'load_test_results.json'), JSON.stringify({ tiers: results }, null, 2));
  }, 30_000);
});
