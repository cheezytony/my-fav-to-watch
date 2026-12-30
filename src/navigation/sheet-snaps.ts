/**
 * How far each fixed-height sheet opens, as a share of the screen. The root stack opens the sheet at these points,
 * and the sheet sizes itself to the tallest one so its list scrolls inside the part of the screen it covers.
 */
export const SHEET_SNAPS = {
  addEntry: [0.88],
  addToPlaylist: [0.8],
  pickPlaylists: [0.75],
  title: [0.75],
  entry: [0.88],
  scan: [0.9],
  notifications: [0.6, 0.92],
  askReviews: [0.75],
  scheduleWatch: [0.9],
  watchTimes: [0.9],
} satisfies Record<string, number[]>;

/** Gap kept above a sheet that sizes itself to its content, so it never runs past the top of the screen. */
export const SHEET_TOP_GAP = 24;

/** How tall a sheet can be: the tallest snap point for a fixed sheet, else the screen less the top inset and gap. */
export const sheetHeightLimit = (screenHeight: number, topInset: number, snapPoints?: readonly number[]): number => {
  if (snapPoints && snapPoints.length > 0) {
    return screenHeight * Math.min(1, Math.max(...snapPoints));
  }

  return Math.max(0, screenHeight - topInset - SHEET_TOP_GAP);
};
