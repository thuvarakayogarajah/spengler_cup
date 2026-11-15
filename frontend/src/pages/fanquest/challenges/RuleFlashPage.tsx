import FanQuestLayout from "../../../components/FanQuestLayout";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { TOKEN_KEY, errorText, fetchFan, logout, profileFromStorage, request, startWatching, watchParams, type Fan, type TeamStanding } from "../../../lib/fanApi";
import { readFanProfile } from "../../../lib/fanProfile";
import { ChallengeIntro, ChallengeTitle, FanDuelPanel, HowToPlayButton, PlayingFor, ScoringPanel } from "./ChallengeKit";
import GameThanks from "./GameThanks";
import { QuizOptions, QuizReveal, type QuizOption, type QuizResolution } from "./QuizParts";

type Round = {
  round_id: number;
  level: string;
  question: { topic: string; text: string; options: QuizOption[] };
};

// Same rule as QUIZ_HIT_POINTS in the backend; shown here for transparency only.
const TIERS = [
  { label: "Right answer", points: 10 },
  { label: "Wrong answer", points: 0 },
];

export default function RuleFlashPage() {
  const navigate = useNavigate();
  const [personalization] = useState(readFanProfile);
  const [profile] = useState(profileFromStorage);
  // undefined while checking, null when the backend knows neither a session nor a guest token.
  const [fan, setFan] = useState<Fan | null | undefined>(undefined);
  const [skip, setSkip] = useState(0);
  const [round, setRound] = useState<Round | null>(null);
  const [choice, setChoice] = useState<string | null>(null);
  const [resolution, setResolution] = useState<QuizResolution | null>(null);
  // Hitsch explains the game every time it is opened; the info button brings it back.
  const [introOpen, setIntroOpen] = useState(true);
  const [standings, setStandings] = useState<TeamStanding[]>([]);
  const [busy, setBusy] = useState(false);
  // Every round is played: the moment for the thank-you window.
  const [finished, setFinished] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  // Accounts play once their email is verified; until then they watch like guests.
  const player = Boolean(fan?.registered && fan.email_verified);
  const unverified = Boolean(fan?.registered && !fan.email_verified);
  const guest = fan ? !player : false;
  const hint = !fan ? "" : unverified
    ? "Verify your email address to play. Until then you can watch."
    : player
    ? "Your answer locks as soon as you tap it. No clock: take your time until the break ends."
    : "Preview: you can read the questions. Sign up or log in to answer and see the solutions.";
  const signUp = () => navigate(`/register?next=${encodeURIComponent("/challenges/rule-flash")}`);
  const logIn = () => navigate(`/register?mode=login&next=${encodeURIComponent("/challenges/rule-flash")}`);
  const verify = () => navigate(`/verify-email?next=${encodeURIComponent("/challenges/rule-flash")}`);

  const loadStandings = useCallback(async () => {
    try {
      setStandings(await request<TeamStanding[]>("/api/v1/leaderboard/teams"));
    } catch {
      // The challenge still works if the public leaderboard is temporarily unavailable.
    }
  }, []);

  const loadRound = useCallback(async (offset: number) => {
    setBusy(true);
    setFinished(false);
    setError("");
    setChoice(null);
    setResolution(null);
    setStatus("");
    try {
      setRound(await request<Round>(`/api/v1/rounds/next?game_code=K3&skip=${offset}&${watchParams()}`));
    } catch (cause) {
      setRound(null);
      setFinished((cause as { status?: number } | null)?.status === 404);
      setError(errorText(cause, "The question could not be loaded.", {
        // A 404 means this fan has answered every rule question there is.
        404: "You have answered every rule question. Well played!",
      }));
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void loadStandings();
    void fetchFan().then((current) => {
      // A guest token the backend no longer knows is of no use.
      if (!current) localStorage.removeItem(TOKEN_KEY);
      setFan(current);
    });
  }, [loadStandings]);

  useEffect(() => {
    if (!fan) return;
    void loadRound(player ? 0 : skip);
  }, [fan, skip, loadRound]);

  async function watchAsGuest() {
    setBusy(true);
    setError("");
    try {
      startWatching();
      setFan(await fetchFan());
    } catch (cause) {
      setError(errorText(cause, "Could not connect. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  async function answer(option: QuizOption) {
    if (choice || !round) return;
    // Locked on the tap itself, before the server has replied.
    setChoice(option.id);
    if (!player) return;
    setBusy(true);
    setError("");
    try {
      const result = await request<QuizResolution>(`/api/v1/rounds/${round.round_id}/answers`, {
        method: "POST",
        body: JSON.stringify({ answer: { choice: option.id } }),
      });
      setResolution(result);
      setStatus(result.correct ? "Right! Your points count for your team." : "Answer saved.");
      await loadStandings();
    } catch (cause) {
      setChoice(null);
      setError(errorText(cause, "Your answer could not be saved.", {
        403: "Sign up or log in to answer.",
        409: "You have already answered this question.",
        422: "Pick one of the answers.",
      }));
    } finally {
      setBusy(false);
    }
  }

  async function endSession() {
    await logout();
    // Same as Log out in the sidebar: back to Home with a fresh page.
    if (fan?.registered) return window.location.assign("/home");
    setFan(null); setRound(null); setChoice(null); setResolution(null); setError(""); setSkip(0);
    setStatus("Preview ended.");
  }

  // Neutral fans play for HC Davos (see fanApi), so they also get the HC Davos logo and mascot.
  const teamId = personalization.team ?? "hcd";
  const team = fan?.team ?? profile.team;
  const level = fan?.level ?? profile.level;
  const question = round?.question;

  return (
    <FanQuestLayout profile={personalization} pageId="challenges" pageTitle="Rule Flash">
      <div className="fanquest-body ck-game-page rf-page stagger mx-auto max-w-[1180px]">
        <div className="ck-game-header">
          <div className="min-w-0">
            <button type="button" onClick={() => navigate("/challenges")} className="text-sm font-semibold text-paper/75 hover:text-paper">← All challenges</button>
            <ChallengeTitle game="rules" />
            <p className="mt-2 text-base text-paper/75">One quick question about the rules of ice hockey.</p>
          </div>
          <PlayingFor teamId={teamId} team={team} game="rules" />
        </div>

        <div className="ck-game-layout" data-stage={introOpen ? "rules" : "playing"}>
          <section className="ck-main fan-glass min-w-0 rounded-md border border-white/15 bg-[var(--surface)] p-5 sm:p-7">
            {introOpen ? <ChallengeIntro
              teamId={teamId}
              pose={2}
              poseAlt="Hitsch thinking about the rules"
              lead="Icing, faceoff, power play: ice hockey has a few rules worth knowing. Let's see how many you know already."
              steps={[
                { title: "Read the question", text: "One rule question with four answers." },
                { title: "Tap your answer", text: "Your first tap counts: the answer locks straight away. No clock, only the break sets the limit." },
                { title: "Learn the rule", text: `The solution explains the rule in a sentence or two. 10 points for every right answer, for ${team}.` },
              ]}
              note={level === "expert"
                ? "Expert mode: the finer points, like the Coach's Challenge or slew-footing."
                : "Beginner mode: the basics every fan should know."}
              onStart={() => setIntroOpen(false)}
            />
            : fan === undefined ? <p className="py-10 text-paper/75">Loading …</p>
            : fan === null ? <div className="py-10">
              <div className="flex items-start justify-between gap-4">
                <h3 className="display text-2xl sm:text-3xl">Ready for a rule?</h3>
                <HowToPlayButton game="Rule Flash" onClick={() => setIntroOpen(true)} />
              </div>
              <p className="mt-3 max-w-md text-paper/75">Sign up or log in to answer and score for {team} in the Fan Duel. Or just have a look at the questions first.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={signUp} className="ck-primary min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Sign up to play</button>
                <button type="button" onClick={logIn} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10">Log in</button>
                <button type="button" onClick={() => void watchAsGuest()} disabled={busy} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10 disabled:opacity-60">{busy ? "Connecting …" : "Just watch"}</button>
              </div>
            </div> : round && question ? <>
              <div className="flex items-start justify-between gap-4">
                <p className="tag text-[var(--accent-soft)]">Rule Flash · {level === "expert" ? "Expert" : "Beginner"}</p>
                <HowToPlayButton game="Rule Flash" onClick={() => setIntroOpen(true)} />
              </div>

              <h3 id="rf-question" className="display mt-4 text-2xl sm:text-3xl">{question.text}</h3>
              <QuizOptions labelledBy="rf-question" options={question.options} choice={choice} resolution={resolution} disabled={busy} onChoose={(option) => void answer(option)} />

              {resolution && <QuizReveal resolution={resolution} />}

              {guest ? <div className="mt-5 rounded-md border border-white/15 bg-white/5 p-5">
                <p className="font-bold">{choice ? "Want to know if you were right?" : "Know the answer?"}</p>
                <p className="mt-1 text-sm text-paper/75">{unverified ? "Verify your email address to answer" : "Sign up or log in to answer"}, score for {team} and see the rule explained.</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {unverified ? <button type="button" onClick={verify} className="ck-primary min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Verify email</button> : <>
                    <button type="button" onClick={signUp} className="ck-primary min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)]">Sign up to play</button>
                    <button type="button" onClick={logIn} className="min-h-12 rounded-md border border-white/25 px-6 font-bold hover:bg-white/10">Log in</button>
                  </>}
                  <button type="button" disabled={busy} onClick={() => setSkip((value) => value + 1)} className="min-h-12 rounded-md bg-white/10 px-5 font-bold hover:bg-white/15 disabled:opacity-60">Next rule</button>
                </div>
              </div>
              : resolution && <div className="mt-6 flex justify-end">
                <button type="button" disabled={busy} onClick={() => void loadRound(0)} className="ck-primary min-h-12 rounded-md bg-[var(--accent)] px-6 font-extrabold text-ink hover:bg-[var(--accent-hover)] disabled:opacity-60">Next rule</button>
              </div>}
            </> : <div className="py-10">
              <h3 className="display text-2xl">All caught up</h3>
              <p className="mt-3 max-w-md text-paper/75">{error || "You have answered every rule question for now."}</p>
              <button type="button" onClick={() => void loadRound(guest ? skip : 0)} disabled={busy} className="mt-5 min-h-12 rounded-md border border-white/25 px-5 font-bold hover:bg-white/10">Try again</button>
            </div>}
            {error && round && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
            {fan && !introOpen && <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-sm text-paper/60">
              <p role="status">{status || hint}</p>
              <button type="button" onClick={() => void endSession()} className="font-semibold text-paper/75 underline-offset-4 hover:text-paper hover:underline">{fan?.registered ? "Log out" : "End preview"}</button>
            </div>}
          </section>

          <div className="ck-sidebar">
            <ScoringPanel
              tiers={TIERS}
              intro="Every right answer scores for your team. Wrong answers cost nothing."
              // Hitsch cheers a right answer and points on to the next rule after a wrong one.
              result={resolution ? { points: resolution.points, rating: resolution.correct ? "Right!" : "Not this time", pose: resolution.correct ? 5 : 3 } : undefined}
              teamId={teamId}
              team={team}
            />
            <FanDuelPanel standings={standings} teamId={teamId} />
          </div>
        </div>
        {error && fan === null && <p role="alert" className="mt-4 rounded-md bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}
      </div>
      <GameThanks play={resolution && round ? { key: round.round_id, game: "rules", points: resolution.points } : null} finished={finished} team={team} teamId={teamId} />
    </FanQuestLayout>
  );
}
