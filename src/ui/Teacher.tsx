import QRCode from 'qrcode';
import { useState } from 'react';
import { askAi } from '../ai';
import { buildRounds, show, type Round } from '../engine/build';
import { average, score, status } from '../engine/score';
import { isResult, pack, unpack, type Result } from '../engine/share';
import { buildProgramRound } from '../engine/programs';
import { remoteExec } from '../runners/remote';
import CodeFields, { draftFor, type Draft } from './CodeFields';
import { sandboxRun } from '../sandbox/run';

type Tab = 'link' | 'sheet' | 'results';

// invented scores, shown only under a "Sample data" banner
const sampleClass = (): Result[] =>
  (
    [
      ['Asha', 8, ['111', '101', '010']],
      ['Ravi', 9, ['101', '010', '000']],
      ['Meera', 6, ['111', '111', '101']],
      ['Imran', 7, ['110', '001', '100']],
      ['Divya', 5, ['101', '110', '001']],
    ] as [string, number, string[]][]
  ).map(([name, self, marks]) => ({
    name,
    self,
    assignment: 'sample',
    results: ['lateFee', 'canSitExam', 'cartTotal'].map((fn, i) => ({
      fn,
      spot: marks[i][0] === '1',
      trap: marks[i][1] === '1',
      truth: marks[i][2] === '1',
    })),
  }));

