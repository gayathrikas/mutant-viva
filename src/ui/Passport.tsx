import { useEffect, useState } from 'react';
import { show, type Round, type Skipped } from '../engine/build';
import { average, score, status, type FnResult } from '../engine/score';
import type { Assignment } from '../engine/share';

function download(name: string, url: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
}

export default function Passport(props: {
  name: string;
  self: number;
  rounds: Round[];
  results: FnResult[];
  skipped: Skipped[];
  assignment: Assignment | null;
  makeCode: () => Promise<string>;
  onAgain: () => void;
}) {
  const { name, self, results, rounds } = props;
  const total = average(results.map(score));
  const [resultCode, setResultCode] = useState('');
  const [shown, setShown] = useState(0); // the measured score counts up
  useEffect(() => {
    scrollTo(0, 0);
    const from = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const k = Math.min(1, (now - from) / 1400);
      setShown(Math.round(total * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [total]);
  const weakest = [...results].sort((a, b) => score(a) - score(b))[0];

  const image = () => {
    const c = document.createElement('canvas');
    c.width = 900;
    c.height = 340 + results.length * 70;
    const g = c.getContext('2d')!;
    g.fillStyle = '#07090c';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#b6ff3c';
    g.font = '700 30px "Space Grotesk", sans-serif';
    g.fillText('MUTANT VIVA · OWNERSHIP PASSPORT', 60, 70);
    g.fillStyle = '#eef3ea';
    g.font = '700 56px "Space Grotesk", sans-serif';
    g.fillText(name, 60, 150);
    g.font = '28px "Space Grotesk", sans-serif';
    g.fillText(`Said ${self * 10}  ·  Measured ${total}`, 60, 205);
    results.forEach((r, i) => {
      const y = 290 + i * 70;
      g.fillStyle = score(r) >= 80 ? '#b6ff3c' : score(r) >= 40 ? '#ffc857' : '#ff526e';
      g.fillText(r.fn.includes(' ') ? r.fn : `${r.fn}()`, 60, y);
      g.fillText(`${status(score(r))}  ${score(r)}`, 620, y);
    });
    download('ownership-passport.png', c.toDataURL('image/png'));
  };

  // every trapped bug becomes a regression test the student keeps
  const tests = () => {
    const lines = rounds.flatMap((r, i) =>
      results[i].trap
        ? [`// catches: ${r.trap.note} on line ${r.trap.line}`, `// ${show(r, r.trap.killers[0].args)} should give ${r.trap.killers[0].original}`, '']
        : [],
    );
    download('my-mutant-tests.txt', URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain' })));
  };

  return (
    <section className="passport">
      <h1>
        {name}, here is what you <em>own</em>.
      </h1>
      <div className="gap">
        <div>
          <small>You said</small>
          <strong>{self * 10}</strong>
        </div>
        <div>
          <small>You showed</small>
          <strong className={total >= self * 10 ? 'up' : 'down'}>{shown}</strong>
        </div>
      </div>
      <div className="cards">
        {results.map((r) => (
          <article key={r.fn} className={status(score(r)).toLowerCase()}>
            <h3>{r.fn.includes(' ') ? r.fn : `${r.fn}()`}</h3>
            <b>{status(score(r))}</b> <span>{score(r)}/100</span>
            <p>
              {r.spot ? '●' : '○'} Spot &nbsp; {r.trap ? '●' : '○'} Trap &nbsp; {r.truth ? '●' : '○'} Truth
            </p>
          </article>
        ))}
      </div>
      {score(weakest) < 80 && (
        <p className="banner">
          Revise <b>{weakest.fn}</b> before your viva.
        </p>
      )}
      {props.skipped.length > 0 && (
        <p className="hint">Not tested: {props.skipped.map((s) => `${s.name} (${s.why})`).join(', ')}</p>
      )}
      <div className="row-tools">
        <button className="chip" onClick={image}>Save passport image</button>
        {results.some((r) => r.trap) && <button className="chip" onClick={tests}>Save my test cases</button>}
        {props.assignment && (
          <button className="chip" onClick={async () => setResultCode(await props.makeCode())}>
            Result code for teacher
          </button>
        )}
        <button className="go" onClick={props.onAgain}>Play again</button>
      </div>
      {resultCode && (
        <label>
          Send this to your teacher
          <textarea readOnly rows={3} value={resultCode} onFocus={(e) => e.target.select()} />
        </label>
      )}
    </section>
  );
}
