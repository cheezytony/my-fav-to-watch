import { fireEvent, render, screen } from '@testing-library/react-native';
import type { PublicUser } from '@/types';
import { MemberList } from '../member-list';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

const person = (id: string, name: string): PublicUser => ({ id, name, handle: id, bio: '', avatarPalette: ['#000000', '#FFFFFF'], favoriteGenres: [] });

const MEMBERS = [person('owner', 'Ola'), person('ada', 'Ada'), person('ben', 'Ben')];

describe('MemberList', () => {
  it('marks who made it, who can edit and who can only view', async () => {
    await render(<MemberList members={MEMBERS} ownerId="owner" editorIds={['owner', 'ada']} />);

    expect(screen.getByText('@owner · made this')).toBeTruthy();
    expect(screen.getByText('@ada · can edit')).toBeTruthy();
    expect(screen.getByText('@ben · can view')).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('gives the owner a small Can edit switch for each other member', async () => {
    const onEditorChange = jest.fn();

    await render(<MemberList members={MEMBERS} ownerId="owner" editorIds={['owner', 'ada']} onEditorChange={onEditorChange} />);

    expect(screen.queryByLabelText('Let Ola edit')).toBeNull();
    expect(screen.getByRole('switch', { name: 'Let Ada edit' }).props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));

    await fireEvent.press(screen.getByRole('switch', { name: 'Let Ben edit' }));

    expect(onEditorChange).toHaveBeenCalledWith(MEMBERS[2], true);
  });
});
