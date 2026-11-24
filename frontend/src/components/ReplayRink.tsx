import { memo, useMemo, type ReactNode } from "react";
import type { PlayerPosition, ReplayPlayer } from "../replay/api";
import type { RinkPoint, ShotTrace } from "../replay/playback";
import { discLook } from "../lib/rinkProjection";
import Rink3D, { type RinkCallout, type RinkCameraMode } from "./Rink3D";

type Props = {
  positions: PlayerPosition[];
  players: Map<string, ReplayPlayer>;
  selectedId: string | null;
  onSelect: (id: string) => void;
  homeName?: string;
  awayName?: string;
  camera?: RinkCameraMode;
  puck?: RinkPoint | null;
  shot?: ShotTrace | null;
  trail?: RinkPoint[];
  callout?: RinkCallout | null;
  children?: ReactNode;
};

/** The replay rink: recorded positions on the 3D rink, team colours resolved from the match. */
function ReplayRink({ homeName = "", awayName = "", camera = "top", ...rest }: Props) {
  const looks = useMemo(() => ({ Home: discLook(homeName, "Home"), Away: discLook(awayName, "Away") }), [homeName, awayName]);
  return <Rink3D {...rest} looks={looks} mode={camera} />;
}

export default memo(ReplayRink);
