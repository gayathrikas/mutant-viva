/** Proves whole-program mode with real compilers on this machine instead of the web service. */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ProgramLang } from '../src/engine/languages';
import { buildProgramRound, type Exec } from '../src/engine/programs';
import { tokenMutants } from '../src/engine/tokenMutate';
import { PROGRAM_SAMPLES, SAMPLE_INPUTS } from '../src/programSamples';

const built = new Map<string, { cmd: string[]; error?: string }>();
function compile(lang: ProgramLang, source: string) {
  const key = lang + source;
  if (!built.has(key)) {
    const dir = mkdtempSync(join(tmpdir(), 'mv-'));
    const file = join(dir, { python: 'a.py', c: 'a.c', cpp: 'a.cpp', java: 'Main.java' }[lang]);
    writeFileSync(file, source);
    const steps = {
      python: null,
      c: ['gcc', file, '-o', join(dir, 'a')],
      cpp: ['g++', file, '-o', join(dir, 'a')],
      java: ['javac', '-d', dir, file],
    }[lang];
    const res = steps ? spawnSync(steps[0], steps.slice(1), { encoding: 'utf8' }) : null;
    const cmd = lang === 'python' ? ['python3', file] : lang === 'java' ? ['java', '-cp', dir, 'Main'] : [join(dir, 'a')];
    built.set(key, { cmd, error: res?.status ? res.stderr : undefined });
  }
  return built.get(key)!;
}

const exec: Exec = async (lang, source, stdin) => {
  const { cmd, error } = compile(lang, source);
  if (error) return { out: '', ok: false, compileError: error };
  try {
    const out = execFileSync(cmd[0], cmd.slice(1), { input: stdin, encoding: 'utf8', timeout: 3000, stdio: 'pipe' });
    return { out: out.trimEnd(), ok: true };
  } catch {
    return { out: 'crashes', ok: false };
  }
};

describe.each(['python', 'c', 'cpp', 'java'] as ProgramLang[])('%s programs', (lang) => {
  it('builds a playable round from the sample', async () => {
    const code = PROGRAM_SAMPLES[lang];
    for (const seed of [1, 2]) {
      const round = await buildProgramRound(code, lang, SAMPLE_INPUTS, exec, seed);
      expect(round.spot.source).not.toBe(code);
      expect(round.truth.claims.filter((c) => c.shown !== c.actual)).toHaveLength(1);
      for (const m of round.all) {
        const k = m.killers[0];
        expect((await exec(lang, m.source, k.args[0] as string)).out).not.toBe(k.original);
      }
    }
  });
});

describe('token mutator', () => {
  it('leaves includes, strings, comments and templates alone', () => {
    const code = '#include <vector>\n// a < b\nstd::vector<int> v; const char* s = "x<1";\n';
    expect(tokenMutants(code, 'cpp')).toHaveLength(0);
  });
});
