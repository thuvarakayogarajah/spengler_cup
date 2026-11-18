import FanQuestLayout from "../../../components/FanQuestLayout";
import { FillText } from "../../../components/Motion";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { TOKEN_KEY, errorText, fetchFan, logout, profileFromStorage, request, startWatching, type Fan } from "../../../lib/fanApi";
import { readFanProfile } from "../../../lib/fanProfile";
import { ChallengeIntro, HowToPlayButton, PlayingFor, ScoringPanel } from "./ChallengeKit";
import GameThanks, { type FinishedGame } from "./GameThanks";
import { cardStyle, teamLook } from "./playerCardLook";
import "./PlayerCardKit.css";
import "./Predictions.css";

type Score = { home_score: number; away_score: number };
type Match = {
  match_id: number;
  game_number: number;
  starts_at: string;
  home_team: string;
  away_team: string;
  teams_known: boolean;
  started: boolean;
  open: boolean;
  result: Score | null;
  prediction: (Score & { points: number | null }) | null;
};
type LeaderRow = { nickname: string; team: string; points: number; exact_scores: number; scored: number; place: number };
type Leaderboard = { top: LeaderRow[]; me: LeaderRow | null };

// Same rule as prediction_points in the backend; shown here for transparency only.
const TIERS = [
  { label: "Exact score", points: 10 },
  { label: "Right goal difference", points: 6 },
  { label: "Right winner", points: 3 },
  { label: "Wrong winner", points: 0 },
];
const RATINGS: Record<number, string> = { 10: "Spot on!", 6: "So close", 3: "Right winner", 0: "Not this time" };
const MAX_GOALS = 20;
// The games are in Davos; days and times follow local time there, wherever the fan is.
const ZONE = "Europe/Zurich";
const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE }).format(new Date(iso));
const dayLabel = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, weekday: "short", day: "numeric", month: "short" }).format(new Date(iso));
const timeLabel = (iso: string) => new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

function TeamName({ name }: { name: string }) {
  const logo = teamLook(name).logo;
  return <span className="pd-team">
    {logo ? <img src={logo} alt="" className="pd-logo" /> : <span className="pd-logo pd-logo-empty" aria-hidden="true" />}
    <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
  </span>;
}

function Stepper({ label, value, onChange, disabled }: { label: string; value: number; onChange: (value: number) => void; disabled: boolean }) {
  return <div className="pd-stepper" role="group" aria-label={label}>
    <button type="button" onClick={() => onChange(value - 1)} disabled={disabled || value <= 0} aria-label={`${label}: one goal less`}>−</button>
    <output aria-live="polite">{value}</output>
    <button type="button" onClick={() => onChange(value + 1)} disabled={disabled || value >= MAX_GOALS} aria-label={`${label}: one goal more`}>+</button>
  </div>;
}

