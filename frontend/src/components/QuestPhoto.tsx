import { useState, type ImgHTMLAttributes } from "react";
import type { TeamId } from "../lib/fanProfile";
import { questPhotoSources, type QuestPhotoKind } from "../lib/questPhotos";
export type { QuestPhotoKind } from "../lib/questPhotos";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "onError"> & { team: TeamId | null; kind: QuestPhotoKind };
/** Shared image selection for homepage, challenges, levels and team views. */
export default function QuestPhoto({ team, kind, ...props }: Props) {
  const sources = questPhotoSources(team, kind);
  const [failedSources, setFailedSources] = useState<Set<string>>(() => new Set());
  const source = sources.find((candidate) => !failedSources.has(candidate)) ?? sources[sources.length - 1];
  return <img {...props} src={source} onError={failedSources.has(source) ? undefined : () => setFailedSources((previous) => new Set([...previous, source]))} />;
}
