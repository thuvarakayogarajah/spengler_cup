import { useEffect, useRef, useState } from "react";

function prefersReducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

// <video src> cannot send the X-Fan-Token header, so the clip is loaded as a blob.
async function fetchClip(path: string, token: string, signal: AbortSignal): Promise<string> {
  // Fans with an account are recognised by their session cookie instead.
  const response = await fetch(path, { headers: token ? { "X-Fan-Token": token } : {}, signal });
  if (!response.ok) throw new Error(`Clip could not be loaded (${response.status})`);
  return URL.createObjectURL(await response.blob());
}

/** Plays a round clip; render with key={path} so every clip starts fresh. */
export default function RoundClip({ path, token, label, withSound, onEnded }: {
  path: string;
  token: string;
  label: string;
  withSound: boolean;
  onEnded?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  const [ended, setEnded] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = "";
    fetchClip(path, token, controller.signal)
      .then((url) => { objectUrl = url; setSrc(url); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path, token, attempt]);

  useEffect(() => {
    const video = videoRef.current;
    if (!src || !video || prefersReducedMotion()) return;
    // Some browsers block autoplay with sound; play muted rather than not at all.
    video.play().catch(() => {
      video.muted = true;
      void video.play().catch(() => undefined);
    });
  }, [src]);

  function handleEnded() {
    setEnded(true);
    onEnded?.();
  }

  function replay() {
    const video = videoRef.current;
    if (!video) return;
    setEnded(false);
    video.currentTime = 0;
    void video.play().catch(() => undefined);
  }

  if (failed) {
    return <div role="alert" className="mt-5 rounded-md border border-white/20 bg-red-950/40 p-4 text-sm text-red-100">
      <p>The clip could not be loaded.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => { setFailed(false); setAttempt((value) => value + 1); }} className="rounded-full bg-white/10 px-3 py-2 font-bold hover:bg-white/15">Try again</button>
        {onEnded && <button type="button" onClick={onEnded} className="rounded-full border border-white/25 px-3 py-2 font-bold hover:bg-white/10">Answer without video</button>}
      </div>
    </div>;
  }

  return <div className="ck-round-clip mt-5">
    <div className="ck-clip-media aspect-video overflow-hidden rounded-md border border-white/20 bg-black">
      {src
        ? <video ref={videoRef} src={src} controls playsInline muted={!withSound} onEnded={handleEnded} aria-label={label} className="h-full w-full object-contain" />
        : <p className="grid h-full place-items-center text-sm text-paper/75">Loading clip …</p>}
    </div>
    {ended && <button type="button" onClick={replay} className="ck-clip-replay rounded-full border border-white/30 bg-ink/90 px-4 py-2 text-sm font-bold text-paper hover:bg-ink">Watch again</button>}
  </div>;
}
