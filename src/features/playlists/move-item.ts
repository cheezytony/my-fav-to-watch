/** The ids with the one at `from` moved to `to`. Out-of-range moves give the ids back unchanged. */
export const moveItem = (ids: readonly string[], from: number, to: number): string[] => {
  if (from === to || from < 0 || to < 0 || from >= ids.length || to >= ids.length) {
    return [...ids];
  }

  const next = [...ids];
  const [moved] = next.splice(from, 1);

  next.splice(to, 0, moved as string);

  return next;
};

/** The rank shown beside a title: #1 for the first. */
export const rankLabel = (index: number): string => `#${index + 1}`;
