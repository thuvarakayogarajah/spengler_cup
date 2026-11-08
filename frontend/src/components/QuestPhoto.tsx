import { useState, type ImgHTMLAttributes } from "react";
import type { TeamId } from "../lib/fanProfile";

export type QuestPhotoKind = "challenges" | "match-center" | "your-team" | "leaderboard";
const PHOTOS: Record<QuestPhotoKind, { filename: string; fallback: string }> = {
  challenges: { filename: "challenges.jpg", fallback: "/images/landing/cards/quiz.jpg" },
  "match-center": { filename: "match-center.jpg", fallback: "/images/landing/cards/stats.jpg" },
  "your-team": { filename: "your_team.jpg", fallback: "/images/landing/cards/team.jpg" },
  leaderboard: { filename: "leaderboard.jpg", fallback: "/images/landing/cards/points.jpg" },
};

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "onError"> & { team: TeamId | null; kind: QuestPhotoKind };
/** Reuse the four uploaded team photos throughout the Quest; guests keep the landing photos. */
export default function QuestPhoto({ team, kind, ...props }: Props) {
  const photo = PHOTOS[kind];
  const source = team ? `/images/quest/${team}/${photo.filename}` : photo.fallback;
  const [failedSource, setFailedSource] = useState<string | null>(null);
  return <img {...props} src={failedSource === source ? photo.fallback : source} onError={() => setFailedSource(source)} />;
}
