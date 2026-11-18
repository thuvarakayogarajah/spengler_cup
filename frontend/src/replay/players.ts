import type { PlayerPosition, ReplayPlayer, TeamSide } from "./api";

export function playerPresentation(side: TeamSide, player?: ReplayPlayer) {
  const number = player?.jersey_number;
  const jerseyNumber = typeof number === "number" && Number.isInteger(number) && number >= 0 && number <= 99 ? number : null;
  const name = player?.full_name?.trim() || `${side} player`;
  return { name, jerseyNumber, label: `${name}${jerseyNumber != null ? `, number ${jerseyNumber}` : ""}` };
}

export function selectedReplayPlayer(
  positions: readonly PlayerPosition[], players: ReadonlyMap<string, ReplayPlayer>, selectedId: string | null,
) {
  const position = positions.find((item) => item.id === selectedId);
  if (!position) return null;
  const player = players.get(position.id);
  return { position, player, presentation: playerPresentation(position.team, player) };
}

export type ReplayPlayerSelection = NonNullable<ReturnType<typeof selectedReplayPlayer>>;
