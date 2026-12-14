/** Vercel function. The model never grades: it only suggests inputs and writes explanations. */
const PROMPTS: Record<string, (body: string) => string> = {
  inputs: (b) =>
    `Suggest up to 12 edge-case argument lists for this JavaScript function. Reply with only a JSON array of arrays; each inner array holds the arguments in order.\n\n${b}`,
  stdin: (b) =>
    `This program reads standard input. Suggest 3 valid inputs that reach different branches and boundaries. Reply with only a JSON array of strings, using \\n for new lines.\n\n${b}`,
  explain: (b) =>
    `In at most 60 words of plain English, explain to a student why this one change is a bug and what habit would catch it. Do not use markdown.\n\n${b}`,
  reteach: (b) =>
    `These are class results from a code understanding exercise. In at most 90 words, tell the teacher what to revise next and suggest one five-minute activity. Do not use markdown.\n\n${b}`,
};

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({ error: 'AI is not configured' });
  const { task, text } = req.body ?? {};
  if (!Object.hasOwn(PROMPTS, task) || typeof text !== 'string' || text.length > 4000) {
    return res.status(400).json({ error: 'Bad request' });
  }
  const model = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
  try {
    const reply = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPTS[task](text) }] }],
        ...(task === 'inputs' || task === 'stdin' ? { generationConfig: { responseMimeType: 'application/json' } } : {}),
      }),
      signal: AbortSignal.timeout(9000),
    });
    if (!reply.ok) {
      console.error('model error', reply.status, await reply.text());
      return res.status(502).json({ error: 'The model refused the request' });
    }
    const data: any = await reply.json();
    const out = (data.candidates?.[0]?.content?.parts ?? []).map((p: any) => p.text ?? '').join('');
    return res.status(200).json({ text: out });
  } catch (error) {
    console.error(error);
    return res.status(502).json({ error: 'The model did not answer' });
  }
}
