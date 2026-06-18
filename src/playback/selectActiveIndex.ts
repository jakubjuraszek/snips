export function selectActiveIndex(
  offsetX: number,
  snapInterval: number,
  itemCount: number,
): number {
  if (itemCount <= 0 || snapInterval <= 0) return 0;
  const raw = Math.round(offsetX / snapInterval);
  return Math.min(Math.max(raw, 0), itemCount - 1);
}
