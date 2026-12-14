/** Invents argument lists without any AI, by reading how each parameter is used. */
import { type Fn, walk } from './mutate';
import { type Rng, shuffle } from './random';

type Kind = 'number' | 'string' | 'array' | 'object';

export function candidateInputs(fn: Fn, rng: Rng, limit = 90): unknown[][] {
  const numbers = new Set<number>([0, 1, -1, 2, 3, 5, 10, 100]);
  const strings = new Set<string>(['', 'a', 'abc', 'Hello World']);
  const kind: Record<string, Kind> = {};
  const props: Record<string, Set<string>> = {};
  const elementProps = new Set<string>();

  walk(fn.node, (n) => {
    if (n.type === 'NumericLiteral') [n.value - 1, n.value, n.value + 1].forEach((v) => numbers.add(v));
    if (n.type === 'StringLiteral') strings.add(n.value);
    if (n.type === 'ForOfStatement' && n.right.type === 'Identifier') kind[n.right.name] ??= 'array';
    if (n.type === 'MemberExpression' && n.object.type === 'Identifier') {
      const obj = n.object.name;
      const p = n.computed ? null : n.property.name;
      if (['split', 'toUpperCase', 'toLowerCase', 'trim', 'charAt', 'startsWith', 'endsWith'].includes(p)) kind[obj] = 'string';
      else if (['map', 'filter', 'reduce', 'forEach', 'push', 'some', 'every', 'find', 'join'].includes(p)) kind[obj] = 'array';
      else if (p === 'length' || n.computed) kind[obj] ??= 'array';
      else if (p) {
        kind[obj] ??= 'object';
        (props[obj] ??= new Set()).add(p);
      }
    }
    if (n.type === 'MemberExpression' && !n.computed && n.object.type === 'MemberExpression' && n.object.computed) {
      elementProps.add(n.property.name);
    }
  });

  const nums = [...numbers];
  const pick = <T,>(list: T[]) => list[Math.floor(rng() * list.length)];
  const element = () =>
    elementProps.size ? Object.fromEntries([...elementProps].map((k) => [k, pick(nums)])) : pick(nums);

  const pool = (name: string): unknown[] => {
    switch (kind[name]) {
      case 'string':
        return [...strings];
      case 'array':
        return [[], ...Array.from({ length: 14 }, (_, i) => Array.from({ length: 1 + (i % 4) }, element))];
      case 'object':
        return Array.from({ length: 14 }, () =>
          Object.fromEntries([...(props[name] ?? [])].map((k) => [k, rng() < 0.15 ? true : pick(nums)])),
        );
      default:
        return shuffle(nums, rng);
    }
  };

  const pools = fn.params.map(pool);
  if (!pools.length) return [[]];
  const seen = new Map<string, unknown[]>();
  // first walk each pool on its own, then mix at random
  const longest = Math.max(...pools.map((p) => p.length));
  for (let i = 0; i < longest && seen.size < limit; i++) {
    const args = pools.map((p) => p[i % p.length]);
    seen.set(JSON.stringify(args), args);
  }
  for (let i = 0; i < limit * 4 && seen.size < limit; i++) {
    const args = pools.map((p) => pick(p));
    seen.set(JSON.stringify(args), args);
  }
  return [...seen.values()];
}
