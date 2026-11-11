import ChallengeRoute from "./pages/fanquest/challenges/ChallengeRoute";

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
import FanPassPage from "./pages/fanquest/FanPassPage";
import RuleFlashPage from "./pages/fanquest/challenges/RuleFlashPage";
import PredictionsPage from "./pages/fanquest/challenges/PredictionsPage";
import AboutFanQuestPage from "./pages/fanquest/AboutFanQuestPage";
import SchedulePage from "./pages/fanquest/SchedulePage";
import PlayerCardsPage from "./pages/fanquest/PlayerCardsPage";
import MatchReplayPage from "./pages/fanquest/MatchReplayPage";
import PrivacyPage from "./pages/fanquest/PrivacyPage";
import SignedInPage from "./pages/onboarding/SignedInPage";
import AccountSetupPage from "./pages/onboarding/AccountSetupPage";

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
        <Route path="/signed-in" element={<SignedInPage />} />
        <Route path="/welcome" element={<AccountSetupPage />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/leaderboard" element={<Navigate to="/challenges?tab=leaderboard" replace />} />
        <Route path="/profile" element={<FanPassPage />} />
        <Route path="/my-team" element={<Navigate to="/profile?tab=team" replace />} />
        <Route path="/players" element={<PlayerCardsPage />} />
        <Route path="/match-center" element={<MatchReplayPage />} />
        <Route path="/replay" element={<Navigate to="/match-center" replace />} />
        <Route path="/knowledge-level" element={<Navigate to="/profile?tab=knowledge" replace />} />
        <Route path="/about" element={<AboutFanQuestPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/schedule" element={<SchedulePage />} />
        <Route path="/challenges" element={<ChallengesPage />} />
        <Route path="/challenges/goal-or-not" element={<ChallengeRoute game="goal-or-not" />} />
        <Route path="/challenges/tempo-check" element={<ChallengeRoute game="tempo-check" />} />
        <Route path="/challenges/fan-duel" element={<ChallengeRoute game="fan-duel" />} />
        <Route path="/challenges/game-chronicle" element={<ChallengeRoute game="game-chronicle" />} />
        <Route path="/challenges/period-quiz" element={<ChallengeRoute game="period-quiz" />} />
        <Route path="/challenges/rule-flash" element={<RuleFlashPage />} />
        <Route path="/challenges/predictions" element={<PredictionsPage />} />
        <Route path="/challenges/:challengeId" element={<ChallengesPage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
