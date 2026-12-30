/** ids에 있는 것끼리만 그 순서대로 자리를 바꿔요. 없는 것은 제자리에 있어요. */
export function sortByIds<T extends { id: string }>(items: T[], ids: string[]): T[] {
  const byId = new Map(items.map((x) => [x.id, x]));
  const queue = ids.flatMap((id) => byId.get(id) ?? []);
  const moving = new Set(ids);
  return items.map((x) => (moving.has(x.id) ? queue.shift()! : x));
}
