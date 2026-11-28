/** Orders an unordered list of edges into one closed loop of point indices. */
export function orderOvalLoop(edges: readonly { start: number; end: number }[]): number[] {
  const adjacent = new Map<number, number[]>();
  const link = (from: number, to: number) => {
    const list = adjacent.get(from);
    if (list) list.push(to);
    else adjacent.set(from, [to]);
  };
  for (const { start, end } of edges) {
    link(start, end);
    link(end, start);
  }

  const loop: number[] = [];
  const visited = new Set<number>();
  let current = edges[0]?.start;
  while (current !== undefined) {
    loop.push(current);
    visited.add(current);
    current = adjacent.get(current)?.find((next) => !visited.has(next));
  }
  return loop;
}
