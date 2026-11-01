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
      title: "Why are there two clocks?",
      paragraphs: [
        "The Game Clock shows how much hockey has been played in the current period. It stops during interruptions.",
        "Recording Time shows how much real time has passed, including stoppages.",
        "That's why a 20-minute hockey period can take much longer in real life.",
      ],
      note: "Recording Time starts at the first recorded event in your selected section. Full Game also includes breaks between periods.",
    },
    variants: {
      expert: {
        title: "Game Clock vs. Recording Time",
        paragraphs: [
          "The Game Clock is based on MatchClock, which records elapsed playing time within each period.",
          "Recording Time is calculated from the original Unix timestamps and includes stoppages within the selected period.",
          "Because the tracking data consists of event-based position snapshots, the Game Clock must be reconstructed from the recorded event data rather than assumed to advance continuously during every animation frame.",
        ],
        note: "Recording Time starts at the first recorded event in your selected section. Full Game also includes breaks between periods.",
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
} as const satisfies Record<string, InfoQuestTopic>;

export type InfoQuestId = keyof typeof INFO_QUESTS;
export function resolveInfoQuestContent(topic: InfoQuestTopic, level?: KnowledgeLevel): InfoQuestContent {
  return (level ? topic.variants?.[level] : undefined) ?? topic.default;
}

export function infoQuestContent(topic: InfoQuestId, level?: KnowledgeLevel): InfoQuestContent {
  return resolveInfoQuestContent(INFO_QUESTS[topic], level);
}
