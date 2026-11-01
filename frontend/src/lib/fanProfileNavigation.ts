import type { FanProfile } from "./fanProfile";

// Extend the existing profile entry route; the plain route remains onboarding/settings.
export const FAN_PASS_PATH = "/onboarding/confirm?view=pass";
export const PROFILE_SETTINGS_PATH = "/onboarding/confirm";
export const PROFILE_SETUP_PATH = "/onboarding/nickname";

export function fanProfileDestination(profile: Pick<FanProfile, "hasProfile">) {
  return profile.hasProfile ? FAN_PASS_PATH : PROFILE_SETUP_PATH;
}
