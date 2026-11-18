import assert from "node:assert/strict";
import { test } from "node:test";
import { onboardingDestination, onboardingPath } from "../src/lib/onboardingNavigation.ts";

test("all signup steps keep the original page and query parameters", () => {
  const next = "/challenges?tab=leaderboard";
  for (const path of ["/onboarding/nickname", "/onboarding/team", "/onboarding/level", "/register", "/onboarding/confirm"]) {
    const url = new URL(onboardingPath(path, next), "https://local.test");
    assert.equal(url.pathname, path);
    assert.equal(url.searchParams.get("next"), next);
  }
});

test("the standard onboarding paths remain unchanged without a return page", () => {
  assert.equal(onboardingPath("/register", null), "/register");
  assert.equal(onboardingPath("/onboarding/team", ""), "/onboarding/team");
  assert.equal(onboardingDestination(null), "/home");
});

test("external or malformed destinations fall back to Home", () => {
  for (const value of ["https://example.com", "//example.com", "/\\example.com", "/home\n", "relative"]) {
    assert.equal(onboardingDestination(value), "/home");
  }
});
