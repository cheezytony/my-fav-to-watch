import { containsPattern, FOLD_FROM, FOLD_TO, foldText, MAX_SEARCH_WORDS, searchWords } from './fold-text.js';

describe('foldText', () => {
  it('lowers and takes accents off, as the database fold does', () => {
    expect(foldText('Beyoncé')).toBe('beyonce');
    expect(foldText('Sigur Rós ØRESUND Łódź')).toBe('sigur ros oresund lodz');
  });

  it('pairs every accented letter with one plain letter', () => {
    expect([...FOLD_FROM]).toHaveLength([...FOLD_TO].length);
  });
});

describe('searchWords', () => {
  it('splits on spaces, drops repeats and keeps at most the word limit', () => {
    expect(searchWords('  Made  in Lagos made ')).toEqual(['made', 'in', 'lagos']);
    expect(searchWords('')).toEqual([]);
    expect(searchWords('a b c d e f g h i j')).toHaveLength(MAX_SEARCH_WORDS);
  });
});

describe('containsPattern', () => {
  it('takes LIKE wildcards literally', () => {
    expect(containsPattern('100%')).toBe('%100\\%%');
    expect(containsPattern('a_b\\c')).toBe('%a\\_b\\\\c%');
  });
});
