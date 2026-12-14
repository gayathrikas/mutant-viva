/** Rounds for whole programs that read input and print output, in any supported language. */
import type { Claim, Proven, Round } from './build';
import { LANGUAGES, type ProgramLang } from './languages';
import { seeded, shuffle } from './random';
import { tokenMutants } from './tokenMutate';

export interface RunResult {
  out: string;
  /** false when the program crashed or never finished */
  ok: boolean;
  compileError?: string;
}
export type Exec = (lang: ProgramLang, source: string, stdin: string, fresh?: boolean) => Promise<RunResult>;

/** Inputs are written one after another, separated by a line containing only --- */
export const splitInputs = (text: string) =>
  text.split(/^---[ \t]*$/m).map((s) => s.replace(/^\n+|\n+$/g, '')).filter(Boolean);

/** A few extra inputs made by nudging one number. No AI needed. */
export function variants(inputs: string[]): string[] {
  const out: string[] = [];
  for (const input of inputs) {
    const numbers = [...input.matchAll(/-?\d+/g)];
    const last = numbers.at(-1);
    if (!last) continue;
    for (const value of [Number(last[0]) + 1, Number(last[0]) - 1, 0]) {
      out.push(input.slice(0, last.index) + value + input.slice(last.index + last[0].length));
    }
  }
  return out;
}

export async function buildProgramRound(
  code: string,
  lang: ProgramLang,
  inputText: string,
  exec: Exec,
  seed: number,
  extra: string[] = [],
  progress: (note: string) => void = () => {},
): Promise<Round> {
  if (code.length > 12000) throw new Error('Please paste under 12,000 characters.');
  const given = splitInputs(inputText);
  if (!given.length) throw new Error('Add at least one sample input for your program.');
  const inputs = [...new Set([...given, ...extra, ...variants(given)])].slice(0, 7);

  progress('Running your program…');
  const first = await exec(lang, code, inputs[0]);
  if (first.compileError) throw new Error(`Your program does not compile: ${first.compileError}`);
  const results = [first];
  for (const input of inputs.slice(1)) results.push(await exec(lang, code, input));
  const usable = inputs.map((_, i) => i).filter((i) => results[i].ok);
  if (usable.length < 4) {
    throw new Error(`Only ${usable.length} inputs ran without an error. Add more sample inputs, separated by ---`);
  }
  const again = await exec(lang, code, inputs[usable[0]], true);
  if (again.out !== results[usable[0]].out) throw new Error('Your program prints something different each run.');

  const rng = seeded(seed);
  const candidates = shuffle(tokenMutants(code, lang), rng);
  const all: Proven[] = [];
  let tried = 0;
  for (const m of candidates) {
    if (tried === 14 || (all.length >= 3 && new Set(all.map((a) => a.line)).size > 1)) break;
    progress(`Breeding mutants… ${all.length} proven`);
    tried++;
    for (const i of usable) {
      const run = await exec(lang, m.source, inputs[i]);
      if (run.compileError) break;
      if (run.out !== results[i].out) {
        all.push({ ...m, killers: [{ args: [inputs[i]], original: results[i].out, mutant: run.out }] });
        break;
      }
    }
  }
  if (all.length < 2) throw new Error('Could not plant two bugs that change the output. Try inputs that reach more lines.');

  const spot = all[0];
  const trap = all.slice(1).find((m) => m.line !== spot.line) ?? all[1];
  const lieFrom = all.map((m) => m.killers[0]).find((k) => k.mutant !== 'crashes' && k.mutant !== 'never finishes');
  if (!lieFrom) throw new Error('Every planted bug crashed the program. Add different sample inputs.');
  const lieStdin = lieFrom.args[0] as string;

  const claims: Claim[] = [{ args: [lieStdin], shown: lieFrom.mutant, actual: lieFrom.original }];
  for (const i of shuffle(usable, rng)) {
    if (claims.length < 4 && inputs[i] !== lieStdin) {
      claims.push({ args: [inputs[i]], shown: results[i].out, actual: results[i].out });
    }
  }
  if (claims.length < 4) throw new Error('Add more sample inputs, separated by ---');
  const ordered = shuffle(claims, rng);
  const name = `${LANGUAGES[lang].label} program`;
  return {
    lang,
    fn: { name, params: ['input'], start: 0, end: code.length, source: code, node: null },
    code,
    spot,
    trap,
    all,
    truth: { claims: ordered, lie: ordered.findIndex((c) => c.shown !== c.actual) },
  };
}
