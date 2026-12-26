import { type BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { type ReactElement, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { InviteIllustration } from '@/components/illustrations/illustrations';
import { SheetContainer } from '@/components/layout/sheet-container';
import { AppText } from '@/components/ui/app-text';
import { Button } from '@/components/ui/button';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { parseScan } from '@/features/invites/invite-links';
import { COLORS, PALETTE, SIZES, SPACING } from '@/theme';

const ScanSheet = (): ReactElement => {
  const [permission, requestPermission] = useCameraPermissions();
  const [problem, setProblem] = useState<string | null>(null);
  const handled = useRef(false);

  const onScanned = ({ data }: BarcodeScanningResult): void => {
    if (handled.current) {
      return;
    }

    const result = parseScan(data);

    if (result.type === 'code') {
      handled.current = true;
      router.replace({ pathname: '/sheets/join', params: { code: result.code } });

      return;
    }

    if (result.type === 'profile') {
      handled.current = true;
      router.replace({ pathname: '/u/[handle]', params: { handle: result.handle } });

      return;
    }

    setProblem('That QR code isn’t a My Fav to Watch invite. Try another one.');
  };

  const typeInstead = <Button label="Type a code instead" tone="negative" onPress={() => router.replace('/sheets/join')} />;

  if (!permission) {
    return (
      <SheetContainer title="Scan a QR code">
        <SkeletonGroup label="Checking the camera">
          <Skeleton height={320} radius={SIZES.radius.lg} />
        </SkeletonGroup>
      </SheetContainer>
    );
  }

  if (!permission.granted) {
    const blocked = !permission.canAskAgain;

    return (
      <SheetContainer
        illustration={<InviteIllustration size={150} />}
        title="Let My Fav to Watch use the camera"
        subtitle={
          blocked
            ? 'Camera access is turned off for My Fav to Watch. You can turn it on in your settings, or type the code instead.'
            : 'We only use it to read invite QR codes. Nothing is recorded.'
        }
      >
        {blocked ? null : <Button label="Allow camera" tone="positive" onPress={() => void requestPermission()} />}
        {typeInstead}
      </SheetContainer>
    );
  }

  return (
    <SheetContainer title="Scan a QR code" subtitle="Point your camera at a friend’s playlist, group or profile code.">
      <View style={styles.viewfinder}>
        <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScanned} />
        <View pointerEvents="none" style={styles.frame} />
      </View>
      {problem ? (
        <AppText variant="body" color={COLORS.action.danger} accessibilityLiveRegion="polite">
          {problem}
        </AppText>
      ) : null}
      {Platform.OS === 'web' ? (
        <AppText variant="caption" color={COLORS.text.secondary}>
          On the web, scanning works best in Chrome or Safari on a phone.
        </AppText>
      ) : null}
      {typeInstead}
    </SheetContainer>
  );
};

const styles = StyleSheet.create({
  viewfinder: { height: 320, borderRadius: SIZES.radius.lg, overflow: 'hidden', backgroundColor: PALETTE.black, alignItems: 'center', justifyContent: 'center' },
  frame: { width: 200, height: 200, borderRadius: SIZES.radius.lg, borderWidth: 4, borderColor: PALETTE.yellow },
});

export default ScanSheet;
