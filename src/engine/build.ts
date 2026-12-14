/** Turns source code into playable rounds. Every bug is proven by running it. */
import type { ProgramLang } from './languages';
import { candidateInputs } from './inputs';
import { findFunctions, mutantsFor, type Fn, type Mutant } from './mutate';
import { seeded, shuffle, type Rng } from './random';

/** Returns one printed result per input, or null if the code hung or did not load. */
export type Runner = (source: string, fn: string, inputs: unknown[][]) => Promise<string[] | null>;

export interface Proven extends Mutant {
  /** inputs on which original and mutant disagree */
  killers: { args: unknown[]; original: string; mutant: string }[];
}

export interface Claim {
  args: unknown[];
  shown: string;
  actual: string;
}

export interface Round {
  /** set for whole programs; absent for JavaScript functions */
  lang?: ProgramLang;
  fn: Fn;
  code: string;
  spot: Proven;
  trap: Proven;
  truth: { claims: Claim[]; lie: number };
  all: Proven[];
}

export interface Skipped {
  name: string;
  why: string;
}

export const call = (fn: string, args: unknown[]) => `${fn}(${args.map((a) => JSON.stringify(a)).join(', ')})`;

/** How an input is written on screen: a function call, or the text typed into a program. */
export const show = (round: Round, args: unknown[]) =>
  round.lang ? `input ${JSON.stringify(args[0])}` : call(round.fn.name, args);

export async function proveFunction(
  code: string,
  fn: Fn,
  run: Runner,
  rng: Rng,
  extra: unknown[][] = [],
): Promise<{ round: Round } | { skipped: Skipped }> {
  const skip = (why: string) => ({ skipped: { name: fn.name, why } });
  const inputs = [...extra.filter((a) => Array.isArray(a)), ...candidateInputs(fn, rng)];
  const original = await run(code, fn.name, inputs);
  if (!original) return skip('it did not finish running in the sandbox');
  const again = await run(code, fn.name, inputs);
  if (!again || again.some((v, i) => v !== original[i])) return skip('it gives different answers each run');
  const usable = inputs.map((_, i) => i).filter((i) => !original[i].startsWith('throws'));
  if (usable.length < 4) return skip('not enough inputs run without an error');

  const all: Proven[] = [];
  for (const m of mutantsFor(code, fn)) {
    const out = await run(m.source, fn.name, inputs);
    if (!out) continue;
    const killers = usable
      .filter((i) => out[i] !== original[i])
      .map((i) => ({ args: inputs[i], original: original[i], mutant: out[i] }));
    if (killers.length) all.push({ ...m, killers });
  }
  if (all.length < 2) return skip('fewer than two changes alter its behaviour');

  const mixed = shuffle(all, rng);
  const spot = mixed[0];
  const rest = mixed.slice(1);
  // the trap is the hardest remaining bug on a different line, if there is one
  const trap = [...rest].sort(
    (a, b) => Number(a.line === spot.line) - Number(b.line === spot.line) || a.killers.length - b.killers.length,
  )[0];

  // the lie is what a buggy version would have returned, so it sounds believable
  const lieFrom = shuffle(all.flatMap((m) => m.killers), rng).find((k) => !k.mutant.startsWith('throws'));
  if (!lieFrom) return skip('no believable false statement could be made');
  const lieKey = JSON.stringify(lieFrom.args);
  const claims: Claim[] = [{ args: lieFrom.args, shown: lieFrom.mutant, actual: lieFrom.original }];
  const seenOutputs = new Set([lieFrom.original]);
  const truths = shuffle(usable, rng).filter((i) => JSON.stringify(inputs[i]) !== lieKey);
  for (const distinct of [true, false]) {
    for (const i of truths) {
      if (claims.length === 4) break;
      if (claims.some((c) => JSON.stringify(c.args) === JSON.stringify(inputs[i]))) continue;
      if (distinct && seenOutputs.has(original[i])) continue;
      seenOutputs.add(original[i]);
      claims.push({ args: inputs[i], shown: original[i], actual: original[i] });
    }
  }
  if (claims.length < 4) return skip('not enough different inputs');
  const ordered = shuffle(claims, rng);
  return {
    round: {
      fn,
      code,
      spot,
      trap,
      all,
      truth: { claims: ordered, lie: ordered.findIndex((c) => c.shown !== c.actual) },
    },
  };
}

export async function buildRounds(
  code: string,
  run: Runner,
  seed: number,
  extraFor: (fn: Fn) => Promise<unknown[][]> = async () => [],
  max = 3,
): Promise<{ rounds: Round[]; skipped: Skipped[] }> {
  if (code.length > 12000) throw new Error('Please paste under 12,000 characters.');
  const fns = findFunctions(code);
  if (!fns.length) throw new Error('No top-level functions found. Paste plain JavaScript functions.');
  const rng = seeded(seed);
  const rounds: Round[] = [];
  const skipped: Skipped[] = [];
  for (const fn of fns) {
    if (rounds.length === max) break;
    const result = await proveFunction(code, fn, run, rng, await extraFor(fn));
    if ('round' in result) rounds.push(result.round);
    else skipped.push(result.skipped);
  }
  return { rounds, skipped };
}
