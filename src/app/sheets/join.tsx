import { useFormikContext } from 'formik';
import { router, useLocalSearchParams } from 'expo-router';
import { ScanLine } from 'lucide-react-native';
import { type ReactElement, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { applyApiError, Form, FormField, FormStatus, SubmitButton, TextInputField } from '@/components/form';
import { InviteIllustration } from '@/components/illustrations/illustrations';
import { SheetContainer } from '@/components/layout/sheet-container';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { GlassSurface } from '@/components/ui/glass-surface';
import { useSheets } from '@/context/sheet-context';
import { USES_MOCK_API } from '@/api/client';
import { useAcceptInvite, useResolveInvite } from '@/hooks/api/use-invites';
import { COLORS, SIZES, SPACING } from '@/theme';
import type { ApiError, JoinTarget } from '@/types';
import { JOIN_SCHEMA } from '@/features/invites/schemas';

type JoinValues = { code: string };

const DEMO_CODES = ['FRDY-MVIE', 'AFRO-CRCL'];

const JoinSheet = (): ReactElement => {
  const params = useLocalSearchParams<{ code?: string }>();
  const { notify } = useSheets();
  const resolve = useResolveInvite();
  const accept = useAcceptInvite();
  const [found, setFound] = useState<{ target: JoinTarget; code: string } | null>(null);

  const open = (target: JoinTarget): void => {
    router.replace(target.type === 'playlist' ? { pathname: '/playlist/[id]', params: { id: target.id } } : { pathname: '/group/[id]', params: { id: target.id } });
  };

  const onJoin = async (): Promise<void> => {
    if (!found) {
      return;
    }

    try {
      const target = await accept.mutateAsync(found.code);

      open(target);
      notify({ title: `You joined ${target.name}`, body: 'Say hi by adding a title.', tone: 'success' });
    } catch (error) {
      notify({ title: 'Couldn’t join', body: (error as ApiError).message, tone: 'error' });
    }
  };

  if (found) {
    const label = found.target.type === 'playlist' ? 'playlist' : 'group';

    return (
      <SheetContainer illustration={<InviteIllustration size={150} />} title={`Join “${found.target.name}”?`} subtitle={`This code opens a ${label}. Members can see what you add to it.`}>
        {found.target.alreadyMember ? (
          <Button label={`Open the ${label}`} tone="positive" onPress={() => open(found.target)} />
        ) : (
          <Button label={`Join ${label}`} tone="positive" loading={accept.isPending} onPress={() => void onJoin()} />
        )}
        <Button label="Not now" tone="negative" onPress={() => setFound(null)} />
      </SheetContainer>
    );
  }

  return (
    <Form<JoinValues>
      initialValues={{ code: typeof params.code === 'string' ? params.code.toUpperCase() : '' }}
      validationSchema={JOIN_SCHEMA}
      onSubmit={async (values, helpers) => {
        const code = values.code.trim().toUpperCase();

        try {
          const target = await resolve.mutateAsync(code);

          setFound({ target, code });
        } catch (error) {
          applyApiError(helpers, error as ApiError);
        }
      }}
    >
      <SheetContainer illustration={<InviteIllustration size={150} />} title="Join a playlist or group" subtitle="Type the invite code a friend shared, or scan their QR code.">
        <FormField name="code" label="Invite code" input={<TextInputField placeholder="ABCD-1234" autoCapitalize="characters" autoCorrect={false} maxLength={9} />} />
        <FormStatus />
        <SubmitButton label="Find it" />
        <Button
          label="Scan a QR code"
          tone="light"
          icon={<ScanLine size={18} color={COLORS.text.primary} />}
          onPress={() => router.replace('/sheets/scan')}
        />
        {USES_MOCK_API ? <DemoCodes /> : null}
      </SheetContainer>
    </Form>
  );
};

/** In the preview there are no real friends yet, so offer the seeded codes. */
const DemoCodes = (): ReactElement => {
  const { setFieldValue } = useFormikContext<JoinValues>();

  return (
    <GlassSurface style={styles.demo}>
      <AppText variant="caption" color={COLORS.text.secondary}>
        Preview codes from your demo friends
      </AppText>
      <View style={styles.chips}>
        {DEMO_CODES.map((code) => (
          <Chip key={code} label={code} onPress={() => void setFieldValue('code', code)} />
        ))}
      </View>
    </GlassSurface>
  );
};

const styles = StyleSheet.create({
  demo: { borderRadius: SIZES.radius.md, padding: SPACING.md, gap: SPACING.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
});

export default JoinSheet;
