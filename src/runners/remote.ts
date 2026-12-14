/**
 * Runs Python, C, C++ and Java on Wandbox, a free public compile service.
 * Requests go to /wandbox, which the dev server and Vercel forward.
 * Answers are cached, so replaying the same challenge is instant.
 */
import { LANGUAGES } from '../engine/languages';
import type { Exec, RunResult } from '../engine/programs';

const memory = new Map<string, RunResult>();

async function cacheKey(text: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return 'mv2:' + btoa(String.fromCharCode(...new Uint8Array(hash)));
}

export const remoteExec: Exec = async (lang, source, stdin, fresh = false) => {
  // Wandbox saves Java as prog.java, so the class cannot be public
  const code = lang === 'java' ? source.replace(/\bpublic\s+(?=(final\s+)?class\b)/g, '') : source;
  const key = await cacheKey(JSON.stringify([lang, code, stdin]));
  if (!fresh) {
    const hit = memory.get(key) ?? JSON.parse(safeGet(key) ?? 'null');
    if (hit) return hit;
  }
  let data: any;
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch('/wandbox/api/compile.json', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code, compiler: LANGUAGES[lang].compiler, stdin }),
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw new Error(String(res.status));
      data = await res.json();
      // Wandbox is overloaded, not a fault in the program: retry, and never cache it
      if (/OCI runtime|Resource temporarily unavailable/.test(JSON.stringify(data))) throw new Error('busy');
      break;
    } catch {
      if (attempt === 4) throw new Error('The online compiler is busy. Wait a minute and try again, or use JavaScript.');
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
    }
  }
  const result = readReply(data);
  memory.set(key, result);
  try {
    localStorage.setItem(key, JSON.stringify(result));
  } catch {
    /* storage full or blocked: the memory cache is enough */
  }
  return result;
};

function safeGet(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function readReply(data: any): RunResult {
  const failed = Boolean(data.signal) || String(data.status ?? '0') !== '0';
  const printed = String(data.program_output ?? '').trimEnd().slice(0, 400);
  if (failed && !printed && !data.program_error && !data.signal && data.compiler_error) {
    return { out: '', ok: false, compileError: String(data.compiler_error).slice(0, 300) };
  }
  if (data.signal === 'Killed') return { out: 'never finishes', ok: false };
  if (failed) return { out: 'crashes', ok: false };
  return { out: printed, ok: true };
}