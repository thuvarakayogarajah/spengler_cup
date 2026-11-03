import FanQuestHeader from "../../../components/FanQuestHeader";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { fanThemeStyle, getFanTheme, readFanProfile } from "../../../lib/fanProfile";

type FanProfile = { nickname: string; team: string; level: "beginner" | "expert" };
type Round = {
  round_id: number;
  game_code: string;
  level: string;
  period: number | null;
  question: {
    has_clip?: boolean;
    period?: number;
    shooting_team?: string;
    shot?: { x?: number; y?: number };
    goalie?: { x?: number; y?: number };
    distance_m?: number;
    angle_deg?: number;
  };
};
type Resolution = {
  correct: boolean;
  points: number;
  solution: { is_goal: boolean; xg?: number; shooter?: string; shot_result?: string };
};
type TeamStanding = { team: string; participants: number; avg_points: number };

const TOKEN_KEY = "hitsch-fan-quest.api-token";
const TEAM_NAMES: Record<string, string> = {
  hcd: "HC Davos", usc: "U.S. Collegiate Selects", scl: "SCL Tigers",
  man: "Adler Mannheim", fhc: "Frölunda HC", ilv: "Ilves Tampere",
  neutral: "Neutral",
};

async function request<T>(path: string, token?: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "X-Fan-Token": token } : {}),
      ...init?.headers,
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.detail || `Request failed (${response.status})`) as Error & { status: number };
    error.status = response.status;
    throw error;
  }
  return payload as T;
}

function profileFromStorage(): FanProfile {
  const saved = readFanProfile();
  return {
    nickname: saved.nickname,
    team: saved.team ? TEAM_NAMES[saved.team] : TEAM_NAMES.neutral,
    level: saved.level,
  };
}

function fieldCoordinate(value: number | undefined, min: number, max: number, extent: number): number {
  if (value == null || !Number.isFinite(value)) return extent / 2;
  return Math.max(20, Math.min(extent - 20, ((value - min) / (max - min)) * extent));
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

// <video src> kann keinen X-Fan-Token-Header senden, darum wird der Clip als Blob geladen.
async function fetchClip(path: string, token: string, signal: AbortSignal): Promise<string> {
  const response = await fetch(path, { headers: { "X-Fan-Token": token }, signal });
  if (!response.ok) throw new Error(`Clip konnte nicht geladen werden (${response.status})`);
  return URL.createObjectURL(await response.blob());
}

/** Spielt einen Runden-Clip ab; mit key={path} rendern, damit jeder Clip neu startet. */
function RoundClip({ path, token, label, withSound, onEnded }: {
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
    // Browser blockieren Autoplay mit Ton teils; dann stumm abspielen statt gar nicht.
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
      <p>Der Clip konnte nicht geladen werden.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => { setFailed(false); setAttempt((value) => value + 1); }} className="rounded-md bg-white/10 px-3 py-2 font-bold hover:bg-white/15">Erneut versuchen</button>
        {onEnded && <button type="button" onClick={onEnded} className="rounded-md border border-white/25 px-3 py-2 font-bold hover:bg-white/10">Ohne Video antworten</button>}
      </div>
    </div>;
  }

  return <div className="mt-5">
    <div className="aspect-video overflow-hidden rounded-md border border-white/20 bg-black">
      {src
        ? <video ref={videoRef} src={src} controls playsInline muted={!withSound} onEnded={handleEnded} aria-label={label} className="h-full w-full object-contain" />
        : <p className="grid h-full place-items-center text-sm text-paper/75">Clip wird geladen …</p>}
    </div>
    {ended && <button type="button" onClick={replay} className="mt-3 rounded-md bg-white/10 px-4 py-2 text-sm font-bold hover:bg-white/15">Nochmal ansehen</button>}
  </div>;
}

