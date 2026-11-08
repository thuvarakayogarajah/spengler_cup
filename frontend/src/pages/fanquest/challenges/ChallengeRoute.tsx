import { useMemo, useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { CHALLENGE_PREVIEW_ENABLED, createPreviewTransport, type PreviewGame } from "../../../lib/challengePreview";
import { readFanProfile } from "../../../lib/fanProfile";
import ConnectedGoalOrNotPage from "./ConnectedGoalOrNotPage";
import TempoCheckPage from "./TempoCheckPage";
import FanDuelPage from "./FanDuelPage";
import GameChroniclePage from "./GameChroniclePage";
import PeriodQuizPage from "./PeriodQuizPage";
import PeriodQuizPreview from "./PeriodQuizPreview";

/** This route never changes auth. The production components retain their real API transport. */
export default function ChallengeRoute({ game }: { game: PreviewGame }) {
  const [params] = useSearchParams();
  const [profile] = useState(readFanProfile);
  const active = CHALLENGE_PREVIEW_ENABLED && params.get("preview") === "1";
  const transport = useMemo(() => active ? createPreviewTransport(game, profile) : undefined, [active, game, profile]);
  if (params.get("preview") === "1" && !CHALLENGE_PREVIEW_ENABLED) return <Navigate to="/challenges" replace />;
  // The preview keeps its sample questions; the regular route is the real quiz on the API.
  if (game === "period-quiz") return active ? <PeriodQuizPreview /> : <PeriodQuizPage />;
  const Page = game === "goal-or-not" ? ConnectedGoalOrNotPage : game === "tempo-check" ? TempoCheckPage : game === "fan-duel" ? FanDuelPage : GameChroniclePage;
  return <Page key={active ? "preview" : "regular"} preview={transport} />;
}
