/** Every AI feature is optional. Any failure returns null and the app carries on. */
export async function askAi(task: 'inputs' | 'stdin' | 'explain' | 'reteach', text: string, ms = 6000): Promise<string | null> {
  try {
    const res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ task, text: text.slice(0, 4000) }),
      signal: AbortSignal.timeout(ms),
    });
    if (!res.ok) return null;
    return (await res.json()).text || null;
  } catch {
    return null;
  }
}

export async function aiInputs(source: string): Promise<unknown[][]> {
  const text = await askAi('inputs', source);
  try {
    const list = JSON.parse(text ?? '[]');
    return Array.isArray(list) ? list.filter(Array.isArray).slice(0, 12) : [];
  } catch {
    return [];
  }
}

/** Extra inputs for a whole program. */
export async function aiStdins(source: string): Promise<string[]> {
  const text = await askAi('stdin', source);
  try {
    const list = JSON.parse(text ?? '[]');
    return Array.isArray(list) ? list.filter((s): s is string => typeof s === 'string').slice(0, 3) : [];
  } catch {
    return [];
  }
}
