import { useEffect, useRef, useState } from 'react';
import { aiInputs, aiStdins, askAi } from '../ai';
import { buildRounds, call, show, type Round, type Skipped } from '../engine/build';
import { average, POINTS, score, type FnResult } from '../engine/score';
import { pack, type Assignment } from '../engine/share';
import { buildProgramRound } from '../engine/programs';
import { remoteExec } from '../runners/remote';
import CodeFields, { draftFor, type Draft } from './CodeFields';
import { sandboxRun } from '../sandbox/run';
import Code from './Code';
import { flash } from '../fx/flash';
import Story from './Story';
import Passport from './Passport';

type Level = 'spot' | 'trap' | 'truth';

export default function Student({ assignment }: { assignment: Assignment | null }) {
  const [draft, setDraft] = useState<Draft>(() =>
    assignment
      ? { lang: assignment.lang ?? 'javascript', code: assignment.code, inputs: assignment.inputs ?? '' }
      : draftFor('javascript'),
  );
  const [progress, setProgress] = useState('');
  const { lang, code, inputs } = draft;
  const [name, setName] = useState('');
  const [self, setSelf] = useState(7);
  const [useAi, setUseAi] = useState(true);
  const [rounds, setRounds] = useState<Round[]>([]);
  const [skipped, setSkipped] = useState<Skipped[]>([]);
  const [results, setResults] = useState<FnResult[]>([]);
  const [at, setAt] = useState(0);
  const [level, setLevel] = useState<Level>('spot');
  const [screen, setScreen] = useState<'setup' | 'building' | 'play' | 'passport'>('setup');
  const [error, setError] = useState('');

  const start = async () => {
    setError('');
    setScreen('building');
    try {
      // class mode uses only built-in inputs, so everyone gets the same bugs
      const seed = assignment?.seed ?? Math.floor(Math.random() * 1e9);
      let built: { rounds: Round[]; skipped: Skipped[] };
      if (lang === 'javascript') {
        const extra = !assignment && useAi ? (fn: { source: string }) => aiInputs(fn.source) : undefined;
        built = await buildRounds(code, sandboxRun, seed, extra);
      } else {
        const extra = !assignment && useAi ? await aiStdins(code) : [];
        const round = await buildProgramRound(code, lang, inputs, remoteExec, seed, extra, setProgress);
        built = { rounds: [round], skipped: [] };
      }
      if (!built.rounds.length) {
        throw new Error(
          'No playable function. ' + built.skipped.map((s) => `${s.name}: ${s.why}`).join('; '),
        );
      }
      setRounds(built.rounds);
      setSkipped(built.skipped);
      setResults(built.rounds.map((r) => ({ fn: r.fn.name, spot: false, trap: false, truth: false })));
      setAt(0);
      setLevel('spot');
      setScreen('play');
      scrollTo(0, 0);
    } catch (e) {
      setError(e instanceof SyntaxError ? `That code does not parse: ${e.message}` : (e as Error).message);
      setScreen('setup');
    } finally {
      setProgress('');
    }
  };

  const mark = (key: Level, ok: boolean) => {
    flash(ok);
    setResults((all) => all.map((r, i) => (i === at ? { ...r, [key]: ok } : r)));
  };

  const next = () => {
    if (level === 'spot') setLevel('trap');
    else if (level === 'trap') setLevel('truth');
    else if (at + 1 < rounds.length) {
      setAt(at + 1);
      setLevel('spot');
    } else setScreen('passport');
  };

  if (screen === 'passport') {
    return (
      <Passport
        name={name.trim() || 'Anonymous'}
        self={self}
        rounds={rounds}
        results={results}
        skipped={skipped}
        assignment={assignment}
        makeCode={() =>
          pack({
            name: name.trim() || 'Anonymous',
            assignment: assignment ? `${assignment.title}|${assignment.seed}` : 'practice',
            self,
            results,
          })
        }
        onAgain={() => setScreen('setup')}
      />
    );
  }

  if (screen === 'play') {
    const round = rounds[at];
    return (
      <section className="arena">
        <div className="progress">
          <span>
            Function {at + 1} of {rounds.length}: <b>{round.fn.name}</b>
          </span>
          <ol>
            {(['spot', 'trap', 'truth'] as Level[]).map((l) => (
              <li key={l} className={l === level ? 'on' : ''}>
                {l === 'spot' ? '1 Spot' : l === 'trap' ? '2 Trap' : '3 Truth'} · {POINTS[l]}
              </li>
            ))}
          </ol>
          <span>Score {average(results.slice(0, at + 1).map(score))}</span>
        </div>
        {level === 'spot' && <Spot key={at} round={round} useAi={useAi} onDone={(ok) => mark('spot', ok)} onNext={next} />}
        {level === 'trap' && <Trap key={at} round={round} onDone={(ok) => mark('trap', ok)} onNext={next} />}
        {level === 'truth' && (
          <Truth
            key={at}
            round={round}
            last={at + 1 === rounds.length}
            onDone={(ok) => mark('truth', ok)}
            onNext={next}
          />
        )}
      </section>
    );
  }

  return (
    <>
    {!assignment && <Story />}
    <section className="playground" id="play">
      <div className="glass">
        <p className="eyebrow">No AI marks you: we run the code</p>
        <h2 className="big">
          Your code. Your <em>viva</em>.
        </h2>
        {assignment ? (
          <p className="banner">
            Class challenge: <b>{assignment.title}</b>. Read nothing yet; the code appears when the clock starts.
          </p>
        ) : (
          <CodeFields draft={draft} onChange={setDraft} />
        )}
        <div className="fields">
          <label>
            Your name
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Anonymous" maxLength={30} />
          </label>
          <label>
            How well do you understand this code? <b>{self}/10</b>
            <input type="range" min={1} max={10} value={self} onChange={(e) => setSelf(Number(e.target.value))} />
          </label>
        </div>
        {!assignment && (
          <label className="check">
            <input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} /> AI extras (sends your
            code to Google Gemini)
          </label>
        )}
        {lang !== 'javascript' && (
          <p className="hint">Your code and inputs are sent to wandbox.org to be compiled and run.</p>
        )}
        <button className="go" onClick={start} disabled={screen === 'building' || !code.trim()}>
          {screen === 'building' ? progress || 'Breeding mutants…' : 'Start the viva'}
        </button>
        {error && <p className="error">{error}</p>}
      </div>
    </section>
    </>
  );
}