export default function ConnectedGoalOrNotPage() {
  const navigate = useNavigate();
  const [personalization] = useState(readFanProfile);
  const [profile] = useState(profileFromStorage);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) ?? "");
  const [round, setRound] = useState<Round | null>(null);
  const [resolution, setResolution] = useState<Resolution | null>(null);
  const [watched, setWatched] = useState(false);
  const [standings, setStandings] = useState<TeamStanding[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const loadStandings = useCallback(async () => {
    try {
      setStandings(await request<TeamStanding[]>("/api/v1/leaderboard/teams"));
    } catch {
      // The challenge still works if the public leaderboard is temporarily unavailable.
    }
  }, []);

  const loadNextRound = useCallback(async (activeToken: string) => {
    setBusy(true);
    setError("");
    setResolution(null);
    setWatched(false);
    try {
      setRound(await request<Round>("/api/v1/rounds/next?game_code=K1", activeToken));
      setStatus("Deine Antwort wird einmalig gespeichert. Die Lösung bleibt bis zur Antwort verborgen.");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Runde konnte nicht geladen werden.";
      setRound(null);
      setError(message === "Keine offene Runde verfügbar"
        ? "Es gibt noch keine offenen K1-Runden. Zuerst müssen Szenen importiert und Goal-or-Not-Runden erzeugt werden."
        : message);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void loadStandings();
    if (token) void loadNextRound(token);
  }, [loadNextRound, loadStandings, token]);

  async function startSession() {
    setBusy(true);
    setError("");
    try {
      const fan = await request<{ token: string }>("/api/v1/fans", undefined, {
        method: "POST",
        body: JSON.stringify(profile),
      });
      localStorage.setItem(TOKEN_KEY, fan.token);
      setToken(fan.token);
      await loadStandings();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Backend ist nicht erreichbar.");
      setBusy(false);
    }
  }

  async function submitAnswer(isGoal: boolean) {
    if (!token || !round) return;
    setBusy(true);
    setError("");
    try {
      const result = await request<Resolution>(`/api/v1/rounds/${round.round_id}/answers`, token, {
        method: "POST",
        body: JSON.stringify({ answer: { is_goal: isGoal } }),
      });
      setResolution(result);
      setStatus("Die API hat die Antwort geprüft und die Punkte in PostgreSQL gespeichert.");
      await loadStandings();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Antwort konnte nicht gespeichert werden.");
    } finally {
      setBusy(false);
    }
  }

  function endSession() {
    localStorage.removeItem(TOKEN_KEY);
    setToken(""); setRound(null); setResolution(null); setError("");
    setStatus("Lokales Sitzungstoken entfernt.");
  }

  const shot = round?.question.shot;
  const goalie = round?.question.goalie;
  const shotX = fieldCoordinate(shot?.x, -30, 30, 600);
  const shotY = fieldCoordinate(shot?.y, 15, -15, 255);
  const goalieX = fieldCoordinate(goalie?.x, -30, 30, 600);
  const goalieY = fieldCoordinate(goalie?.y, 15, -15, 255);

  return (
    <main style={fanThemeStyle(getFanTheme(personalization.team))} className="min-h-svh bg-[var(--page)] px-4 py-5 text-paper sm:px-7 lg:px-10">
      <div className="stagger mx-auto max-w-6xl">
        <FanQuestHeader profile={personalization} />
        <header className="mb-6 flex items-center justify-between gap-4">
          <div>
            <button type="button" onClick={() => navigate("/challenges")} className="mb-3 text-sm font-semibold text-paper/75 hover:text-paper">← Challenges</button>
            <p className="tag text-[var(--accent-soft)]">Backend verbunden · K1</p>
            <h1 className="display mt-1 text-3xl sm:text-4xl">Tor oder nicht?</h1>
          </div>
          {token && <button type="button" onClick={endSession} className="rounded-md border border-white/20 px-3 py-2 text-sm font-bold hover:bg-white/10">Sitzung beenden</button>}
        </header>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(270px,.8fr)]">
          <section className="rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-black text-ink">{profile.team}</span>
              <span className="text-sm font-semibold text-paper/75">{profile.nickname} · {profile.level === "expert" ? "Expert" : "Neuling"}</span>
            </div>

            {!token ? <div className="py-12 text-center">
              <h2 className="display text-2xl">Bereit für eine Runde?</h2>
              <p className="mx-auto mt-2 max-w-md text-paper/75">Dein Spitzname, Team und Wissensmodus aus dem Einstieg werden für die anonyme Sitzung verwendet.</p>
              <button type="button" onClick={startSession} disabled={busy} className="mt-6 rounded-full bg-[var(--accent)] px-6 py-3 font-extrabold text-ink disabled:opacity-60">{busy ? "Verbinde …" : "Anonym verbinden und spielen"}</button>
            </div> : round ? <>
              <p className="mt-7 tag text-[var(--accent-soft)]">{round.period ? `${round.period}. Drittel` : "K1 · Schussszene"} · Frage</p>
              <h2 className="display mt-2 text-2xl sm:text-3xl">Wird dieser Schuss ein Tor?</h2>
              {round.question.has_clip ? (resolution
                ? <RoundClip key={`reveal-${round.round_id}`} path={`/api/v1/rounds/${round.round_id}/reveal`} token={token} label="Auflösung der Szene" withSound />
                : <RoundClip key={`clip-${round.round_id}`} path={`/api/v1/rounds/${round.round_id}/clip`} token={token} label="Spielszene bis kurz vor dem Schuss" withSound={false} onEnded={() => setWatched(true)} />
              ) : <div className="mt-5 overflow-hidden rounded-md border border-white/20 bg-paper p-3 sm:p-5">
                <svg viewBox="0 0 600 255" role="img" aria-label="Eisfeld mit Schuss und Goalie" className="h-auto w-full">
                  <rect x="13" y="13" width="574" height="229" rx="52" fill="#F6FCFE" stroke="#739FB7" strokeWidth="4" />
                  <path d="M300 15v225M153 20v215M447 20v215" stroke="#9ABBC8" strokeWidth="4" />
                  <circle cx="300" cy="128" r="40" fill="none" stroke="#D55561" strokeWidth="3" />
                  <path d="M33 98h9v60h-9M558 98h9v60h-9" fill="none" stroke="#D55561" strokeWidth="5" />
                  <circle cx={goalieX} cy={goalieY} r="13" fill="#E6B93D" stroke="#704B08" strokeWidth="4" />
                  <circle cx={shotX} cy={shotY} r="11" fill="#DA515C" stroke="white" strokeWidth="4" />
                  <text x="300" y="231" textAnchor="middle" fontSize="11" fill="#476278">Schuss · Goalie</text>
                </svg>
              </div>}
              <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-paper/75">
                {round.question.shooting_team && <span className="rounded-md bg-white/10 px-3 py-2">Schussteam: {round.question.shooting_team}</span>}
                {round.question.distance_m != null && <span className="rounded-md bg-white/10 px-3 py-2">Distanz: {round.question.distance_m} m</span>}
                {round.question.angle_deg != null && <span className="rounded-md bg-white/10 px-3 py-2">Winkel: {round.question.angle_deg}°</span>}
              </div>
              {!resolution && round.question.has_clip && !watched ? <p className="mt-6 text-sm text-paper/75">Schau dir die Szene bis zum Ende an – danach entscheidest du.</p>
              : !resolution ? <div className="mt-6 grid grid-cols-2 gap-3">
                <button type="button" disabled={busy} onClick={() => void submitAnswer(true)} className="min-h-14 rounded-full bg-[var(--accent)] text-lg font-black text-ink disabled:opacity-60">Ja, Tor</button>
                <button type="button" disabled={busy} onClick={() => void submitAnswer(false)} className="min-h-14 rounded-md border border-white/25 bg-white/10 text-lg font-black hover:bg-white/15 disabled:opacity-60">Nein</button>
              </div> : <div className="rise mt-6 rounded-md border border-ice/40 bg-[var(--surface)] p-5" aria-live="polite">
                <p className="tag text-[var(--accent-soft)]">Auflösung · serverseitig bewertet</p>
                <h3 className="mt-2 text-2xl font-black">{resolution.solution.is_goal ? "Tor!" : "Kein Tor."}</h3>
                {resolution.solution.shooter && <p className="mt-1 text-paper/75">Schütze: {resolution.solution.shooter}</p>}
                {resolution.solution.xg != null && <p className="mt-1 text-paper/75">xG: {resolution.solution.xg.toFixed(3)}</p>}
                <p className="mt-3 text-xl font-extrabold text-[var(--accent)]">{resolution.correct ? "Richtig" : "Knapp daneben"} · +{resolution.points} Punkte</p>
                <button type="button" disabled={busy} onClick={() => void loadNextRound(token)} className="mt-4 rounded-md bg-white/10 px-4 py-2 font-bold hover:bg-white/15">Nächste Szene</button>
              </div>}
            </> : <div className="py-12 text-center">
              <h2 className="display text-xl">Noch keine spielbare Szene</h2>
              <p className="mt-2 text-paper/75">{error || "Die Datenbank enthält noch keine offenen K1-Runden."}</p>
              <button type="button" onClick={() => void loadNextRound(token)} disabled={busy} className="mt-5 rounded-md border border-white/25 px-4 py-2 font-bold hover:bg-white/10">Erneut versuchen</button>
            </div>}
            {error && round && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
            {status && <p role="status" className="mt-4 text-sm text-paper/75">{status}</p>}
          </section>

          <aside className="rounded-md border border-white/15 bg-[var(--surface)] p-5">
            <p className="tag text-[var(--accent-soft)]">Fan-Duell · Live-Daten</p>
            <h2 className="display mt-1 text-xl">Teamrangliste</h2>
            <p className="mt-2 text-sm text-paper/75">Durchschnittspunkte pro registriertem Fan.</p>
            {standings.length ? <ol className="mt-4 space-y-2">{standings.map((row, index) => <li key={row.team} className="flex items-center justify-between gap-3 rounded-md bg-white/5 px-3 py-3 text-sm"><span className="font-bold"><span className="mr-2 text-[var(--accent)]">{index + 1}.</span>{row.team}</span><span className="whitespace-nowrap text-paper/75">{Number(row.avg_points).toFixed(1)} P · {row.participants}</span></li>)}</ol> : <p className="mt-4 text-sm text-paper/75">Rangliste wird geladen oder es gibt noch keine Antworten.</p>}
            <div className="mt-5 rounded-md border border-white/10 bg-black/10 p-4 text-sm text-paper/75">
              <p className="font-bold text-paper">Was passiert technisch?</p>
              <ol className="mt-2 list-inside list-decimal space-y-1"><li>Frontend holt eine offene Frage.</li><li>Backend prüft deine Antwort.</li><li>Punkte und Rangliste kommen aus PostgreSQL.</li></ol>
            </div>
          </aside>
        </div>
        {error && !round && !token && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
      </div>
    </main>
  );
}
