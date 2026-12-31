import { useEffect, useRef, useState } from 'react';
import { RotateCw, Smartphone } from 'lucide-react';

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape') => Promise<void>;
};

export function RotatePhone() {
  const prompt = useRef<HTMLDialogElement>(null);
  const [manual, setManual] = useState(false);
  const orientation = window.screen.orientation as LockableOrientation | undefined;
  const canRotate = !!orientation?.lock && document.fullscreenEnabled;

  useEffect(() => {
    const dialog = prompt.current!;
    const portrait = window.matchMedia('(pointer: coarse) and (max-width: 600px) and (orientation: portrait)');
    function sync() {
      if (portrait.matches) {
        setManual(false);
        dialog.showModal();
      } else {
        dialog.close();
      }
    }
    sync();
    portrait.addEventListener('change', sync);
    return () => {
      portrait.removeEventListener('change', sync);
      dialog.close();
    };
  }, []);

  async function rotate() {
    // Mobile browsers may only accept a lock during a user-initiated fullscreen session.
    const enter = !document.fullscreenElement;
    try {
      if (enter) await document.documentElement.requestFullscreen();
      await orientation!.lock!('landscape');
    } catch {
      setManual(true);
      if (enter && document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    }
  }

  return (
    <dialog className="rotate-phone" ref={prompt} aria-labelledby="rotate-title">
      <div aria-hidden="true"><Smartphone size={60} /><RotateCw size={26} /></div>
      <h2 id="rotate-title">Rotate your phone</h2>
      <p role="status">{manual
        ? 'Turn on auto-rotate, then turn your phone sideways.'
        : 'Turn your phone sideways to play Echo City.'}</p>
      {canRotate && !manual && <button onClick={rotate}>Switch to landscape</button>}
      <button onClick={() => prompt.current?.close()}>Continue in portrait</button>
    </dialog>
  );
}
