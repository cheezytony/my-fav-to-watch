import { Redirect, useLocalSearchParams } from 'expo-router';
import type { ReactElement } from 'react';

/** my-fav-to-watch://join/CODE links (from a QR code read by the phone's own camera) open the join sheet. */
const JoinLink = (): ReactElement => {
  const { code = '' } = useLocalSearchParams<{ code: string }>();

  return <Redirect href={{ pathname: '/sheets/join', params: { code } }} />;
};

export default JoinLink;
