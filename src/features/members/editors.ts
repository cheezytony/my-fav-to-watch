import type { PublicUser } from '@/types';

/** A playlist or group: both have an owner, members and, from the API, who can edit. */
export type Editable = {
  owner: Pick<PublicUser, 'id'>;
  members: Pick<PublicUser, 'id'>[];
  editorIds?: string[];
  canEdit?: boolean;
};

/**
 * Who can edit it. A copy saved on the device before editors existed has no list, and back then every
 * member could, so that is what it shows until the fresh copy arrives.
 */
export const editorIdsOf = (target: Editable): string[] => target.editorIds ?? [target.owner.id, ...target.members.map((member) => member.id).filter((id) => id !== target.owner.id)];

/** Whether this person can rename it and change what's in it. */
export const canEditAs = (target: Editable, userId: string): boolean => target.canEdit ?? editorIdsOf(target).includes(userId);

/** The editor list after the owner lets a member edit, or takes it away. The owner always stays first. */
export const withEditor = <T extends Editable>(target: T, memberId: string, canEdit: boolean): T => {
  const others = editorIdsOf(target).filter((id) => id !== memberId && id !== target.owner.id);

  return { ...target, editorIds: [target.owner.id, ...(canEdit ? [...others, memberId] : others)] };
};
