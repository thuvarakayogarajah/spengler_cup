import { useNavigate, useSearchParams } from "react-router";
import { onboardingDestination, onboardingPath } from "./onboardingNavigation";

export function useOnboardingNavigate() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  return (path: string) => navigate(path === "/home"
    ? onboardingDestination(params.get("next"))
    : onboardingPath(path, params.get("next")));
}
