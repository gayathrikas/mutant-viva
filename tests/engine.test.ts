import vm from 'node:vm';
import { describe, expect, it } from 'vitest';
import { buildRounds, type Runner } from '../src/engine/build';
import { findFunctions, mutantsFor } from '../src/engine/mutate';
import { score, status } from '../src/engine/score';
import { SAMPLES } from '../src/samples';

// Test-only runner with a time limit. The app itself always uses the sandbox.
const run: Runner = async (source, fn, inputs) => {
  try {
    return vm.runInNewContext(
      `const f = new Function(source + "\\n;return " + fn)();
       inputs.map((a) => { try { return JSON.stringify(f(...JSON.parse(a))) ?? 'undefined'; } catch { return 'throws'; } });`,
      { source, fn, inputs: inputs.map((a) => JSON.stringify(a)) },
      { timeout: 250 },
    );
  } catch {
    return null;
  }
};

describe('engine', () => {
  it('plants one change per mutant and keeps the code valid', () => {
    const code = SAMPLES[0].code;
    const fn = findFunctions(code)[0];
    const mutants = mutantsFor(code, fn);
    expect(mutants.length).toBeGreaterThan(5);
    for (const m of mutants) expect(m.source).not.toBe(code);
  });

  it('drops a change that alters nothing and keeps the one only 8 can catch', async () => {
    const { rounds } = await buildRounds(SAMPLES[0].code, run, 7);
    const fee = rounds.find((r) => r.fn.name === 'lateFee')!;
    expect(fee.all.some((m) => m.note === '<= became <' && m.line === 3)).toBe(false);
    const eight = fee.all.find((m) => m.note === '7 became 8' && m.line === 3)!;
    expect(eight.killers.every((k) => Number(k.args[0]) > 7 && Number(k.args[0]) <= 8)).toBe(true);
  });

  it('builds playable rounds for every sample, with exactly one false claim', async () => {
    for (const sample of SAMPLES) {
      for (let seed = 1; seed <= 8; seed++) {
        const { rounds } = await buildRounds(sample.code, run, seed);
        expect(rounds.length).toBeGreaterThanOrEqual(2);
        for (const r of rounds) {
          expect(r.truth.claims.filter((c) => c.shown !== c.actual)).toHaveLength(1);
          expect(r.spot.id).not.toBe(r.trap.id);
        }
      }
    }
  });

  it('gives the same bugs for the same seed', async () => {
    const a = await buildRounds(SAMPLES[0].code, run, 42);
    const b = await buildRounds(SAMPLES[0].code, run, 42);
    expect(a.rounds.map((r) => r.spot.id)).toEqual(b.rounds.map((r) => r.spot.id));
  });

  it('scores 40, 40, 20', () => {
    expect(score({ fn: 'x', spot: true, trap: false, truth: true })).toBe(60);
    expect([status(100), status(60), status(20)]).toEqual(['Owned', 'Shaky', 'Borrowed']);
  });
});
