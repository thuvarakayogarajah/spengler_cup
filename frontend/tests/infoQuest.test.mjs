import assert from "node:assert/strict";
import { test } from "node:test";
import { infoQuestContent, INFO_QUESTS, resolveInfoQuestContent } from "../src/lib/infoQuests.ts";
import { readFanProfile } from "../src/lib/fanProfile.ts";
import { playerPresentation, selectedReplayPlayer } from "../src/replay/players.ts";
import { replayTeamColors } from "../src/replay/teamColors.ts";

const storage = (level) => ({ getItem: (key) => ({
  "hitsch-fan-quest.nickname": "Synthetic Fan",
  "hitsch-fan-quest.team": "hcd",
  "hitsch-fan-quest.level": level,
})[key] ?? null });

for (const level of ["beginner", "expert"]) test(`InfoQuest reuses the saved ${level} profile without a separate mode`, () => {
  const profile = readFanProfile(storage(level));
  const clocks = infoQuestContent("clocks", profile.level);
  assert.equal(profile.level, level);
  assert.equal(clocks.title, level === "expert" ? "Game Clock and recorded events" : "How does the Game Clock work?");
  assert.equal(clocks.paragraphs.length, 3);
  assert.match(clocks.note, /Full Game.*breaks between periods/);
  assert.match(clocks.paragraphs.join(" "), level === "expert" ? /event timestamps/ : /stops during interruptions/);
});

test("guests and blocked storage receive the same standard explanation", () => {
  for (const source of [{ getItem: () => null }, { getItem: () => { throw new Error("Blocked"); } }]) {
    const profile = readFanProfile(source);
    assert.equal(profile.hasProfile, false);
    assert.equal(infoQuestContent("clocks", profile.level).title, "How does the Game Clock work?");
  }
});

test("every topic has a standard explanation even without a supplied level", () => {
  for (const topic of Object.keys(INFO_QUESTS)) {
    const content = infoQuestContent(topic);
    assert.ok(content.title);
    assert.ok(content.paragraphs.length);
    assert.ok(content.paragraphs.every((text) => text.trim().length > 0));
    assert.equal(content, INFO_QUESTS[topic].default);
  }
});

test("InfoQuest can read updated global level while uncustomized topics keep their default", () => {
  let source = storage("beginner");
  const standard = infoQuestContent("clocks", readFanProfile(source).level);
  assert.equal(readFanProfile(source).level, "beginner");
  source = storage("expert");
  assert.equal(readFanProfile(source).level, "expert");
  assert.notEqual(infoQuestContent("clocks", readFanProfile(source).level), standard);
  assert.equal(infoQuestContent("rinkMarkers", "expert"), INFO_QUESTS.rinkMarkers.default);
});

test("optional beginner and expert texts resolve independently with a standard fallback", () => {
  const topic = {
    default: { title: "Synthetic default", paragraphs: ["Shared text"] },
    variants: {
      beginner: { title: "Synthetic beginner", paragraphs: ["Basic text"] },
      expert: { title: "Synthetic expert", paragraphs: ["Detailed text"] },
    },
  };
  assert.equal(resolveInfoQuestContent(topic), topic.default);
  assert.equal(resolveInfoQuestContent(topic, "beginner"), topic.variants.beginner);
  assert.equal(resolveInfoQuestContent(topic, "expert"), topic.variants.expert);
});

test("topics need no level variants and do not force a mode system", () => {
  const topic = { default: { title: "Synthetic shared topic", paragraphs: ["Same explanation"] } };
  for (const level of [undefined, "beginner", "expert"]) {
    assert.equal(resolveInfoQuestContent(topic, level), topic.default);
  }
});

test("markers and list can use the same recorded name and genuine jersey number", () => {
  const player = { player_id: "90219", full_name: "Synthetic Skater", team: "Home", jersey_number: 7 };
  assert.deepEqual(playerPresentation("Home", player), { name: "Synthetic Skater", jerseyNumber: 7, label: "Synthetic Skater, number 7" });
  assert.equal(playerPresentation("Home", { ...player, jersey_number: 0 }).jerseyNumber, 0);
});

test("player identifiers are never used as jersey numbers", () => {
  assert.equal(playerPresentation("Away", { player_id: "19", full_name: null, team: "Away", jersey_number: null }).jerseyNumber, null);
  assert.equal(playerPresentation("Home").label, "Home player");
  for (const number of [90219, -1, 100, 7.5, NaN, "19"]) {
    assert.equal(playerPresentation("Away", { jersey_number: number }).jerseyNumber, null);
  }
});

test("team colours follow metadata names independently of their Home/Away position", () => {
  for (const side of ["Home", "Away"]) {
    assert.deepEqual(replayTeamColors("HC Davos", side), { fill: "#1465b8", trim: "#facb0e" });
    assert.deepEqual(replayTeamColors("U.S. Collegiate Selects", side), { fill: "#b63851", trim: "#fff" });
  }
});

test("player details follow the shared selected id and current snapshot position", () => {
  const player = { player_id: "synthetic-id", full_name: "Example Skater", team: "Home", jersey_number: 7 };
  const roster = new Map([[player.player_id, player]]);
  const positions = [{ id: player.player_id, team: "Home", x: 1, y: 2 }];
  const selected = selectedReplayPlayer(positions, roster, player.player_id);
  assert.equal(selected.position, positions[0]);
  assert.equal(selected.player, player);
  assert.equal(selected.presentation.jerseyNumber, 7);
  const moved = [{ ...positions[0], x: 10 }];
  assert.equal(selectedReplayPlayer(moved, roster, player.player_id).position.x, 10);
  assert.equal(selectedReplayPlayer([], roster, player.player_id), null);
  assert.equal(selectedReplayPlayer(positions, roster, null), null);
});

test("player extension receives no invented metadata for an unknown roster entry", () => {
  const selected = selectedReplayPlayer([{ id: "19", team: "Away", x: 0, y: 0 }], new Map(), "19");
  assert.equal(selected.player, undefined);
  assert.equal(selected.presentation.name, "Away player");
  assert.equal(selected.presentation.jerseyNumber, null);
});