export default function PredictionsPage() {
  const navigate = useNavigate();
  const [personalization] = useState(readFanProfile);
  const [profile] = useState(profileFromStorage);
  // undefined while checking, null when the backend knows neither a session nor a guest token.
  const [fan, setFan] = useState<Fan | null | undefined>(undefined);
  const [matches, setMatches] = useState<Match[] | null>(null);
  // Unsaved scores per game; a saved prediction is the starting point.
  const [drafts, setDrafts] = useState<Record<number, Score>>({});
  const [day, setDay] = useState<string | null>(null);
  const [board, setBoard] = useState<Leaderboard | null>(null);
  const [introOpen, setIntroOpen] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [thanks, setThanks] = useState<FinishedGame | null>(null);
  // Accounts play once their email is verified; until then they watch like guests.
  const player = Boolean(fan?.registered && fan.email_verified);
  const unverified = Boolean(fan?.registered && !fan.email_verified);
  const hint = !fan ? "" : unverified
    ? "Verify your email address to predict. Until then you can watch."
    : player
    ? "You can change a prediction until puck drop. Points come once the final score is in."
    : "Preview: you can look at the games. Sign up or log in to predict.";
  const signUp = () => navigate(`/register?next=${encodeURIComponent("/challenges/predictions")}`);
  const logIn = () => navigate(`/register?mode=login&next=${encodeURIComponent("/challenges/predictions")}`);
  const verify = () => navigate(`/verify-email?next=${encodeURIComponent("/challenges/predictions")}`);

  const load = useCallback(async () => {
    setError("");
    try {
      const [games, leaders] = await Promise.all([
        request<Match[]>("/api/v1/predictions/matches"),
        request<Leaderboard>("/api/v1/predictions/leaderboard").catch(() => null),
      ]);
      setMatches(games);
      setBoard(leaders);
    } catch (cause) {
      setMatches([]);
      setError(errorText(cause, "The games could not be loaded."));
    }
  }, []);

  useEffect(() => {
    void fetchFan().then((current) => {
      // A guest token the backend no longer knows is of no use.
      if (!current) localStorage.removeItem(TOKEN_KEY);
      setFan(current);
    });
  }, []);

  useEffect(() => {
    if (fan === undefined) return;
    void load();
  }, [fan, load]);

  const days = useMemo(() => {
    const byDay = new Map<string, Match[]>();
    for (const game of matches ?? []) byDay.set(dayKey(game.starts_at), [...(byDay.get(dayKey(game.starts_at)) ?? []), game]);
    return [...byDay.entries()];
  }, [matches]);
  // The day of the next game without a result, or the last day once the tournament is over.
  const defaultDay = days.find(([, games]) => games.some((game) => !game.result))?.[0] ?? days.at(-1)?.[0] ?? null;
  const shownDay = day ?? defaultDay;
  const games = days.find(([key]) => key === shownDay)?.[1] ?? [];

  async function watchAsGuest() {
    setError("");
    try {
      startWatching();
      setFan(await fetchFan());
    } catch (cause) {
      setError(errorText(cause, "Could not connect. Please try again."));
    }
  }

  function scoreOf(game: Match): Score {
    return drafts[game.match_id] ?? game.prediction ?? { home_score: 0, away_score: 0 };
  }

  function change(game: Match, side: keyof Score, value: number) {
    setDrafts((current) => ({ ...current, [game.match_id]: { ...scoreOf(game), [side]: value } }));
    setStatus("");
  }

  async function save(game: Match) {
    const score = scoreOf(game);
    setSaving(game.match_id);
    setError("");
    try {
      await request(`/api/v1/predictions/${game.match_id}`, { method: "PUT", body: JSON.stringify(score) });
      setDrafts(({ [game.match_id]: _saved, ...rest }) => rest);
      setStatus(`Prediction saved: ${game.home_team} ${score.home_score}:${score.away_score} ${game.away_team}.`);
      setThanks({ key: `${game.match_id}-${score.home_score}-${score.away_score}`, game: "predict", points: 0, message: "Your prediction is in. Points follow after the final whistle.", detail: `You predicted ${score.home_score}:${score.away_score} for ${game.home_team} vs. ${game.away_team}.` });
      await load();
    } catch (cause) {
      setError(errorText(cause, "Your prediction could not be saved.", {
        403: "Sign up or log in to predict.",
        409: "Predictions for this game are closed.",
        422: "A hockey game always has a winner: the scores cannot be equal.",
      }));
    } finally {
      setSaving(null);
    }
  }

  async function endSession() {
    await logout();
    // Same as Log out in the sidebar: back to Home with a fresh page.
    if (fan?.registered) return window.location.assign("/home");
    setFan(null); setDrafts({}); setError("");
    setStatus("Preview ended.");
  }

  // Neutral fans play for HC Davos (see fanApi), so they also get the HC Davos logo and mascot.
  const teamId = personalization.team ?? "hcd";
  const team = fan?.team ?? profile.team;
  // Hitsch reacts to the last scored prediction of the day shown.
  const lastScored = [...games].reverse().find((game) => game.prediction?.points != null)?.prediction?.points;

  return (
    <FanQuestLayout profile={personalization} pageId="challenges" pageTitle="Prediction of the Day">
      <div className="fanquest-body stagger mx-auto max-w-[1180px]">
        <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
          <div className="min-w-0">
            <button type="button" onClick={() => navigate("/challenges")} className="text-sm font-semibold text-paper/75 hover:text-paper">← All challenges</button>
            <h2 className="fanquest-page-title display mt-2 text-3xl sm:text-5xl"><span>Prediction</span>{" "}<FillText outline>of the Day.</FillText></h2>
            <p className="mt-2 text-base text-paper/75">Predict the final score of today's games before puck drop.</p>
          </div>
          <PlayingFor teamId={teamId} team={team} game="predict" />
        </div>

        <div className="ck-game-layout pd-layout" data-stage={introOpen ? "rules" : "playing"}>
          <section className="ck-main fan-glass min-w-0 rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7">
            {introOpen ? <ChallengeIntro
              teamId={teamId}
              pose={2}
              poseAlt="Hitsch thinking about tonight's score"
              lead="Who wins tonight, and by how much? Put your prediction in before the puck drops."
              steps={[
                { title: "Pick a game", text: "Every Spengler Cup day has its own games. Knockout games open once both teams are known." },
                { title: "Predict the final score", text: "Overtime and shootout count, so there is always a winner. Change it as often as you like until puck drop." },
                { title: "Collect points", text: "10 for the exact score, 6 for the right goal difference, 3 for the right winner." },
              ]}
              note="Prediction points have their own leaderboard and don't change your team's Fan Duel score."
              onStart={() => setIntroOpen(false)}
            />
            : fan === undefined || matches === null ? <p className="py-10 text-paper/75">Loading …</p>
            : <>
              <div className="flex items-start justify-between gap-4">
                <div className="pd-days" role="tablist" aria-label="Match days">
                  {days.map(([key, dayGames]) => <button key={key} type="button" role="tab" aria-selected={key === shownDay} onClick={() => setDay(key)} className="pd-day" data-selected={key === shownDay || undefined}>
                    {dayLabel(dayGames[0].starts_at)}
                  </button>)}
                </div>
                <HowToPlayButton game="Prediction of the Day" onClick={() => setIntroOpen(true)} />
              </div>

              {!games.length && <div className="py-10 text-paper/75">
                <p role={error ? "alert" : undefined}>{error || "No games scheduled yet."}</p>
                {error && <button type="button" className="mt-4 min-h-11 rounded-md border border-white/25 px-5 font-bold hover:bg-white/10" onClick={() => void load()}>Try again</button>}
              </div>}
              <ul className="mt-5 grid gap-4">
                {games.map((game) => {
                  const score = scoreOf(game);
                  const unsaved = drafts[game.match_id] != null;
                  const tie = score.home_score === score.away_score;
                  const points = game.prediction?.points;
                  const look = teamLook(team);
                  return <li key={game.match_id} className="pk-frame pd-game" style={cardStyle(look)}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-paper/70">
                      <span>Game {String(game.game_number).padStart(2, "0")} · {timeLabel(game.starts_at)}</span>
                      <span className="pd-state" data-state={game.result ? "final" : game.open ? "open" : "locked"}>
                        {game.result ? "Final" : game.open ? "Open until puck drop" : game.teams_known ? "Locked" : "Teams not known yet"}
                      </span>
                    </div>

                    <div className="pd-matchup">
                      <TeamName name={game.home_team} />
                      {game.result
                        ? <span className="pd-result" aria-label={`Final score ${game.result.home_score} to ${game.result.away_score}`}>{game.result.home_score}:{game.result.away_score}</span>
                        : <span className="pd-vs" aria-hidden="true">vs</span>}
                      <TeamName name={game.away_team} />
                    </div>

                    {game.open && player ? <div className="pd-predict">
                      <Stepper label={game.home_team} value={score.home_score} onChange={(value) => change(game, "home_score", value)} disabled={saving === game.match_id} />
                      <span className="pd-colon" aria-hidden="true">:</span>
                      <Stepper label={game.away_team} value={score.away_score} onChange={(value) => change(game, "away_score", value)} disabled={saving === game.match_id} />
                      <button type="button" disabled={tie || saving === game.match_id || (!unsaved && game.prediction != null)} onClick={() => void save(game)} className="pd-save min-h-12 rounded-md bg-[var(--accent)] px-5 font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-50">
                        {saving === game.match_id ? "Saving …" : game.prediction && !unsaved ? "Saved" : game.prediction ? "Update" : "Save"}
                      </button>
                      {tie && unsaved && <p className="pd-note">Overtime always decides: pick a winner.</p>}
                    </div>
                    : game.prediction ? <p className="mt-3 text-sm">
                      Your prediction: <strong>{game.prediction.home_score}:{game.prediction.away_score}</strong>
                      {points != null && <span className="pd-points" data-hit={points > 0 || undefined}>+{points} pts</span>}
                    </p>
                    : game.open && <p className="mt-3 text-sm text-paper/70">{unverified ? "Verify your email address" : "Sign up or log in"} to predict this game.</p>}
                  </li>;
                })}
              </ul>

              {fan !== null && !player && games.some((game) => game.open) && <div className="mt-5 flex flex-wrap gap-3">
                {unverified ? <button type="button" onClick={verify} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Verify email</button> : <>
                  <button type="button" onClick={signUp} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Sign up to predict</button>
                  <button type="button" onClick={logIn} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10">Log in</button>
                </>}
              </div>}
              {fan === null && <div className="mt-5 flex flex-wrap gap-3">
                <button type="button" onClick={signUp} className="min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Sign up to predict</button>
                <button type="button" onClick={logIn} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10">Log in</button>
                <button type="button" onClick={() => void watchAsGuest()} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10">Just watch</button>
              </div>}
            </>}
            {error && games.length > 0 && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
            {fan && !introOpen && <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-sm text-paper/60">
              <p role="status">{status || hint}</p>
              <button type="button" onClick={() => void endSession()} className="font-semibold text-paper/75 underline-offset-4 hover:text-paper hover:underline">{fan?.registered ? "Log out" : "End preview"}</button>
            </div>}
          </section>

          <div className="ck-sidebar">
            <ScoringPanel
              tiers={TIERS}
              intro="Points come once an admin enters the final score, overtime and shootout included."
              result={lastScored != null ? { points: lastScored, rating: RATINGS[lastScored] ?? "Scored", pose: lastScored === 10 ? 6 : lastScored > 0 ? 5 : 3 } : undefined}
              teamId={teamId}
              team={team}
            />
            <section aria-labelledby="pd-leaders" className="pk-frame ck-panel p-5" style={cardStyle(teamLook(team))}>
              <h3 id="pd-leaders" className="text-lg font-extrabold">Top predictors</h3>
              <p className="mt-1 text-sm text-paper/70">Total prediction points. A tie goes to more exact scores.</p>
              {board?.top.length ? <ol className="mt-4 space-y-1.5">{board.top.map((row) => <li key={`${row.place}-${row.nickname}`} className="pk-box flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span className="flex min-w-0 items-center gap-2 font-bold"><span className="font-mono text-[var(--card-accent)]">{row.place}</span><span className="[overflow-wrap:anywhere]">{row.nickname}</span></span>
                <span className="shrink-0 text-right font-mono text-xs leading-tight text-paper/75">{row.points} pts<br />{row.exact_scores} exact</span>
              </li>)}</ol> : <p className="mt-4 text-sm text-paper/75">No game has been scored yet.</p>}
              {board?.me && board.me.place > board.top.length && <p className="mt-3 font-mono text-xs text-paper/75">You: #{board.me.place} · {board.me.points} pts</p>}
            </section>
          </div>
        </div>
        {error && fan === null && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
      </div>
      <GameThanks play={thanks} team={team} teamId={teamId} delay={500} />
    </FanQuestLayout>
  );
}
