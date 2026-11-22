import FanQuestLayout from "../../../components/FanQuestLayout";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { TOKEN_KEY, errorText, fetchFan, logout, profileFromStorage, request, startWatching, type Fan } from "../../../lib/fanApi";
import { readFanProfile } from "../../../lib/fanProfile";
import { ChallengeIntro, GameError, GameFoot, GameFrame, GameStatus, PrimaryButton } from "./ChallengeKit";
import GameThanks, { type FinishedGame } from "./GameThanks";
import { teamLook } from "./playerCardLook";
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

  return (
    <FanQuestLayout profile={personalization} pageId="challenges" pageTitle="Prediction of the Day">
      <GameFrame game="predict" onHelp={introOpen ? undefined : () => setIntroOpen(true)}>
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
          onStart={() => setIntroOpen(false)}
        />
        : fan === undefined || matches === null ? <p className="gf-text">Loading …</p>
        : <>
          <div>
            <h2 className="gf-question">Who wins, and by how much?</h2>
            {days.length > 0 && <div className="rd-segmented pd-days" role="tablist" aria-label="Match days">
              {days.map(([key, dayGames]) => <button key={key} type="button" role="tab" aria-selected={key === shownDay} onClick={() => setDay(key)}>
                {dayLabel(dayGames[0].starts_at)}
              </button>)}
            </div>}

            {!games.length && <div className="gf-lead">
              <p className="gf-text" role={error ? "alert" : undefined}>{error || "No games scheduled yet."}</p>
              {error && <button type="button" className="rd-btn is-ghost mt-4" onClick={() => void load()}>Try again</button>}
            </div>}
            <ul className="pd-games">
              {games.map((game) => {
                const score = scoreOf(game);
                const unsaved = drafts[game.match_id] != null;
                const tie = score.home_score === score.away_score;
                const points = game.prediction?.points;
                return <li key={game.match_id} className="pd-game">
                  <div className="pd-meta">
                    <span>Game {game.game_number} · {timeLabel(game.starts_at)}</span>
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
                    <button type="button" disabled={tie || saving === game.match_id || (!unsaved && game.prediction != null)} onClick={() => void save(game)} className={`rd-btn pd-save ${unsaved && !tie ? "" : "is-ghost"}`}>
                      {saving === game.match_id ? "Saving …" : game.prediction && !unsaved ? "Saved" : game.prediction ? "Update" : "Save"}
                    </button>
                    {tie && unsaved && <p className="pd-note">Overtime always decides: pick a winner.</p>}
                  </div>
                  : game.prediction ? <p className="pd-mine">
                    Your prediction: <strong>{game.prediction.home_score}:{game.prediction.away_score}</strong>
                    {points != null && <span className="pd-points" data-hit={points > 0 || undefined}>+{points} pts</span>}
                  </p>
                  : game.open && <p className="pd-mine">{unverified ? "Verify your email address" : "Sign up or log in"} to predict this game.</p>}
                </li>;
              })}
            </ul>
            {error && games.length > 0 && <GameError>{error}</GameError>}

            <section aria-labelledby="pd-leaders" className="gf-section">
              <h3 id="pd-leaders" className="gf-section-title">Top predictors</h3>
              <p className="gf-note mt-0">Total prediction points. A tie goes to more exact scores.</p>
              {board?.top.length ? <ol className="pd-leaders">{board.top.map((row) => <li key={`${row.place}-${row.nickname}`} className="rd-row">
                <span className="pd-place">{row.place}</span>
                <span className="rd-row-main"><span className="rd-row-title [overflow-wrap:anywhere]">{row.nickname}</span><span className="rd-row-meta">{row.exact_scores} exact</span></span>
                <span className="pd-total">{row.points} pts</span>
              </li>)}</ol> : <p className="gf-note">No game has been scored yet.</p>}
              {board?.me && board.me.place > board.top.length && <p className="gf-note">You: #{board.me.place} · {board.me.points} pts</p>}
            </section>
          </div>

          {fan !== null && !player && games.some((game) => game.open) && <GameFoot>
            {unverified ? <PrimaryButton onClick={verify} arrow={false}>Verify email</PrimaryButton> : <>
              <PrimaryButton onClick={signUp} arrow={false}>Sign up to predict</PrimaryButton>
              <button type="button" onClick={logIn} className="rd-btn is-ghost">Log in</button>
            </>}
          </GameFoot>}
          {fan === null && <GameFoot>
            <PrimaryButton onClick={signUp} arrow={false}>Sign up to predict</PrimaryButton>
            <div className="gf-pair">
              <button type="button" onClick={logIn} className="rd-btn is-ghost">Log in</button>
              <button type="button" onClick={() => void watchAsGuest()} className="rd-btn is-ghost">Just watch</button>
            </div>
          </GameFoot>}
        </>}
        {error && fan === null && <GameError>{error}</GameError>}
        {fan && !introOpen && <GameStatus text={status || hint} registered={Boolean(fan?.registered)} onEnd={() => void endSession()} />}
      </GameFrame>
      <GameThanks play={thanks} team={team} teamId={teamId} delay={500} />
    </FanQuestLayout>
  );
}