function Spot({ round, useAi, onDone, onNext }: { round: Round; useAi: boolean; onDone: (ok: boolean) => void; onNext: () => void }) {
  const [left, setLeft] = useState(60);
  const [pick, setPick] = useState<number | null>(null); // 0 means time ran out
  const [why, setWhy] = useState('');
  const done = useRef(false);
  const m = round.spot;

  const choose = (line: number) => {
    if (done.current) return;
    done.current = true;
    setPick(line);
    onDone(line === m.line);
  };

  useEffect(() => {
    if (pick !== null) return;
    const end = Date.now() + left * 1000;
    const timer = setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) choose(0);
    }, 250);
    return () => clearInterval(timer);
  }, [pick]);

  const proof = m.killers[0];
  const explain = async () => {
    setWhy('Thinking…');
    const text = await askAi('explain', `${m.fnSource}\nLine ${m.line}: ${m.note}. ${show(round, proof.args)} should give ${proof.original} but gives ${proof.mutant}.`, 10000);
    setWhy(text ?? 'The AI is unavailable. The proof above still holds.');
  };

  return (
    <>
      <div className="task">
        <h2>One line is wrong. Click it.</h2>
        <div className={'ring' + (left <= 10 ? ' low' : '')} style={{ ['--p' as string]: left / 60 }} role="timer">
          {left}
        </div>
      </div>
      <Code
        source={m.fnSource}
        onPick={pick === null ? choose : undefined}
        right={pick !== null ? m.line : undefined}
        wrong={pick && pick !== m.line ? pick : undefined}
      />
      {pick !== null && (
        <div className={'reveal ' + (pick === m.line ? 'good' : 'bad')} aria-live="polite">
          <h3>{pick === m.line ? 'Caught it. +40' : pick === 0 ? 'Time is up.' : 'Not that line.'}</h3>
          <p>
            Line {m.line}: <code>{m.note}</code>
          </p>
          <p>
            Proof: <code>{show(round, proof.args)}</code> should give <code>{proof.original}</code>, the mutant
            gives <code>{proof.mutant}</code>.
          </p>
          {useAi && !why && (
            <button className="chip" onClick={explain}>
              Explain with AI
            </button>
          )}
          {why && <p className="why">{why}</p>}
          <button className="go" onClick={onNext}>
            Level 2: Trap
          </button>
        </div>
      )}
    </>
  );
}

