/** The part of Odesli's (song.link) links answer that the app reads. Everything is optional: upstream data is untrusted. */
export type OdesliLinks = {
  pageUrl?: string;
  linksByPlatform?: Record<string, { url?: string } | undefined>;
};
