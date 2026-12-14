/** The scroll story: three tiny rounds anyone can play before pasting their own code. */
import { useEffect, useRef, useState } from 'react';
import { flash } from '../fx/flash';
import Code from './Code';

const lateFee = (days: number) => (days <= 0 ? 0 : days <= 7 ? days * 10 : 70 + (days - 7) * 25);
const mutant = (days: number) => (days <= 0 ? 0 : days <= 8 ? days * 10 : 70 + (days - 7) * 25);

const BROKEN = `function lateFee(days) {
  if (days <= 0) return 0;
  if (days <= 7) return days * 10;
  return 70 - (days - 7) * 25;
}`;

const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

/** Fades its children up the first time they scroll into view. */
function Reveal({ id, side = 'left', children }: { id?: string; side?: 'left' | 'right'; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => e.isIntersecting && ref.current!.classList.add('in'), { threshold: 0.3 });
    seen.observe(ref.current!);
    return () => seen.disconnect();
  }, []);
  return (
    <section ref={ref} id={id} className={'scene ' + side}>
      <div className="scene-body">{children}</div>
    </section>
  );
}

export default function Story() {
  const [pick, setPick] = useState(0);
  const [days, setDays] = useState(3);
  const [claim, setClaim] = useState<number | null>(null);
  const caught = lateFee(days) !== mutant(days);
  const claims = [
    { days: 2, says: lateFee(2) },
    { days: 10, says: lateFee(10) - 30 },
    { days: 7, says: lateFee(7) },
  ];

  useEffect(() => {
    if (caught) flash(true);
  }, [caught]);

  return (
    <div className="story">
      <Reveal>
        <p className="eyebrow">A viva for the code you did not write alone</p>
        <h1 className="huge">
          You shipped it.
          <br />
          Do you <em>own</em> it?
        </h1>
        <p className="lead">We plant one real bug in your code. Find it, trap it, then see through a lie.</p>
        <div className="row-tools">
          <button className="go" onClick={() => go('play')}>Test my own code</button>
          <button className="chip" onClick={() => go('spot')}>Play a 20-second round</button>
        </div>
      </Reveal>

      <Reveal id="spot" side="right">
        <p className="eyebrow">Level one</p>
        <h2 className="big">
          <em>Spot</em> the planted bug
        </h2>
        <Code
          source={BROKEN}
          onPick={pick === 4 ? undefined : (n) => (setPick(n), flash(n === 4))}
          right={pick === 4 ? 4 : undefined}
        />
        <p className={'verdict' + (pick === 4 ? ' good' : pick ? ' bad' : '')} aria-live="polite">
          {pick === 4 ? 'Caught. A plus had turned into a minus.' : pick ? `Line ${pick} is fine. Look again.` : 'Click the wrong line.'}
        </p>
      </Reveal>

      <Reveal id="trap">
        <p className="eyebrow">Level two</p>
        <h2 className="big">
          <em>Trap</em> it with an input
        </h2>
        <p className="lead">One copy says “up to 7 days”, the other “up to 8”. Drag until they disagree.</p>
        <label>
          Days late: <b>{days}</b>
          <input type="range" min={0} max={15} value={days} onChange={(e) => setDays(Number(e.target.value))} />
        </label>
        <div className={'versus' + (caught ? ' split' : '')}>
          <div><small>Original</small><strong>{lateFee(days)}</strong></div>
          <div><small>Mutant</small><strong>{mutant(days)}</strong></div>
        </div>
        <p className={'verdict' + (caught ? ' good' : '')} aria-live="polite">
          {caught ? 'Trapped. That input exposes the bug.' : 'Still identical.'}
        </p>
      </Reveal>

      <Reveal side="right">
        <p className="eyebrow">Level three</p>
        <h2 className="big">
          See through the <em>lie</em>
        </h2>
        <div className="claims">
          {claims.map((c, i) => (
            <button
              key={c.days}
              disabled={claim !== null}
              className={claim === null ? '' : c.says !== lateFee(c.days) ? 'right' : i === claim ? 'wrong' : ''}
              onClick={() => (setClaim(i), flash(c.says !== lateFee(c.days)))}
            >
              <code>lateFee({c.days})</code> returns <code>{c.says}</code>
            </button>
          ))}
        </div>
        <p className="verdict" aria-live="polite">
          {claim === null ? 'Two are true. Pick the lie.' : `The lie was 10 days: it returns ${lateFee(10)}.`}
        </p>
        <button className="go" onClick={() => go('play')}>Now use my code</button>
      </Reveal>
    </div>
  );
}
