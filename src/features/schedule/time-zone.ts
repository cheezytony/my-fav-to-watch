/** The device's IANA time zone, such as Africa/Lagos; UTC if the device doesn't say. */
export const deviceTimeZone = (): string => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
};
