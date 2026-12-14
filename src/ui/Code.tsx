/** A small read-only code view with clickable lines. */
const TOKEN =
  /(\/\/.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\b(function|return|if|else|for|while|of|in|const|let|var|new|true|false|null|undefined)\b|\b(\d+(?:\.\d+)?)\b/g;
const CLASSES = ['com', 'str', 'kw', 'num'];

function paint(line: string) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of line.matchAll(TOKEN)) {
    parts.push(line.slice(last, m.index));
    const group = m.slice(1).findIndex(Boolean);
    parts.push(
      <span key={m.index} className={CLASSES[group]}>
        {m[0]}
      </span>,
    );
    last = m.index! + m[0].length;
  }
  parts.push(line.slice(last));
  return parts;
}

export default function Code(props: {
  source: string;
  onPick?: (line: number) => void;
  right?: number;
  wrong?: number;
}) {
  return (
    <div className="code">
      {props.source.split('\n').map((line, i) => {
        const n = i + 1;
        const state = props.right === n ? ' right' : props.wrong === n ? ' wrong' : '';
        const body = (
          <>
            <span className="ln">{n}</span>
            <span className="src">{paint(line)}</span>
            {state && <span className="mark">{state === ' right' ? '● the bug' : '✕ your pick'}</span>}
          </>
        );
        return props.onPick ? (
          <button key={n} className="row pick" onClick={() => props.onPick!(n)} aria-label={`Line ${n}: ${line.trim()}`}>
            {body}
          </button>
        ) : (
          <div key={n} className={'row' + state}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
