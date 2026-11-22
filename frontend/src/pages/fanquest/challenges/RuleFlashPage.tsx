import FanQuestLayout from "../../../components/FanQuestLayout";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { TOKEN_KEY, errorText, fetchFan, logout, profileFromStorage, request, startWatching, watchParams, type Fan } from "../../../lib/fanApi";
import { readFanProfile } from "../../../lib/fanProfile";
import { ChallengeIntro, EmptyState, GameError, GameFoot, GameFrame, GameStatus, GuestPrompt, JoinGate, PrimaryButton } from "./ChallengeKit";
import { openSteps, useRunningPoints, useTrail } from "./gameSteps";
import GameThanks from "./GameThanks";
import { QuizOptions, QuizReveal, type QuizOption, type QuizResolution } from "./QuizParts";

type Round = {
  round_id: number;
  level: string;
  question: { topic: string; text: string; options: QuizOption[] };
};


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
    void fetchFan().then((current) => {
      // A guest token the backend no longer knows is of no use.
      if (!current) localStorage.removeItem(TOKEN_KEY);
      setFan(current);
    });
  }, []);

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

  const points = useRunningPoints(resolution && round ? round.round_id : null, resolution?.points);
  const trail = useTrail(resolution && round ? round.round_id : null, resolution ? (resolution.correct ? "right" : "wrong") : null);
  const playing = !introOpen && Boolean(fan && round);

  return (
    <FanQuestLayout profile={personalization} pageId="challenges" pageTitle="Rule Flash">
      <GameFrame game="rules" points={player ? points : null} steps={playing ? openSteps(trail, round?.round_id) : null} onHelp={introOpen ? undefined : () => setIntroOpen(true)}>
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
            ? "Expert mode: the finer points, like the Coach's Challenge or slew-footing." : undefined}
          onStart={() => setIntroOpen(false)}
        />
        : fan === undefined ? <p className="gf-text">Loading …</p>
        : fan === null ? <JoinGate title="Ready for a rule?" text={`Sign up or log in to answer and score for ${team}. Or just have a look at the questions first.`} busy={busy} onSignUp={signUp} onLogIn={logIn} onWatch={() => void watchAsGuest()} />
        : round && question ? <>
          <div>
            <h2 id="rf-question" className="gf-question">{question.text}</h2>
            <QuizOptions labelledBy="rf-question" options={question.options} choice={choice} resolution={resolution} disabled={busy} onChoose={(option) => void answer(option)} />
            {error && <GameError>{error}</GameError>}
          </div>
          {guest ? <GuestPrompt
            title={choice ? "Want to know if you were right?" : "Know the answer?"}
            text={`${unverified ? "Verify your email address to answer" : "Sign up or log in to answer"}, score for ${team} and see the rule explained.`}
            unverified={unverified} busy={busy} onVerify={verify} onSignUp={signUp} onLogIn={logIn}
            skipLabel="Next rule" onSkip={() => setSkip((value) => value + 1)}
          />
          : resolution && <GameFoot>
            <QuizReveal resolution={resolution} />
            <PrimaryButton disabled={busy} onClick={() => void loadRound(0)}>Next question</PrimaryButton>
          </GameFoot>}
        </> : <EmptyState title="All caught up" text={error || "You have answered every rule question for now."}
          action={<button type="button" onClick={() => void loadRound(guest ? skip : 0)} disabled={busy} className="rd-btn is-ghost">Try again</button>} />}
        {error && fan === null && <GameError>{error}</GameError>}
        {fan && !introOpen && <GameStatus text={status || hint} registered={Boolean(fan?.registered)} onEnd={() => void endSession()} />}
      </GameFrame>
      <GameThanks play={resolution && round ? { key: round.round_id, game: "rules", points: resolution.points, right: resolution.correct ? 1 : 0 } : null} finished={finished} team={team} teamId={teamId} />
    </FanQuestLayout>
  );
}
