# Mutant Viva

**Spot it, trap it, see through it.** Paste your own JavaScript and find out which functions you really understand. Bugs are planted in the syntax tree and proven by running the code. No AI grades anyone.

## Run it
    npm install
    npm run dev      # open http://localhost:5173
    npm test

## Deploy (Vercel)
1. Push this folder to a GitHub repo.
2. In Vercel: Add New > Project > import the repo. The Vite preset is detected.
3. Optional, for AI extras: add `GEMINI_API_KEY` under Settings > Environment Variables, then redeploy. Set `GEMINI_MODEL` if the default is not on your account.

## Modes
- **Student:** practise on your own code, or open a class link. Levels: Spot (40), Trap (40), Truth (20).
- **Teacher:** create a class link and QR code, print a viva question sheet, collect result codes into a heatmap.

## How it works
`@babel/parser` finds change sites, one change makes one mutant, a sandboxed Web Worker runs original and mutant on the same inputs, and only mutants with different output are played.

## Limits
- Plain JavaScript, top-level pure functions. No DOM, network or database code.
- No database: class links carry the code, result codes carry scores. Both are readable and editable, so this is practice, not proctoring.
- The score has not been validated against real viva marks.

## Languages

- JavaScript: tested function by function, inside the browser.
- Python, C, C++, Java: whole programs that read input and print output. They are compiled and run on
  wandbox.org (free, no key, no uptime promise). `vite.config.ts` and `vercel.json` forward `/wandbox` to it.
- Another language: add it to `src/engine/languages.ts` with a sample in `src/programSamples.ts`.
