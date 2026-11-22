import assert from "node:assert/strict";
import { test } from "node:test";
import { CUP_MASCOT, fanMascot, fanThemeStyle, getFanTheme, NEUTRAL_THEME, readFanProfile, TEAM_IDS } from "../src/lib/fanProfile.ts";

function storage(values = {}) {
  return { getItem: (key) => values[key.replace("hitsch-fan-quest.", "")] ?? null };
}

test("a new visitor has no automatically assigned team", () => {
  assert.deepEqual(readFanProfile(storage()), {
    team: null, nickname: "Guest fan", level: "beginner", hasProfile: false,
  });
});

for (const values of [
  { team: "hcd" },
  { nickname: "ExampleFan", team: "hcd" },
  { nickname: "ExampleFan", level: "beginner" },
  { nickname: "  ", team: "hcd", level: "beginner" },
  { nickname: "ExampleFan", team: "unknown", level: "beginner" },
  { nickname: "ExampleFan", team: "usc", level: "unknown" },
  { team: "hcd", registered: "true" },
]) {
  test(`incomplete or invalid profile stays neutral: ${JSON.stringify(values)}`, () => {
    const profile = readFanProfile(storage(values));
    assert.equal(profile.team, null);
    assert.equal(profile.hasProfile, false);
  });
}

for (const team of TEAM_IDS) {
  test(`nickname, ${team} and level enable personalization without registration`, () => {
    assert.deepEqual(readFanProfile(storage({ nickname: " ExampleFan ", team, level: "expert" })), {
      team, nickname: "ExampleFan", level: "expert", hasProfile: true,
    });
  });
}

test("blocked browser storage falls back to a neutral visitor", () => {
  const profile = readFanProfile({ getItem: () => { throw new Error("Storage blocked"); } });
  assert.equal(profile.team, null);
  assert.equal(profile.hasProfile, false);
});

test("a guest can keep Expert selected without activating a team theme", () => {
  const values = { level: "expert" };
  const source = storage(values);
  const profile = readFanProfile(source);
  assert.equal(profile.level, "expert");
  assert.equal(profile.hasProfile, false);
  assert.equal(profile.team, null);
  assert.equal(getFanTheme(profile.team), NEUTRAL_THEME);
  assert.equal(readFanProfile(source).level, "expert");
  values.level = "beginner";
  assert.equal(readFanProfile(source).level, "beginner");
});

test("a guest with an invalid saved level still defaults to Beginner", () => {
  assert.equal(readFanProfile(storage({ level: "unknown" })).level, "beginner");
});

test("an incomplete saved profile resolves to neutral styling and the Cup mascot", () => {
  const profile = readFanProfile(storage({ team: "hcd" }));
  const theme = getFanTheme(profile.team);
  assert.equal(theme, NEUTRAL_THEME);
  assert.equal(fanThemeStyle(theme)["--page"], "#111214");
  assert.equal(fanThemeStyle(theme)["--accent"], "#facb0e");
  assert.equal(fanMascot(profile.team), CUP_MASCOT);
});

test("profile personalization resolves consistently for every chosen team", () => {
  for (const team of TEAM_IDS) {
    const profile = readFanProfile(storage({ nickname: "ExampleFan", team, level: "beginner" }));
    const theme = getFanTheme(profile.team);
    assert.notEqual(theme, NEUTRAL_THEME);
    // Redesign: one page palette for every fan; the team shows in logos, names and the mascot.
    assert.equal(fanThemeStyle(theme)["--page"], "#111214");
    assert.equal(fanThemeStyle(theme)["--accent"], "#facb0e");
    assert.equal(fanMascot(profile.team), `/images/mascots/${team}_mascot1.png`);
  }
});

function contrast(a, b) {
  const luminance = (hex) => {
    const channels = hex.match(/[a-f\d]{2}/gi).map((value) => parseInt(value, 16) / 255)
      .map((value) => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
    return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
  };
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + .05) / (values[1] + .05);
}

test("team data keeps its colours; the page style uses the one volt accent for every team", () => {
  assert.equal(getFanTheme("usc").accent, "#85BDFF");
  assert.equal(getFanTheme("usc").accentDark, "#BF334C");
  assert.equal(getFanTheme("ilv").accent, "#FFE03C");
  assert.equal(getFanTheme("ilv").accentDark, "#197444");
  for (const team of ["usc", "ilv"]) {
    const style = fanThemeStyle(getFanTheme(team));
    assert.equal(style["--accent"], "#facb0e");
    assert.equal(style["--color-volt"], style["--accent"]);
  }
});

test("every team's bright accent is readable on anthracite and dark text; dark badges support white text", () => {
  for (const team of TEAM_IDS) {
    const theme = getFanTheme(team);
    assert.ok(contrast(theme.accent, "#111214") >= 4.5, `${team}: bright accent`);
    assert.ok(contrast(theme.accentSoft, "#111214") >= 4.5, `${team}: secondary text`);
    assert.ok(contrast(theme.accentDark, "#ffffff") >= 4.5, `${team}: dark badge`);
  }
});