export default function Teacher() {
  const [tab, setTab] = useState<Tab>('link');
  const [title, setTitle] = useState('Lab 4: functions');
  const [draft, setDraft] = useState<Draft>(() => draftFor('javascript'));

  return (
    <section className="teacher">
      <h1>
        See what your class <em>really</em> knows.
      </h1>
      <nav>
        {(
          [
            ['link', 'Set a challenge'],
            ['sheet', 'Viva question sheet'],
            ['results', 'Class results'],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </nav>
      {tab !== 'results' && (
        <div className="noprint">
          <label>
            Challenge title
            <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} />
          </label>
          <CodeFields draft={draft} onChange={setDraft} />
        </div>
      )}
      <div hidden={tab !== 'link'}>
        <ClassLink title={title} draft={draft} />
      </div>
      <div hidden={tab !== 'sheet'}>
        <Sheet title={title} draft={draft} />
      </div>
      <div hidden={tab !== 'results'}>
        <Results />
      </div>
    </section>
  );
}

/** Rounds for either kind of code. */
async function build(draft: Draft, seed: number, max: number, progress: (note: string) => void) {
  if (draft.lang === 'javascript') return buildRounds(draft.code, sandboxRun, seed, undefined, max);
  const round = await buildProgramRound(draft.code, draft.lang, draft.inputs, remoteExec, seed, [], progress);
  return { rounds: [round], skipped: [] };
}

function ClassLink({ title, draft }: { title: string; draft: Draft }) {
  const [link, setLink] = useState('');
  const [qr, setQr] = useState('');
  const [note, setNote] = useState('');

  const make = async () => {
    setNote('Checking the code…');
    setLink('');
    setQr('');
    try {
      const seed = Math.floor(Math.random() * 1e9);
      const { rounds, skipped } = await build(draft, seed, 3, setNote);
      if (!rounds.length) throw new Error('No function here can be played.');
      const url = `${location.origin}${location.pathname}#c=${await pack({ title: title.trim() || 'Challenge', seed, ...draft })}`;
      setLink(url);
      setQr(await QRCode.toDataURL(url, { margin: 1, width: 260 }).catch(() => ''));
      setNote(
        `Ready: ${rounds.map((r) => r.fn.name).join(', ')}.` +
          (skipped.length ? ` Skipped: ${skipped.map((s) => s.name).join(', ')}.` : ''),
      );
    } catch (e) {
      setNote((e as Error).message);
    }
  };

  return (
    <>
      <button className="go" onClick={make}>Create class link</button>
      <p className="hint" aria-live="polite">{note}</p>
      {link && (
        <div className="share">
          {qr && <img src={qr} alt="QR code for the class link" />}
          <div>
            <textarea readOnly rows={4} value={link} onFocus={(e) => e.target.select()} />
            <button className="chip" onClick={() => navigator.clipboard.writeText(link).then(() => setNote('Link copied.'))}>
              Copy link
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function Sheet({ title, draft }: { title: string; draft: Draft }) {
  const [rounds, setRounds] = useState<Round[]>([]);
  const [note, setNote] = useState('');
  const make = async () => {
    setNote('Running every mutant…');
    try {
      const built = await build(draft, 1, 6, setNote);
      setRounds(built.rounds);
      setNote(built.rounds.length ? '' : 'No function here can be tested.');
    } catch (e) {
      setRounds([]);
      setNote((e as Error).message);
    }
  };
  return (
    <>
      <div className="row-tools noprint">
        <button className="go" onClick={make}>Write viva questions</button>
        {rounds.length > 0 && <button className="chip" onClick={() => print()}>Print or save as PDF</button>}
      </div>
      <p className="hint">{note}</p>
      {rounds.map((r) => (
        <article key={r.fn.name} className="sheet">
          <h3>
            {title}: {r.lang ? r.fn.name : `${r.fn.name}()`}
          </h3>
          <pre>{r.fn.source}</pre>
          <table>
            <thead>
              <tr>
                <th>Ask the student</th>
                <th>Answer, proven by running it</th>
              </tr>
            </thead>
            <tbody>
              {[...r.all]
                .sort((a, b) => a.killers.length - b.killers.length)
                .slice(0, 5)
                .map((m) => (
                  <tr key={m.id}>
                    <td>
                      What breaks if line {m.line} changes so that <code>{m.note}</code>?
                    </td>
                    <td>
                      <code>{show(r, m.killers[0].args)}</code> gives <code>{m.killers[0].mutant}</code> instead of{' '}
                      <code>{m.killers[0].original}</code>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </article>
      ))}
    </>
  );
}

function Results() {
  const [rows, setRows] = useState<Result[]>([]);
  const [text, setText] = useState('');
  const [note, setNote] = useState('');
  const [sample, setSample] = useState(false);
  const [plan, setPlan] = useState('');

  const add = async () => {
    const good: Result[] = [];
    let bad = 0;
    for (const line of text.split(/\s+/).filter(Boolean)) {
      try {
        const value = await unpack(line);
        if (!isResult(value)) throw new Error();
        good.push(value);
      } catch {
        bad++;
      }
    }
    setRows((old) => {
      const merged = new Map((sample ? [] : old).map((r) => [`${r.name}|${r.assignment}`, r]));
      good.forEach((r) => merged.set(`${r.name}|${r.assignment}`, r));
      return [...merged.values()];
    });
    if (good.length) setSample(false);
    setText('');
    setPlan('');
    setNote(`Added ${good.length}.` + (bad ? ` ${bad} code(s) could not be read.` : ''));
  };

  const fns = [...new Set(rows.flatMap((r) => r.results.map((x) => x.fn)))];
  const perFn = fns.map((fn) => ({
    fn,
    avg: average(rows.flatMap((r) => r.results.filter((x) => x.fn === fn).map(score))),
  }));
  const hardest = [...perFn].sort((a, b) => a.avg - b.avg)[0];
  const overconfident = rows.filter((r) => r.self * 10 - average(r.results.map(score)) >= 20).length;

  const reteach = async () => {
    setPlan('Thinking…');
    const stats = rows.length + ' students. ' + perFn.map((f) => `${f.fn}: ${f.avg}/100`).join(', ');
    setPlan((await askAi('reteach', stats, 10000)) ?? `AI is unavailable. Start with ${hardest.fn}, average ${hardest.avg}.`);
  };

  return (
    <>
      <label>
        Paste students' result codes, one per line
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} />
      </label>
      <div className="row-tools">
        <button className="go" onClick={add} disabled={!text.trim()}>Add results</button>
        <button className="chip" onClick={() => { setRows(sampleClass()); setSample(true); setPlan(''); setNote(''); }}>
          Load sample class
        </button>
      </div>
      <p className="hint">{note} Codes are not tamper-proof: treat scores as practice signals, not marks.</p>
      {sample && <p className="banner">Sample data. These are not real students.</p>}
      {rows.length > 0 && (
        <>
          <div className="gap">
            <div><small>Students</small><strong>{rows.length}</strong></div>
            <div><small>Hardest function</small><strong>{hardest.fn}</strong></div>
            <div><small>Overconfident</small><strong>{overconfident}</strong></div>
          </div>
          <div className="scroll">
            <table className="heat">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Said</th>
                  {fns.map((f) => <th key={f}>{f.includes(' ') ? f : `${f}()`}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.name + r.assignment}>
                    <td>{r.name}</td>
                    <td>{r.self * 10}</td>
                    {fns.map((f) => {
                      const x = r.results.find((y) => y.fn === f);
                      return x ? (
                        <td key={f} className={status(score(x)).toLowerCase()}>{score(x)} {status(score(x))}</td>
                      ) : (
                        <td key={f}>–</td>
                      );
                    })}
                  </tr>
                ))}
                <tr>
                  <th>Class average</th>
                  <th />
                  {perFn.map((f) => <th key={f.fn}>{f.avg}</th>)}
                </tr>
              </tbody>
            </table>
          </div>
          <button className="chip" onClick={reteach}>What should I reteach? (AI)</button>
          {plan && <p className="why">{plan}</p>}
        </>
      )}
    </>
  );
}
