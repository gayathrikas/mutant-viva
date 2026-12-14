import { useEffect, useState } from 'react';
import { isAssignment, unpack, type Assignment } from '../engine/share';
import Backdrop from './Backdrop';
import Student from './Student';
import Teacher from './Teacher';

export default function App() {
  const [mode, setMode] = useState<'student' | 'teacher'>('student');
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [linkError, setLinkError] = useState('');

  useEffect(() => {
    const load = async () => {
      const packed = location.hash.match(/^#c=(.+)$/)?.[1];
      if (!packed) return;
      try {
        const value = await unpack(packed);
        if (!isAssignment(value)) throw new Error();
        setAssignment(value);
        setMode('student');
        setLinkError('');
      } catch {
        setLinkError('That class link is damaged. Ask your teacher to copy it again.');
      }
    };
    load();
    addEventListener('hashchange', load);
    return () => removeEventListener('hashchange', load);
  }, []);

  return (
    <>
      <Backdrop />
      <header>
        <div className="logo">
          <span className="dot" /> Mutant Viva
        </div>
        <div className="switch" role="group" aria-label="Mode">
          {(['student', 'teacher'] as const).map((m) => (
            <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)}>
              {m === 'student' ? 'Student' : 'Teacher'}
            </button>
          ))}
        </div>
      </header>
      <main>
        {linkError && <p className="error">{linkError}</p>}
        {/* both stay mounted so switching modes never loses progress */}
        <div hidden={mode !== 'student'}>
          <Student key={assignment ? `${assignment.title}|${assignment.seed}` : 'practice'} assignment={assignment} />
        </div>
        <div hidden={mode !== 'teacher'}>
          <Teacher />
        </div>
      </main>
    </>
  );
}
