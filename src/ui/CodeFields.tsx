import { LANGUAGES, type Lang } from '../engine/languages';
import { PROGRAM_SAMPLES, SAMPLE_INPUTS } from '../programSamples';
import { SAMPLES } from '../samples';

export interface Draft {
  lang: Lang;
  code: string;
  inputs: string;
}

export const draftFor = (lang: Lang): Draft =>
  lang === 'javascript'
    ? { lang, code: SAMPLES[0].code, inputs: '' }
    : { lang, code: PROGRAM_SAMPLES[lang], inputs: SAMPLE_INPUTS };

/** Language picker, code box and, for whole programs, sample inputs. */
export default function CodeFields({ draft, onChange }: { draft: Draft; onChange: (d: Draft) => void }) {
  const js = draft.lang === 'javascript';
  return (
    <>
      <div className="row-tools">
        <span className="switch" role="group" aria-label="Language">
          {(Object.keys(LANGUAGES) as Lang[]).map((l) => (
            <button key={l} type="button" aria-pressed={draft.lang === l} onClick={() => l !== draft.lang && onChange(draftFor(l))}>
              {LANGUAGES[l].label}
            </button>
          ))}
        </span>
        {js &&
          SAMPLES.map((s) => (
            <button key={s.name} type="button" className="chip" onClick={() => onChange({ ...draft, code: s.code })}>
              {s.name}
            </button>
          ))}
      </div>
      <label>
        {js ? 'Your JavaScript functions' : `Your ${LANGUAGES[draft.lang].label} program (reads input, prints output)`}
        <textarea value={draft.code} onChange={(e) => onChange({ ...draft, code: e.target.value })} spellCheck={false} rows={10} />
      </label>
      {!js && (
        <label>
          Sample inputs, separated by a line with ---
          <textarea value={draft.inputs} onChange={(e) => onChange({ ...draft, inputs: e.target.value })} spellCheck={false} rows={5} />
        </label>
      )}
    </>
  );
}
