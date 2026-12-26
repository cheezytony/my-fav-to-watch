import type { ConfirmRequest } from '@/context/sheet-context';
import type { ApiResult } from '@/hooks/use-api-request';
import type { Playlist } from '@/types';

/** The question asked before a title leaves a shared playlist: everyone in it loses the title. */
export const removePlaylistItemConfirm = (title: string, playlistTitle: string, memberCount: number): ConfirmRequest => ({
  title: `Remove ${title}?`,
  message:
    memberCount > 1
      ? `It leaves “${playlistTitle}” for everyone in it. The titles below it move up one place.`
      : `It leaves “${playlistTitle}”. The titles below it move up one place.`,
  confirmLabel: 'Remove it',
  cancelLabel: 'Keep it',
  tone: 'danger',
});

/** A cached playlist without these titles, the rest keeping their order so the ranks close up. */
export const withoutPlaylistItems = (result: ApiResult<Playlist>, itemIds: readonly string[]): ApiResult<Playlist> => {
  const gone = new Set(itemIds);

  return result.data.items.some((item) => gone.has(item.id))
    ? { ...result, data: { ...result.data, items: result.data.items.filter((item) => !gone.has(item.id)) } }
    : result;
};

/** A cached playlist without one title, the rest keeping their order so the ranks close up. */
export const withoutPlaylistItem = (result: ApiResult<Playlist>, itemId: string): ApiResult<Playlist> => withoutPlaylistItems(result, [itemId]);
