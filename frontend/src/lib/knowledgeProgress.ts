/** Optional real learning totals, separate from the freely selectable knowledge mode. */
export type KnowledgeProgress = { completed: number; total: number };

export function knowledgeProgressPercent(progress?: KnowledgeProgress): number | null {
  if (!progress || !Number.isFinite(progress.completed) || !Number.isFinite(progress.total)
    || progress.total <= 0 || progress.completed < 0 || progress.completed > progress.total) return null;
  return progress.completed / progress.total * 100;
}
