#!/usr/bin/env node
/**
 * Kombi Empire — KE-BETA6 Native PostgreSQL Backup & Restore Drill HTTP Verifier
 * ------------------------------------------------------------------------------
 * Executes disposable Save V12 creation/history seeding (mode=seed) and post-restore
 * authentication, campaign integrity, financial value, revision, and cross-user
 * isolation checks (mode=verify) against the frozen compiled `dist-server` HTTP API.
 *
 * Usage:
 *   node scripts/staging/verify_drill_http.mjs seed   <baseUrl> <stateFile>
 *   node scripts/staging/verify_drill_http.mjs verify <baseUrl> <stateFile>
 */

import fs from 'node:fs/promises';

class CookieClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.cookie = '';
    this.csrfToken = '';
  }

  async req(method, urlPath, body) {
    const headers = {};
    if (this.cookie) headers.Cookie = this.cookie;
    if (method !== 'GET' && this.csrfToken) headers['X-CSRF-Token'] = this.csrfToken;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const res = await fetch(`${this.baseUrl}${urlPath}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const pair = setCookie.split(';')[0];
      this.cookie = pair.endsWith('=') ? '' : pair;
    }
    const text = await res.text();
    let json = {};
    try {
      json = JSON.parse(text);
    } catch {
      json = { raw: text };
    }
    if (typeof json.csrfToken === 'string') {
      this.csrfToken = json.csrfToken;
    }
    return { status: res.status, json };
  }
}

function assert(cond, message) {
  if (!cond) {
    throw new Error(`DRILL ASSERTION FAILED: ${message}`);
  }
}

function buildDisposableV12Save({ companyName, cash, day, revenueToday, storyChapter }) {
  return {
    schemaVersion: 12,
    savedAtIso: new Date().toISOString(),
    slotId: 'slot-1',
    campaignMode: 'fresh_beta',
    operatorOriginId: 'rank_protege',
    seed: 20261127,
    clock: { day, minuteOfDay: 630, speed: 1, paused: false },
    company: {
      name: companyName,
      reputation: 64,
      tierTitle: 'Corridor Contender',
      finances: {
        cash,
        revenueToday,
        expensesToday: 145,
        lifetimeRevenue: 14250,
        lifetimeExpenses: 8910,
        activeLoans: [],
      },
    },
    storyState: {
      currentChapterNumber: storyChapter,
      flags: { drill_verified_choice: true, ch1_kept_word: true },
    },
    drivingMastery: {
      smoothOperator: 2,
      harareNavigator: 2,
      dieselSaver: 1,
      lawfulPro: 2,
    },
    fleet: [
      {
        id: 'kombi-1',
        name: 'First Light',
        modelId: 'classic_h100',
        condition: 84,
        fuelLevelLitres: 42,
        odometerKm: 318.4,
      },
    ],
  };
}

async function runSeed(baseUrl, stateFile) {
  const stamp = Date.now().toString(36);
  const email = `drill-${stamp}@staging-drill.invalid`;
  const password = `DrillStrong!${stamp}#2026`;
  const expectedCash = 9145;
  const expectedDay = 14;
  const companyName = `Harare Drill Express ${stamp}`;

  const client = new CookieClient(baseUrl);
  const health = await client.req('GET', '/api/health');
  assert(health.status === 200 && health.json.ok === true, `Unexpected /api/health: ${JSON.stringify(health)}`);
  assert(health.json.database === 'postgres', `Expected database=postgres, got ${health.json.database}`);

  const reg = await client.req('POST', '/api/auth/register', {
    email,
    password,
    displayName: 'Staging Drill Operator',
  });
  assert(reg.status === 201, `Register failed (${reg.status}): ${JSON.stringify(reg.json)}`);

  // Revision 1 upload
  const snapV1 = buildDisposableV12Save({
    companyName,
    cash: 4200,
    day: 8,
    revenueToday: 310,
    storyChapter: 2,
  });
  const put1 = await client.req('PUT', '/api/saves/slot-1', {
    payload: snapV1,
    saveName: `${companyName} Rev 1`,
    expectedRevision: null,
    forceTakeover: false,
  });
  assert(put1.status === 200 && put1.json.save?.revision === 1, `Save rev 1 failed: ${JSON.stringify(put1)}`);

  // Revision 2 upload (creates real game_save_history entry!)
  const snapV2 = buildDisposableV12Save({
    companyName,
    cash: expectedCash,
    day: expectedDay,
    revenueToday: 685,
    storyChapter: 4,
  });
  const put2 = await client.req('PUT', '/api/saves/slot-1', {
    payload: snapV2,
    saveName: `${companyName} Rev 2`,
    expectedRevision: 1,
    forceTakeover: false,
  });
  assert(put2.status === 200 && put2.json.save?.revision === 2, `Save rev 2 failed: ${JSON.stringify(put2)}`);

  const hist = await client.req('GET', '/api/saves/slot-1/history');
  assert(
    hist.status === 200 && Array.isArray(hist.json.history) && hist.json.history.length >= 1,
    `Expected >= 1 save history entry, got ${JSON.stringify(hist)}`
  );

  const state = {
    email,
    password,
    companyName,
    expectedRevision: 2,
    expectedCash,
    expectedDay,
    expectedStoryChapter: 4,
    seededHistoryCount: hist.json.history.length,
  };
  await fs.writeFile(stateFile, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  console.log(
    `[drill-http:seed] OK email=${email} revision=2 cash=${expectedCash} history=${hist.json.history.length}`
  );
}

async function runVerify(baseUrl, stateFile) {
  const state = JSON.parse(await fs.readFile(stateFile, 'utf8'));
  const client = new CookieClient(baseUrl);

  const health = await client.req('GET', '/api/health');
  assert(health.status === 200 && health.json.ok === true, `Restored /api/health failed: ${JSON.stringify(health)}`);
  assert(health.json.database === 'postgres', `Restored DB not postgres: ${JSON.stringify(health)}`);

  // 10. Verify authentication with original password
  const login = await client.req('POST', '/api/auth/login', {
    email: state.email,
    password: state.password,
  });
  assert(login.status === 200, `Restored login failed (${login.status}): ${JSON.stringify(login.json)}`);

  // 11 & 12. Retrieve original Save V12 campaign & verify revision + financial values + history
  const getSave = await client.req('GET', '/api/saves/slot-1');
  assert(getSave.status === 200, `Restored save GET failed (${getSave.status}): ${JSON.stringify(getSave.json)}`);
  const save = getSave.json.save;
  const payload = getSave.json.payload;
  assert(save?.revision === state.expectedRevision, `Expected revision ${state.expectedRevision}, got ${save?.revision}`);
  assert(
    payload?.schemaVersion === 12 || save?.schemaVersion === 12,
    `Expected schemaVersion 12, got payload=${payload?.schemaVersion} save=${save?.schemaVersion}`
  );
  assert(
    payload?.company?.finances?.cash === state.expectedCash,
    `Expected cash ${state.expectedCash}, got ${payload?.company?.finances?.cash}`
  );
  assert(
    payload?.clock?.day === state.expectedDay,
    `Expected day ${state.expectedDay}, got ${payload?.clock?.day}`
  );
  assert(
    payload?.storyState?.currentChapterNumber === state.expectedStoryChapter,
    `Expected chapter ${state.expectedStoryChapter}, got ${payload?.storyState?.currentChapterNumber}`
  );

  const hist = await client.req('GET', '/api/saves/slot-1/history');
  assert(
    hist.status === 200 && Array.isArray(hist.json.history) && hist.json.history.length >= state.seededHistoryCount,
    `Restored history count mismatch: ${JSON.stringify(hist)}`
  );

  // 13. Verify strict cross-account isolation on restored DB
  const isolationClient = new CookieClient(baseUrl);
  const isoEmail = `drill-iso-${Date.now().toString(36)}@staging-drill.invalid`;
  const regIso = await isolationClient.req('POST', '/api/auth/register', {
    email: isoEmail,
    password: 'IsolationStrongPassword!2026',
    displayName: 'Isolation Verifier',
  });
  assert(regIso.status === 201, `Isolation user register failed: ${JSON.stringify(regIso)}`);

  const isoRead = await isolationClient.req('GET', '/api/saves/slot-1');
  assert(isoRead.status === 404, `ISOLATION VIOLATION: second user received ${isoRead.status} on slot-1`);

  console.log(
    `[drill-http:verify] OK login=200 revision=${save.revision} cash=${payload.company.finances.cash} day=${payload.clock.day} chapter=${payload.storyState.currentChapterNumber} history=${hist.json.history.length} isolation=404`
  );
}

const [mode, baseUrl, stateFile] = process.argv.slice(2);
if (!mode || !baseUrl || !stateFile) {
  console.error('Usage: node scripts/staging/verify_drill_http.mjs <seed|verify> <baseUrl> <stateFile>');
  process.exit(2);
}

if (mode === 'seed') {
  await runSeed(baseUrl, stateFile);
} else if (mode === 'verify') {
  await runVerify(baseUrl, stateFile);
} else {
  console.error(`Unknown mode: ${mode}`);
  process.exit(2);
}
