/**
 * Runs untrusted code in a Web Worker that lives inside a sandboxed iframe.
 * The iframe has no origin and its policy blocks all network access.
 * A run that takes longer than the limit is killed.
 */
import type { Runner } from '../engine/build';

const workerSource = `
const show = (v, d = 0) => {
  if (d > 6) return '…';
  if (v === undefined) return 'undefined';
  if (typeof v === 'number') return Object.is(v, -0) ? '0' : String(v);
  if (typeof v === 'bigint') return v + 'n';
  if (typeof v === 'function') return 'function';
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.slice(0, 50).map((x) => show(x, d + 1)).join(', ') + ']';
  if (v instanceof Map) return 'Map ' + show([...v], d + 1);
  if (v instanceof Set) return 'Set ' + show([...v], d + 1);
  return '{' + Object.keys(v).slice(0, 50).map((k) => k + ': ' + show(v[k], d + 1)).join(', ') + '}';
};
onmessage = async (e) => {
  const { source, fn, inputs } = e.data;
  let target;
  try { target = new Function(source + '\\n;return ' + fn + ';')(); }
  catch { postMessage(null); return; }
  const out = [];
  for (const args of inputs) {
    try { out.push(show(await target(...structuredClone(args))).slice(0, 400)); }
    catch (err) { out.push('throws ' + (err && err.name || 'Error')); }
  }
  postMessage(out);
};`;

const frameHtml = `<!doctype html><meta http-equiv="Content-Security-Policy"
content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:">
<script>
const url = URL.createObjectURL(new Blob([${JSON.stringify(workerSource).replace(/</g, '\\u003c')}], { type: 'text/javascript' }));
onmessage = (e) => {
  if (e.source !== parent) return;
  const { id, job, limit } = e.data;
  const w = new Worker(url);
  const done = (out) => { clearTimeout(t); w.terminate(); parent.postMessage({ id, out }, '*'); };
  const t = setTimeout(() => done(null), limit);
  w.onmessage = (m) => done(m.data);
  w.onerror = () => done(null);
  w.postMessage(job);
};
parent.postMessage({ ready: true }, '*');
</script>`;

let frame: Promise<HTMLIFrameElement> | null = null;
let nextId = 0;

function getFrame() {
  frame ??= new Promise((resolve, reject) => {
    const el = document.createElement('iframe');
    el.setAttribute('sandbox', 'allow-scripts');
    el.style.display = 'none';
    el.srcdoc = frameHtml;
    const onReady = (e: MessageEvent) => {
      if (e.source !== el.contentWindow || !e.data?.ready) return;
      removeEventListener('message', onReady);
      resolve(el);
    };
    addEventListener('message', onReady);
    document.body.appendChild(el);
    setTimeout(() => {
      frame = null;
      reject(new Error('The sandbox did not start. Try another browser.'));
    }, 4000);
  });
  return frame;
}

export const sandboxRun: Runner = async (source, fn, inputs) => {
  const el = await getFrame();
  const id = ++nextId;
  return new Promise((resolve) => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== el.contentWindow || e.data?.id !== id) return;
      removeEventListener('message', onMessage);
      resolve(e.data.out);
    };
    addEventListener('message', onMessage);
    el.contentWindow!.postMessage({ id, job: { source, fn, inputs }, limit: 700 }, '*');
  });
};
