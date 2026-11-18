import { Navigate, useSearchParams } from "react-router";
import type { PreviewGame } from "../../../lib/challengePreview";
import ConnectedGoalOrNotPage from "./ConnectedGoalOrNotPage";
import TempoCheckPage from "./TempoCheckPage";
import FanDuelPage from "./FanDuelPage";
import GameChroniclePage from "./GameChroniclePage";
import PeriodQuizPage from "./PeriodQuizPage";

/** Only the regular API-backed games are reachable; retired preview links return to the hub. */
export default function ChallengeRoute({ game }: { game: PreviewGame }) {
  const [params] = useSearchParams();
  if (params.has("preview")) return <Navigate to="/challenges" replace />;
  if (game === "period-quiz") return <PeriodQuizPage />;
  const Page = game === "goal-or-not" ? ConnectedGoalOrNotPage : game === "tempo-check" ? TempoCheckPage : game === "fan-duel" ? FanDuelPage : GameChroniclePage;
  return <Page />;
}
