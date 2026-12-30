import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { Copy, RefreshCw, Share2 } from 'lucide-react-native';
import type { ReactElement } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SheetContainer } from '@/components/layout/sheet-container';
import { BlockSkeleton } from '@/components/skeletons';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/state-views';
import { useCurrentUser } from '@/context/auth-context';
import { useSheets } from '@/context/sheet-context';
import { friendInviteText, joinLink, profileLink } from '@/features/invites/invite-links';
import { useFriendInvite, useResetFriendInvite } from '@/hooks/api/use-invites';
import { useGroup } from '@/hooks/api/use-groups';
import { usePlaylist, useResetPlaylistCode } from '@/hooks/api/use-playlists';
import { COLORS, PALETTE, SIZES, SPACING } from '@/theme';
import type { ApiError } from '@/types';
import { withSignedInUser } from '@/navigation/with-signed-in-user';

type InviteType = 'playlist' | 'group' | 'profile' | 'friend';

type InviteContent = {
  title: string;
  subtitle: string;
  qrValue: string;
  code: string | null;
  shareText: string;
};

const InviteSheet = (): ReactElement => {
  const params = useLocalSearchParams<{ type?: string; id?: string }>();
  const type: InviteType =
    params.type === 'group' || params.type === 'profile' || params.type === 'friend' ? params.type : 'playlist';
  const id = params.id ?? '';
  const user = useCurrentUser();
  const { notify, confirm } = useSheets();
  const playlist = usePlaylist(type === 'playlist' ? id : '');
  const group = useGroup(type === 'group' ? id : '');
  const friendInvite = useFriendInvite(type === 'friend');
  const resetCode = useResetPlaylistCode();
  const resetFriendCode = useResetFriendInvite();
  const query = type === 'playlist' ? playlist : type === 'group' ? group : type === 'friend' ? friendInvite : null;

  if (query?.isLoading) {
    return (
      <SheetContainer title={type === 'friend' ? 'Invite a friend' : 'Invite friends'}>
        <SkeletonGroup label="Getting the invite code" style={styles.loading}>
          <Skeleton width={200} height={200} radius={SIZES.radius.lg} style={styles.centered} />
          <BlockSkeleton lines={2} />
        </SkeletonGroup>
      </SheetContainer>
    );
  }

  if (query?.isError) {
    return (
      <SheetContainer title={type === 'friend' ? 'Invite a friend' : 'Invite friends'}>
        <ErrorState message={query.error.message} onRetry={() => void query.refetch()} />
      </SheetContainer>
    );
  }

  const content = ((): InviteContent => {
    if (type === 'playlist' && playlist.data) {
      const code = playlist.data.data.inviteCode;

      return {
        title: `Invite to “${playlist.data.data.title}”`,
        subtitle: 'Friends scan this or type the code in My Fav to Watch to join and add titles.',
        qrValue: joinLink(code),
        code,
        shareText: `Join my playlist “${playlist.data.data.title}” on My Fav to Watch: ${joinLink(code)} (or type the code ${code} in the app)`,
      };
    }

    if (type === 'group' && group.data) {
      const code = group.data.data.inviteCode;

      return {
        title: `Invite to “${group.data.data.name}”`,
        subtitle: 'Friends scan this or type the code to join the group and its playlists.',
        qrValue: joinLink(code),
        code,
        shareText: `Join my group “${group.data.data.name}” on My Fav to Watch: ${joinLink(code)} (or type the code ${code} in the app)`,
      };
    }

    if (type === 'friend' && friendInvite.data) {
      const code = friendInvite.data.data.code;

      return {
        title: 'Invite a friend',
        subtitle: 'Anyone who opens this link, even without a profile yet, becomes your friend. Friends see each other’s reviews and can ask for them.',
        qrValue: joinLink(code),
        code,
        shareText: friendInviteText(code),
      };
    }

    return {
      title: 'Share your profile',
      subtitle: user.isProfilePublic ? 'Anyone who scans this sees your public library.' : 'Your profile is private, so people who scan this only see your name.',
      qrValue: profileLink(user.handle),
      code: null,
      shareText: `See what I’ve been watching and listening to on My Fav to Watch: ${profileLink(user.handle)}`,
    };
  })();

  const isPlaylistOwner = type === 'playlist' && playlist.data?.data.owner.id === user.id;

  const onCopy = async (): Promise<void> => {
    try {
      await Clipboard.setStringAsync(content.code ?? `@${user.handle}`);
      notify({ title: 'Copied', body: content.code ? `${content.code} is on your clipboard.` : 'Your handle is on your clipboard.', tone: 'success' });
    } catch {
      notify({ title: 'Couldn’t copy', body: 'Your browser blocked the clipboard. Read the code out instead.', tone: 'error' });
    }
  };

  const onCopyMessage = async (): Promise<void> => {
    try {
      await Clipboard.setStringAsync(content.shareText);
      notify({ title: 'Copied', body: 'The invite and its link are on your clipboard. Paste them anywhere.', tone: 'success' });
    } catch {
      await onCopy();
    }
  };

  const onShare = async (): Promise<void> => {
    try {
      // Browsers without a share menu throw here; the message and link are copied instead.
      await Share.share({ message: content.shareText, url: content.qrValue });
    } catch {
      await onCopyMessage();
    }
  };

  const onReset = async (): Promise<void> => {
    const yes = await confirm({
      title: 'Make a new code?',
      message:
        type === 'friend'
          ? 'The old link, code and QR stop working. Friends you already have stay friends.'
          : 'The old code and QR stop working. People already in the playlist stay in.',
      confirmLabel: 'Make a new code',
      cancelLabel: 'Keep this code',
      tone: 'danger',
    });

    if (!yes) {
      return;
    }

    try {
      await (type === 'friend' ? resetFriendCode.mutateAsync() : resetCode.mutateAsync(id));
      notify({ title: 'New code ready', tone: 'success' });
    } catch (error) {
      notify({ title: 'Couldn’t make a new code', body: (error as ApiError).message, tone: 'error' });
    }
  };

  return (
    <SheetContainer title={content.title} subtitle={content.subtitle}>
      <View style={styles.qrCard} accessible accessibilityLabel={content.code ? `QR code for invite code ${content.code}` : 'QR code for your profile'}>
        <QRCode value={content.qrValue} size={196} color={PALETTE.ink} backgroundColor={PALETTE.white} ecl="M" />
        <AppText variant="title" style={styles.code} selectable>
          {content.code ?? `@${user.handle}`}
        </AppText>
      </View>
      <View style={styles.row}>
        <Button label="Share" tone="positive" size="md" icon={<Share2 size={18} color={COLORS.text.onColor} />} onPress={() => void onShare()} />
        <Button label={content.code ? 'Copy code' : 'Copy handle'} tone="light" size="md" icon={<Copy size={18} color={COLORS.text.primary} />} onPress={() => void onCopy()} />
      </View>
      {isPlaylistOwner || type === 'friend' ? (
        <Button label="Make a new code" tone="ghost" size="md" loading={resetCode.isPending || resetFriendCode.isPending} icon={<RefreshCw size={16} color={COLORS.text.primary} />} onPress={() => void onReset()} />
      ) : null}
    </SheetContainer>
  );
};

const styles = StyleSheet.create({
  loading: { gap: SPACING.md },
  centered: { alignSelf: 'center' },
  qrCard: { alignItems: 'center', gap: SPACING.md, padding: SPACING.xl, borderRadius: SIZES.radius.xl, backgroundColor: PALETTE.white },
  code: { letterSpacing: 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
});

export default withSignedInUser(InviteSheet);
