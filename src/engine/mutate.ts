/** Finds top-level functions and plants one small change at a time in them. */
import { parse } from '@babel/parser';

export interface Fn {
  name: string;
  params: string[];
  start: number;
  end: number;
  source: string;
  node: any;
}

export interface Mutant {
  id: string;
  fn: string;
  /** 1-based line inside the function */
  line: number;
  before: string;
  after: string;
  note: string;
  /** whole file with the change applied */
  source: string;
  /** just the changed function */
  fnSource: string;
}

const SWAP: Record<string, string> = {
  '<': '<=', '<=': '<', '>': '>=', '>=': '>',
  '===': '!==', '!==': '===', '==': '!=', '!=': '==',
  '+': '-', '-': '+', '*': '+', '/': '*',
  '&&': '||', '||': '&&',
};

export function walk(node: any, visit: (n: any) => void) {
  if (!node || typeof node.type !== 'string') return;
  visit(node);
  for (const key of Object.keys(node)) {
    if (key.endsWith('Comments')) continue;
    const v = node[key];
    if (Array.isArray(v)) v.forEach((c) => walk(c, visit));
    else if (v && typeof v.type === 'string') walk(v, visit);
  }
}

export function findFunctions(code: string): Fn[] {
  const ast = parse(code, { sourceType: 'script', errorRecovery: false });
  const out: Fn[] = [];
  const add = (name: string, fn: any, outer: any) =>
    out.push({
      name,
      params: fn.params.map((p: any) => p.name ?? p.left?.name ?? p.argument?.name ?? 'arg'),
      start: outer.start,
      end: outer.end,
      source: code.slice(outer.start, outer.end),
      node: fn,
    });
  for (const s of ast.program.body as any[]) {
    if (s.type === 'FunctionDeclaration' && s.id) add(s.id.name, s, s);
    if (s.type === 'VariableDeclaration') {
      for (const d of s.declarations) {
        if (d.id.type === 'Identifier' && /Function/.test(d.init?.type ?? '')) add(d.id.name, d.init, s);
      }
    }
  }
  return out;
}

export function mutantsFor(code: string, fn: Fn): Mutant[] {
  const found: Mutant[] = [];
  const make = (start: number, end: number, after: string, note: string) => {
    const before = code.slice(start, end);
    const source = code.slice(0, start) + after + code.slice(end);
    try {
      parse(source, { sourceType: 'script' });
    } catch {
      return;
    }
    found.push({
      id: `${fn.name}:${start}:${after}`,
      fn: fn.name,
      line: code.slice(fn.start, start).split('\n').length,
      before,
      after,
      note,
      source,
      fnSource: source.slice(fn.start, fn.end + after.length - before.length),
    });
  };

  walk(fn.node.body, (n) => {
    if ((n.type === 'BinaryExpression' || n.type === 'LogicalExpression') && SWAP[n.operator]) {
      // the operator sits between the two operands; skip brackets and spaces
      const gap = code.slice(n.left.end, n.right.start);
      const at = gap.indexOf(n.operator);
      if (at >= 0) {
        const s = n.left.end + at;
        make(s, s + n.operator.length, SWAP[n.operator], `${n.operator} became ${SWAP[n.operator]}`);
      }
    }
    if (n.type === 'NumericLiteral' && Number.isInteger(n.value)) {
      make(n.start, n.end, String(n.value + 1), `${n.value} became ${n.value + 1}`);
    }
    if (n.type === 'IfStatement') {
      const test = code.slice(n.test.start, n.test.end);
      make(n.test.start, n.test.end, `!(${test})`, 'the condition was flipped');
    }
  });
  return found;
}
