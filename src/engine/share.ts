/** Class links and result codes. No database: everything travels inside the text. */
import { isLang, type Lang } from './languages';
import type { FnResult } from './score';

export interface Assignment {
  title: string;
  code: string;
  seed: number;
  lang?: Lang;
  inputs?: string;
}

export interface Result {
  name: string;
  assignment: string;
  self: number;
  results: FnResult[];
}

const toB64 = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

export async function pack(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  return toB64(await pipe(bytes, new CompressionStream('deflate-raw')));
}

export async function unpack<T>(text: string): Promise<T> {
  const bytes = await pipe(fromB64(text.trim()), new DecompressionStream('deflate-raw'));
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

export function isAssignment(v: any): v is Assignment {
  return typeof v?.title === 'string' && typeof v?.code === 'string' && Number.isFinite(v?.seed) &&
    (v.lang === undefined || isLang(v.lang)) && (v.inputs === undefined || typeof v.inputs === 'string');
}

export function isResult(v: any): v is Result {
  return (
    typeof v?.name === 'string' &&
    typeof v?.assignment === 'string' &&
    Number.isFinite(v?.self) &&
    Array.isArray(v?.results) &&
    v.results.every((r: any) => typeof r?.fn === 'string')
  );
}
