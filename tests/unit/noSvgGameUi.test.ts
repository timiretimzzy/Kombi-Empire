import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('game UI SVG restriction', () => {
  it('scans all source, entry, and public asset roots and finds no SVG output', () => {
    const script = resolve(process.cwd(), 'scripts/check-no-svg-game-ui.mjs');
    const result = spawnSync(process.execPath, [script], {
      cwd: process.cwd(),
      encoding: 'utf8',
    });

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain(
      'SVG audit scan roots: src, index.html, play/index.html, public'
    );
    expect(result.stdout).toContain('PASS: no SVG game UI markup');
  }, 60_000);
});
