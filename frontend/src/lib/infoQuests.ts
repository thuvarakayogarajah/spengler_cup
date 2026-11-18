import type { KnowledgeLevel } from "./fanProfile";

export type InfoQuestContent = { title: string; paragraphs: readonly string[]; note?: string };
export type InfoQuestTopic = {
  default: InfoQuestContent;
  // An absent level-specific text always falls back to the shared explanation.
  variants?: Partial<Record<KnowledgeLevel, InfoQuestContent>>;
};

// Shared hockey explanations. New topics can be added without copying text into pages.
export const INFO_QUESTS = {
  clocks: {
    default: {
      title: "How does the Game Clock work?",
      paragraphs: [
        "The Game Clock shows how much hockey has been played in the current period. It stops during interruptions.",
        "Each period has its own Game Clock, shown alongside the period number in the scoreboard.",
        "The replay includes recorded stoppages, so the Game Clock does not advance throughout playback.",
      ],
      note: "Full Game includes recorded breaks between periods. Selecting a period limits playback to that period.",
    },
    variants: {
      expert: {
        title: "Game Clock and recorded events",
        paragraphs: [
          "The Game Clock is based on MatchClock, which records elapsed playing time within each period.",
          "Playback follows the original event timestamps and includes recorded stoppages within the selected period.",
          "Because the tracking data consists of event-based position snapshots, the Game Clock must be reconstructed from the recorded event data rather than assumed to advance continuously during every animation frame.",
        ],
        note: "Full Game includes recorded breaks between periods. Selecting a period limits playback to that period.",
      },
    },
  },
  replayHighlights: {
    default: {
      title: "Important replay moments",
      paragraphs: [
        "Small markers above the replay bar show the recorded highlights. Select one to jump to that moment and pause the replay.",
        "Yellow marks a goal and red marks a penalty. The colours describe the event type, not the team.",
      ],
    },
    variants: {
      expert: {
        title: "Replay highlight markers",
        paragraphs: [
          "Each marker uses the original event timestamp and event index, so selecting it opens the exact recorded snapshot.",
          "Yellow marks goals and red marks penalties. The marker colour is semantic and stays independent of the active team theme.",
        ],
      },
    },
  },
  replaySnapshot: {
    default: {
      title: "Event Snapshot",
      paragraphs: [
        "This section explains the currently selected highlight. Select a marker above or a timeline row to update it.",
        "The rink shows recorded player positions at that moment, rather than invented movement between events.",
      ],
    },
    variants: {
      expert: {
        title: "Event Snapshot details",
        paragraphs: [
          "The snapshot combines the selected replay event with its recorded player-position frame. Extra details appear only when the underlying event contains them.",
          "No player roles, puck paths or statistics are inferred when the dataset does not provide them.",
        ],
      },
    },
  },
  rinkMarkers: {
    default: {
      title: "Who's on the ice?",
      paragraphs: [
        "Each circle shows a player whose position was recorded at this moment. The list shows those same players, not the entire team roster.",
        "Select a circle or a name to highlight that player in both views. A number is shown only when a jersey number is available.",
      ],
    },
  },
  challengeDemo: {
    default: {
      title: "About this demo",
      paragraphs: [
        "This demo previews planned Fan Quest features for 2026. Challenge unlocks are simulated and use concepts from 2025 matches.",
        "Fan scores and rankings are generated sample data—not official 2026 standings and not derived from the 2025 match dataset. Live rankings would require a backend.",
      ],
    },
  },
} as const satisfies Record<string, InfoQuestTopic>;

export type InfoQuestId = keyof typeof INFO_QUESTS;
export function resolveInfoQuestContent(topic: InfoQuestTopic, level?: KnowledgeLevel): InfoQuestContent {
  return (level ? topic.variants?.[level] : undefined) ?? topic.default;
}

export function infoQuestContent(topic: InfoQuestId, level?: KnowledgeLevel): InfoQuestContent {
  return resolveInfoQuestContent(INFO_QUESTS[topic], level);
}
