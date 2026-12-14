import { useEffect, useRef } from 'react';

/** three.js loads after the page does; without WebGL the plain dark page remains. */
export default function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let stop = () => {};
    let gone = false;
    import('../fx/scene')
      .then(({ startScene }) => {
        if (!gone) stop = startScene(ref.current!);
      })
      .catch(() => {});
    return () => {
      gone = true;
      stop();
    };
  }, []);
  return <canvas ref={ref} className="backdrop" aria-hidden="true" />;
}
