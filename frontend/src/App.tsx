
import { BrowserRouter, Routes, Route, Navigate } from "react-router";
import Preloader from "./components/Preloader";
import WelcomePage from "./pages/WelcomePage";
import NicknamePage from "./pages/onboarding/NicknamePage";
import TeamSelectionPage from "./pages/onboarding/TeamSelectionPage";
import LevelSelectionPage from "./pages/onboarding/LevelSelectionPage";
import ConfirmProfilePage from "./pages/onboarding/ConfirmProfilePage";
import RegistrationPage from "./pages/onboarding/RegistrationPage";
import VerifyEmailPage from "./pages/onboarding/VerifyEmailPage";
import HomePage from "./pages/fanquest/HomePage";
import ChallengesPage from "./pages/fanquest/ChallengesPage";
import ConnectedGoalOrNotPage from "./pages/fanquest/challenges/ConnectedGoalOrNotPage";
import TempoCheckPage from "./pages/fanquest/challenges/TempoCheckPage";
import FanPassPage from "./pages/fanquest/FanPassPage";
import FanDuelPage from "./pages/fanquest/challenges/FanDuelPage";
import GameChroniclePage from "./pages/fanquest/challenges/GameChroniclePage";
import PeriodQuizPage from "./pages/fanquest/challenges/PeriodQuizPage";
import RuleFlashPage from "./pages/fanquest/challenges/RuleFlashPage";
import AboutFanQuestPage from "./pages/fanquest/AboutFanQuestPage";
import SchedulePage from "./pages/fanquest/SchedulePage";
import PlayerCardsPage from "./pages/fanquest/PlayerCardsPage";
import MatchReplayPage from "./pages/fanquest/MatchReplayPage";

function App() {
  return (
    <BrowserRouter>
      <Preloader />
      <Routes>
        <Route path="/" element={<WelcomePage />} />
        <Route
          path="/onboarding/nickname"
          element={<NicknamePage />}
        />
        <Route
          path="/onboarding/team"
          element={<TeamSelectionPage />}
        />
        <Route
          path="/onboarding/level"
          element={<LevelSelectionPage />}
        />
        <Route
          path="/onboarding/confirm"
          element={<ConfirmProfilePage />}
        />
        <Route path="/register" element={<RegistrationPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/leaderboard" element={<Navigate to="/challenges?tab=leaderboard" replace />} />
        <Route path="/profile" element={<FanPassPage />} />
        <Route path="/my-team" element={<Navigate to="/profile?tab=team" replace />} />
        <Route path="/players" element={<PlayerCardsPage />} />
        <Route path="/match-center" element={<MatchReplayPage />} />
        <Route path="/replay" element={<Navigate to="/match-center" replace />} />
        <Route path="/knowledge-level" element={<Navigate to="/profile?tab=knowledge" replace />} />
        <Route path="/about" element={<AboutFanQuestPage />} />
        <Route path="/schedule" element={<SchedulePage />} />
        <Route path="/challenges" element={<ChallengesPage />} />
        <Route path="/challenges/goal-or-not" element={<ConnectedGoalOrNotPage />} />
        <Route path="/challenges/tempo-check" element={<TempoCheckPage />} />
        <Route path="/challenges/fan-duel" element={<FanDuelPage />} />
        <Route path="/challenges/game-chronicle" element={<GameChroniclePage />} />
        <Route path="/challenges/period-quiz" element={<PeriodQuizPage />} />
        <Route path="/challenges/rule-flash" element={<RuleFlashPage />} />
        <Route path="/challenges/:challengeId" element={<ChallengesPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
