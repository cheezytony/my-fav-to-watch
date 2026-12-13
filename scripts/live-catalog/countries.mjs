// Country of origin for the live catalog, as ISO 3166-1 alpha-2 codes. Films and shows use
// their main production country (most of this list is American, so only the others are named);
// music uses the lead artist's home country. Tooling only: build-ops.mjs reads it.

export const DEFAULT_SCREEN_COUNTRY = 'US';

/** Films not made mainly in the United States. */
export const MOVIE_COUNTRIES = {
  'Spirited Away': 'JP',
  'Amélie': 'FR',
  'Paddington 2': 'GB',
  'Portrait of a Lady on Fire': 'FR',
  Parasite: 'KR',
  'Mad Max: Fury Road': 'AU',
  'My Neighbor Totoro': 'JP',
  'Princess Mononoke': 'JP',
  'The Boy and the Heron': 'JP',
  'Your Name': 'JP',
  'The Lord of the Rings: The Fellowship of the Ring': 'NZ',
  'The Lord of the Rings: The Return of the King': 'NZ',
  'Call Me by Your Name': 'IT',
  Aftersun: 'GB',
  'Anatomy of a Fall': 'FR',
  'Poor Things': 'IE',
  'The Favourite': 'GB',
  'Crouching Tiger, Hidden Dragon': 'TW',
  'In the Mood for Love': 'HK',
  'City of God': 'BR',
  "Pan's Labyrinth": 'MX',
  '2001: A Space Odyssey': 'GB',
  'The Shining': 'GB',
  'The Wedding Party': 'NG',
  'King of Boys': 'NG',
  Lionheart: 'NG',
};

/** Shows not made mainly in the United States. */
export const SHOW_COUNTRIES = {
  Fleabag: 'GB',
  'Squid Game': 'KR',
  Bluey: 'AU',
  Industry: 'GB',
  'The Crown': 'GB',
  Dark: 'DE',
  'Money Heist': 'ES',
  'Baby Reindeer': 'GB',
  Adolescence: 'GB',
  'Blood Sisters': 'NG',
  'Shanty Town': 'NG',
  'Slow Horses': 'GB',
  Sherlock: 'GB',
  'Doctor Who': 'GB',
  'Peaky Blinders': 'GB',
  'Normal People': 'IE',
  'I May Destroy You': 'GB',
};

/** Every lead artist in the music rows. A missing one stops the build, so none is guessed. */
export const ARTIST_COUNTRIES = {
  'Frank Ocean': 'US',
  'Beyoncé': 'US',
  Wizkid: 'NG',
  'Don Toliver': 'US',
  'Fleetwood Mac': 'GB',
  Davido: 'NG',
  SZA: 'US',
  'Miles Davis': 'US',
  'Michael Jackson': 'US',
  'The Beatles': 'GB',
  'Pink Floyd': 'GB',
  'AC/DC': 'AU',
  Nirvana: 'US',
  Radiohead: 'GB',
  'Prince and the Revolution': 'US',
  'Marvin Gaye': 'US',
  'Stevie Wonder': 'US',
  Eagles: 'US',
  'Bruce Springsteen': 'US',
  'Bob Marley and the Wailers': 'JM',
  'Fela Kuti': 'NG',
  'John Coltrane': 'US',
  'Amy Winehouse': 'GB',
  Adele: 'GB',
  'Lauryn Hill': 'US',
  'Kendrick Lamar': 'US',
  'Taylor Swift': 'US',
  'The Weeknd': 'CA',
  'Dua Lipa': 'GB',
  'Daft Punk': 'FR',
  'Kanye West': 'US',
  'Travis Scott': 'US',
  'Burna Boy': 'NG',
  Rema: 'NG',
  'Ayra Starr': 'NG',
  Tems: 'NG',
  'Charli XCX': 'GB',
  'Billie Eilish': 'US',
  'Sabrina Carpenter': 'US',
  'Olivia Rodrigo': 'US',
  'Bad Bunny': 'PR',
  ABBA: 'SE',
  Queen: 'GB',
  'The Dave Brubeck Quartet': 'US',
  Rihanna: 'BB',
  Eminem: 'US',
  CKay: 'NG',
  Tyla: 'ZA',
  'Chappell Roan': 'US',
  'Miley Cyrus': 'US',
  'Luis Fonsi': 'PR',
  Toto: 'US',
  'Bob Dylan': 'US',
  'John Lennon': 'GB',
  "Guns N' Roses": 'US',
};

/** "Wizkid ft. Tems" and "Kendrick Lamar & SZA" → the lead artist. */
export const leadArtist = (credit) => credit.split(/ ft\. | & /)[0];

export const artistCountry = (credit) => {
  const country = ARTIST_COUNTRIES[leadArtist(credit)];

  if (!country) {
    throw new Error(`No country for artist ${credit}`);
  }

  return country;
};
