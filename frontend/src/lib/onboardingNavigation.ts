/** Preserve a same-site destination through every setup step. */
export function onboardingDestination(value: string | null): string {
  return value?.startsWith("/") && !value.startsWith("//") && !/[\\\r\n]/.test(value) ? value : "/home";
}

export function onboardingPath(path: string, next: string | null): string {
  if (!next || (!path.startsWith("/onboarding/") && path !== "/register")) return path;
  return `${path}?${new URLSearchParams({ next: onboardingDestination(next) })}`;
}
