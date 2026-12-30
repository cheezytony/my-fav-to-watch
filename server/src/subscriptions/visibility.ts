/**
 * The SQL condition that an update row `e` may be shown to the person whose id is `viewer` (a
 * parameter or a column). It is checked whenever updates are read or pushed, never stored, so:
 * - a playlist or group must still exist and be public, or the viewer a member of it;
 * - a library update needs a public profile and a title still public in that library;
 * - an added title must still be in the playlist, and a removed one still out of it (so an undo
 *   takes the story away);
 * - a playlist started in a group shows as the group shows it: public ones to all, every one to members;
 * - nobody sees their own changes.
 */
export const visibleTo = (viewer: string): string => `
  e.actor_id <> ${viewer}
  AND (
    (e.target_type = 'playlist' AND EXISTS (
      SELECT 1 FROM "playlists" p
      WHERE p.id = e.target_id AND p.deleted_at IS NULL
        AND (p.visibility = 'public'
          OR EXISTS (SELECT 1 FROM "playlist_members" pm WHERE pm.playlist_id = p.id AND pm.user_id = ${viewer}))))
    OR (e.target_type = 'group' AND EXISTS (
      SELECT 1 FROM "groups" g
      WHERE g.id = e.target_id AND g.deleted_at IS NULL
        AND (g.visibility = 'public'
          OR EXISTS (SELECT 1 FROM "group_members" gm WHERE gm.group_id = g.id AND gm.user_id = ${viewer}))))
    OR (e.target_type = 'library'
      AND EXISTS (SELECT 1 FROM "users" u WHERE u.id = e.target_id AND u.deleted_at IS NULL AND u.is_profile_public)
      AND EXISTS (
        SELECT 1 FROM "library_entries" le
        WHERE le.user_id = e.target_id AND le.item_id = e.item_id AND le.deleted_at IS NULL AND le.is_public))
  )
  AND (e.kind <> 'titles-added' OR EXISTS (
    SELECT 1 FROM "playlist_items" pi WHERE pi.playlist_id = e.target_id AND pi.item_id = e.item_id))
  AND (e.kind <> 'titles-removed' OR NOT EXISTS (
    SELECT 1 FROM "playlist_items" pi WHERE pi.playlist_id = e.target_id AND pi.item_id = e.item_id))
  AND (e.kind <> 'playlist-added' OR EXISTS (
    SELECT 1 FROM "playlists" sp
    WHERE sp.id = e.subject_id AND sp.deleted_at IS NULL AND sp.group_id = e.target_id
      AND (sp.visibility = 'public'
        OR EXISTS (SELECT 1 FROM "group_members" sgm WHERE sgm.group_id = sp.group_id AND sgm.user_id = ${viewer})
        OR EXISTS (SELECT 1 FROM "playlist_members" spm WHERE spm.playlist_id = sp.id AND spm.user_id = ${viewer}))))
`;

/** The SQL condition that subscription `s` covers update `e`: the same playlist, group or library, or the group a playlist was in. */
export const SUBSCRIPTION_COVERS = `
  ((s.target_type = e.target_type AND s.target_id = e.target_id)
    OR (s.target_type = 'group' AND e.group_id IS NOT NULL AND s.target_id = e.group_id))
`;
