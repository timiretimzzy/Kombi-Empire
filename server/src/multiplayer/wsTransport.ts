import crypto from 'node:crypto';
import type http from 'node:http';
import type net from 'node:net';

/**
 * KE-MP1 — Zero-Dependency RFC 6455 WebSocket Server Transport
 * ------------------------------------------------------------
 * Handles HTTP 101 Upgrade handshakes, masked client frame decoding, fragmented
 * text frames, ping/pong keepalives, close frames, and strict payload caps
 * (`8 KB` default) directly on Node's `http.Server`.
 */

const WS_MAGIC_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_FRAME_PAYLOAD_BYTES = 8_192;

export interface WsConnection {
  readonly id: string;
  readonly remoteIp: string;
  readonly req: http.IncomingMessage;
  isOpen(): boolean;
  sendText(text: string): void;
  sendPing(): void;
  close(code?: number, reason?: string): void;
  onMessage(handler: (text: string) => void): void;
  onPong(handler: () => void): void;
  onClose(handler: (code: number, reason: string) => void): void;
}

function encodeServerFrame(opcode: number, payload: Buffer): Buffer {
  const len = payload.length;
  let header: Buffer;
  if (len < 126) {
    header = Buffer.allocUnsafe(2);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = len;
  } else if (len < 65536) {
    header = Buffer.allocUnsafe(4);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 126;
    header.writeUInt16BE(len, 2);
  } else {
    header = Buffer.allocUnsafe(10);
    header[0] = 0x80 | (opcode & 0x0f);
    header[1] = 127;
    header.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([header, payload]);
}

export function acceptWebSocketUpgrade(
  req: http.IncomingMessage,
  socket: net.Socket,
  head: Buffer,
  remoteIp: string
): WsConnection | null {
  const upgrade = String(req.headers.upgrade ?? '').toLowerCase();
  const wsKey = req.headers['sec-websocket-key'];
  const wsVersion = req.headers['sec-websocket-version'];
  if (upgrade !== 'websocket' || typeof wsKey !== 'string' || !wsKey || wsVersion !== '13') {
    socket.write('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
    socket.destroy();
    return null;
  }

  const acceptKey = crypto
    .createHash('sha1')
    .update(wsKey.trim() + WS_MAGIC_GUID)
    .digest('base64');

  socket.setNoDelay(true);
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      `Sec-WebSocket-Accept: ${acceptKey}\r\n\r\n`
  );

  const id = crypto.randomUUID();
  let open = true;
  let rxBuffer: Buffer<ArrayBufferLike> = Buffer.alloc(0);
  let fragChunks: Buffer[] = [];
  let fragOpcode = 0;

  let messageHandler: ((text: string) => void) | null = null;
  let pongHandler: (() => void) | null = null;
  let closeHandler: ((code: number, reason: string) => void) | null = null;

  const emitClose = (code: number, reason: string): void => {
    if (!open) return;
    open = false;
    closeHandler?.(code, reason);
  };

  const safeWrite = (buf: Buffer): void => {
    if (!open || socket.destroyed || !socket.writable) return;
    try {
      socket.write(buf);
    } catch {
      emitClose(1006, 'write_error');
      socket.destroy();
    }
  };

  const close = (code = 1000, reason = ''): void => {
    if (!open) return;
    const reasonBuf = Buffer.from(reason.slice(0, 100), 'utf8');
    const payload = Buffer.allocUnsafe(2 + reasonBuf.length);
    payload.writeUInt16BE(code, 0);
    reasonBuf.copy(payload, 2);
    safeWrite(encodeServerFrame(0x8, payload));
    emitClose(code, reason);
    socket.end();
  };

  const processBuffer = (): void => {
    while (open && rxBuffer.length >= 2) {
      const b0 = rxBuffer[0];
      const b1 = rxBuffer[1];
      const fin = (b0 & 0x80) !== 0;
      const opcode = b0 & 0x0f;
      const masked = (b1 & 0x80) !== 0;
      let payloadLen = b1 & 0x7f;
      let offset = 2;

      if (!masked) {
        close(1002, 'Client frames must be masked');
        return;
      }

      if (payloadLen === 126) {
        if (rxBuffer.length < 4) return;
        payloadLen = rxBuffer.readUInt16BE(2);
        offset = 4;
      } else if (payloadLen === 127) {
        if (rxBuffer.length < 10) return;
        const bigLen = rxBuffer.readBigUInt64BE(2);
        if (bigLen > BigInt(MAX_FRAME_PAYLOAD_BYTES)) {
          close(1009, 'Message too large');
          return;
        }
        payloadLen = Number(bigLen);
        offset = 10;
      }

      if (payloadLen > MAX_FRAME_PAYLOAD_BYTES) {
        close(1009, 'Message too large');
        return;
      }

      const totalLen = offset + 4 + payloadLen;
      if (rxBuffer.length < totalLen) return;

      const maskKey = rxBuffer.subarray(offset, offset + 4);
      const maskedPayload = rxBuffer.subarray(offset + 4, totalLen);
      const payload = Buffer.allocUnsafe(payloadLen);
      for (let i = 0; i < payloadLen; i += 1) {
        payload[i] = maskedPayload[i] ^ maskKey[i & 3];
      }
      rxBuffer = rxBuffer.subarray(totalLen);

      if (opcode === 0x8) {
        // Close frame
        const code = payload.length >= 2 ? payload.readUInt16BE(0) : 1000;
        const reason = payload.length > 2 ? payload.subarray(2).toString('utf8') : '';
        close(code, reason);
        return;
      }
      if (opcode === 0x9) {
        // Ping -> Pong
        safeWrite(encodeServerFrame(0xa, payload));
        continue;
      }
      if (opcode === 0xa) {
        // Pong
        pongHandler?.();
        continue;
      }
      if (opcode === 0x1 || opcode === 0x0) {
        if (opcode === 0x1) {
          fragOpcode = 0x1;
          fragChunks = [payload];
        } else if (fragOpcode === 0x1) {
          fragChunks.push(payload);
        } else {
          close(1002, 'Unexpected continuation frame');
          return;
        }

        const totalFragBytes = fragChunks.reduce((sum, c) => sum + c.length, 0);
        if (totalFragBytes > MAX_FRAME_PAYLOAD_BYTES) {
          close(1009, 'Fragmented message too large');
          return;
        }

        if (fin) {
          const full = fragChunks.length === 1 ? fragChunks[0] : Buffer.concat(fragChunks);
          fragChunks = [];
          fragOpcode = 0;
          messageHandler?.(full.toString('utf8'));
        }
        continue;
      }

      // Reject binary or unknown opcodes
      close(1003, 'Unsupported frame opcode');
      return;
    }
  };

  socket.on('data', (chunk: Buffer) => {
    if (!open) return;
    rxBuffer = rxBuffer.length === 0 ? chunk : Buffer.concat([rxBuffer, chunk]);
    if (rxBuffer.length > MAX_FRAME_PAYLOAD_BYTES * 4) {
      close(1009, 'Receive buffer overflow');
      return;
    }
    processBuffer();
  });

  socket.on('close', () => emitClose(1006, 'socket_closed'));
  socket.on('error', () => emitClose(1006, 'socket_error'));

  if (head && head.length > 0) {
    rxBuffer = Buffer.from(head);
    queueMicrotask(() => processBuffer());
  }

  return {
    id,
    remoteIp,
    req,
    isOpen: () => open && !socket.destroyed && socket.writable,
    sendText(text: string) {
      safeWrite(encodeServerFrame(0x1, Buffer.from(text, 'utf8')));
    },
    sendPing() {
      safeWrite(encodeServerFrame(0x9, Buffer.alloc(0)));
    },
    close,
    onMessage(handler) {
      messageHandler = handler;
    },
    onPong(handler) {
      pongHandler = handler;
    },
    onClose(handler) {
      closeHandler = handler;
    },
  };
}
