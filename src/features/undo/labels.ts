/** One title by name, or how many there are. */
export const titlesBody = (titles: readonly (string | undefined)[]): string | undefined => {
  if (titles.length === 0) {
    return undefined;
  }

  return titles.length === 1 ? titles[0] : `${titles.length} titles`;
};

/** "that" for one thing, "those" for several, to finish a sentence like "Couldn’t remove …". */
export const thatOrThose = (count: number): string => (count === 1 ? 'that' : 'those');
