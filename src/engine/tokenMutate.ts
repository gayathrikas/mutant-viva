/**
 * Language-independent mutator. It splits code into tokens, so it never edits
 * inside a string, a comment or an #include line, then changes one token at a time.
 * A change that does not compile is thrown away later, when it is run.
 */
import type { ProgramLang } from './languages';
import type { Mutant } from './mutate';

interface Token {
  text: string;
  at: number;
  kind: 'word' | 'num' | 'op';
}

const SWAP: Record<string, string> = {
  '<': '<=', '<=': '<', '>': '>=', '>=': '>',
  '==': '!=', '!=': '==',
  '+': '-', '-': '+', '*': '+', '/': '*', '//': '*',
  '&&': '||', '||': '&&', and: 'or', or: 'and',
};
const TEMPLATES = new Set(['vector', 'set', 'map', 'pair', 'queue', 'stack', 'deque', 'priority_queue', 'unordered_map',
  'unordered_set', 'List', 'ArrayList', 'Map', 'HashMap', 'Set', 'HashSet', 'Queue', 'Deque']);
const NOT_A_VALUE = new Set(['return', 'int', 'char', 'float', 'double', 'long', 'void', 'bool', 'auto', 'in', 'if', 'and', 'or', 'yield']);

function tokenize(code: string, lang: ProgramLang): Token[] {
  const python = lang === 'python';
  const skip = python
    ? String.raw`#[^\n]*|[rRbBfFuU]{0,2}(?:"""[\s\S]*?"""|'''[\s\S]*?''')|[rRbBfFuU]{0,2}(?:"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')`
    : String.raw`\/\/[^\n]*|\/\*[\s\S]*?\*\/|^[ \t]*#[^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'`;
  const ops = String.raw`>>>=|<<=|>>=|\*\*=|\/\/=|>>>|->|\+\+|--|<<|>>|<=|>=|==|!=|&&|\|\||::|:=|\*\*|[+\-*\/%&|^]=|${python ? String.raw`\/\/|` : ''}[^\s\w]`;
  const re = new RegExp(`(${skip})|([A-Za-z_]\\w*)|(\\d+(?:\\.\\d+)?\\w*)|(${ops})`, 'gm');
  const out: Token[] = [];
  for (const m of code.matchAll(re)) {
    if (m[1]) continue;
    out.push({ text: m[0], at: m.index, kind: m[2] ? 'word' : m[3] ? 'num' : 'op' });
  }
  return out;
}

export function tokenMutants(code: string, lang: ProgramLang): Mutant[] {
  const tokens = tokenize(code, lang);
  const found: Mutant[] = [];
  let generic = 0; // depth inside vector<...> and friends

  tokens.forEach((t, i) => {
    const prev = tokens[i - 1];
    if (t.text === '<' && prev && TEMPLATES.has(prev.text)) return void generic++;
    if (generic && t.text === '>') return void generic--;
    if (generic && t.text === '>>') return void (generic = Math.max(0, generic - 2));

    let after: string | undefined;
    if (t.kind === 'num') {
      // "return 0" in main is an exit code, not logic
      if (/^\d+$/.test(t.text) && !(t.text === '0' && prev?.text === 'return' && lang !== 'python')) {
        after = String(Number(t.text) + 1);
      }
    } else if (Object.hasOwn(SWAP, t.text)) {
      const binary = prev && (prev.kind === 'num' || prev.text === ')' || prev.text === ']' ||
        (prev.kind === 'word' && !NOT_A_VALUE.has(prev.text)));
      if (!['+', '-', '*'].includes(t.text) || binary) after = SWAP[t.text];
    }
    if (after === undefined) return;

    const source = code.slice(0, t.at) + after + code.slice(t.at + t.text.length);
    found.push({
      id: `${t.at}:${after}`,
      fn: 'program',
      line: code.slice(0, t.at).split('\n').length,
      before: t.text,
      after,
      note: `${t.text} became ${after}`,
      source,
      fnSource: source,
    });
  });
  return found;
}
