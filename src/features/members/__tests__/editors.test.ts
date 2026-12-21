import { canEditAs, editorIdsOf, withEditor } from '@/features/members/editors';

const target = (editorIds?: string[], canEdit?: boolean) => ({
  owner: { id: 'owner' },
  members: [{ id: 'owner' }, { id: 'ada' }, { id: 'ben' }],
  editorIds,
  canEdit,
});

describe('playlist and group editors', () => {
  it('uses the list the server sent', () => {
    expect(editorIdsOf(target(['owner', 'ada']))).toEqual(['owner', 'ada']);
  });

  it('treats every member as an editor on a copy saved before editors existed', () => {
    expect(editorIdsOf(target())).toEqual(['owner', 'ada', 'ben']);
    expect(canEditAs(target(), 'ben')).toBe(true);
  });

  it('goes by the viewer flag the server sent', () => {
    expect(canEditAs(target(['owner', 'ada'], false), 'ada')).toBe(false);
    expect(canEditAs(target(['owner'], true), 'ben')).toBe(true);
    expect(canEditAs(target(['owner', 'ada']), 'ben')).toBe(false);
  });

  it('adds and takes away an editor and keeps the owner first', () => {
    expect(withEditor(target(['owner']), 'ben', true).editorIds).toEqual(['owner', 'ben']);
    expect(withEditor(target(['owner', 'ben', 'ada']), 'ben', false).editorIds).toEqual(['owner', 'ada']);
    expect(withEditor(target(['owner', 'ben']), 'ben', true).editorIds).toEqual(['owner', 'ben']);
    expect(withEditor(target(['owner']), 'owner', false).editorIds).toEqual(['owner']);
  });
});
