import type { FanProfile } from "./fanProfile";

// Extend the existing profile entry route; the plain route remains onboarding/settings.
export const FAN_PASS_PATH = "/onboarding/confirm?view=pass";
export const PROFILE_SETTINGS_PATH = "/onboarding/confirm";
export const PROFILE_SETUP_PATH = "/onboarding/nickname";
// Returning fans log in here and land on Home, never in the onboarding steps.
export const LOGIN_PATH = "/register?mode=login";
// A browser profile becomes an account here; the fan returns to Home afterwards.
export const SIGN_UP_PATH = "/register?next=/home";

export function fanProfileDestination(profile: Pick<FanProfile, "hasProfile">) {
  return profile.hasProfile ? FAN_PASS_PATH : PROFILE_SETUP_PATH;
}