function Trap({ round, onDone, onNext }: { round: Round; onDone: (ok: boolean) => void; onNext: () => void }) {
  const m = round.trap;
  const [text, setText] = useState('');
  const [tries, setTries] = useState<{ call: string; original: string; mutant: string }[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const caught = tries.some((t) => t.original !== t.mutant);
  const over = caught || tries.length >= 3;
  const originalLine = round.fn.source.split('\n')[m.line - 1]?.trim();

  const test = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || over) return;
    let args: unknown[] = [text];
    if (!round.lang) {
      try {
        args = JSON.parse(`[${text}]`);
        if (args.length !== round.fn.params.length) throw new Error();
      } catch {
        setMessage(`Type ${round.fn.params.length} value(s) separated by commas, like 5 or [1,2], "a".`);
        return;
      }
    }
    setBusy(true);
    let original: string;
    let mutant: string;
    try {
      if (round.lang) {
        const a = await remoteExec(round.lang, round.code, text);
        if (!a.ok) return setMessage('Your program cannot run that input. Check its format and try again.');
        original = a.out;
        mutant = (await remoteExec(round.lang, m.source, text)).out;
      } else {
        const a = await sandboxRun(round.code, round.fn.name, [args]);
        if (!a) return setMessage('That input made the original hang. Try another.');
        original = a[0];
        mutant = (await sandboxRun(m.source, round.fn.name, [args]))?.[0] ?? 'never finishes';
      }
    } catch (error) {
      return setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
    const row = { call: show(round, args), original, mutant };
    const all = [...tries, row];
    setTries(all);
    setMessage('');
    if (row.original !== row.mutant) onDone(true);
  };

  return (
    <>
      <div className="task">
        <h2>Here is a new bug. Feed it an input that exposes it.</h2>
        <span className="pill">{3 - tries.length} tries left</span>
      </div>
      <Code source={m.fnSource} right={m.line} />
      <p className="hint">
        Before the change, line {m.line} was: <code>{originalLine}</code>
      </p>
      <form className="try" onSubmit={test}>
        {round.lang ? (
          <textarea
            autoFocus
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type the input exactly as your program reads it"
            aria-label="Program input"
            disabled={over}
          />
        ) : (
          <>
            <code>{round.fn.name}(</code>
            <input
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={round.fn.params.join(', ')}
              aria-label="Arguments"
              disabled={over}
            />
            <code>)</code>
          </>
        )}
        <button className="chip" disabled={over || busy}>
          {busy ? 'Running…' : 'Run both'}
        </button>
      </form>
      {message && <p className="error">{message}</p>}
      {tries.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Call</th>
              <th>Original</th>
              <th>Mutant</th>
              <th>Verdict</th>
            </tr>
          </thead>
          <tbody>
            {tries.map((t, i) => (
              <tr key={i}>
                <td><code>{t.call}</code></td>
                <td><code>{t.original}</code></td>
                <td><code>{t.mutant}</code></td>
                <td>{t.original !== t.mutant ? '● Trapped' : 'Survived'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {over && (
        <div className={'reveal ' + (caught ? 'good' : 'bad')} aria-live="polite">
          <h3>{caught ? 'Trapped. +40' : 'The mutant survived.'}</h3>
          {!caught && (
            <p>
              One input that works: <code>{show(round, m.killers[0].args)}</code>
            </p>
          )}
          <button className="go" onClick={onNext}>
            Level 3: Truth
          </button>
        </div>
      )}
    </>
  );
}

function Truth({ round, last, onDone, onNext }: { round: Round; last: boolean; onDone: (ok: boolean) => void; onNext: () => void }) {
  const [pick, setPick] = useState<number | null>(null);
  const { claims, lie } = round.truth;
  return (
    <>
      <div className="task">
        <h2>Three of these are true. Pick the lie.</h2>
      </div>
      <Code source={round.fn.source} />
      <div className="claims">
        {claims.map((c, i) => (
          <button
            key={i}
            disabled={pick !== null}
            className={pick === null ? '' : i === lie ? 'right' : i === pick ? 'wrong' : ''}
            onClick={() => {
              setPick(i);
              onDone(i === lie);
            }}
          >
            <code>{show(round, c.args)}</code> {round.lang ? 'prints' : 'returns'} <code>{c.shown}</code>
            {pick !== null && i === lie && <span> ● the lie: it really gives {c.actual}</span>}
          </button>
        ))}
      </div>
      {pick !== null && (
        <div className={'reveal ' + (pick === lie ? 'good' : 'bad')} aria-live="polite">
          <h3>{pick === lie ? 'You saw through it. +20' : 'You believed it.'}</h3>
          <button className="go" onClick={onNext}>
            {last ? 'Get my passport' : 'Next function'}
          </button>
        </div>
      )}
    </>
  );
}
