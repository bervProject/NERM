import fc from 'fast-check';
import { splitHighlight } from './highlight';

// Feature: ui-remake-and-search-filter, Property 10: Highlight segmentation preserves text
describe('splitHighlight', () => {
  it('Property 10: concatenation equals original text and matches equal keyword ignoring case', () => {
    // **Validates: Requirements 6.7**
    const chars = fc.constantFrom('a', 'b', 'A', 'B', ' ', '.', '*', '(', '\\', 'x', 'ß', '1');
    const str = fc.array(chars, { maxLength: 30 }).map((a) => a.join(''));
    fc.assert(
      fc.property(str, str, (text, keyword) => {
        const segments = splitHighlight(text, keyword);
        expect(segments.map((s) => s.text).join('')).toBe(text);
        segments
          .filter((s) => s.match)
          .forEach((s) => expect(s.text.toLowerCase()).toBe(keyword.toLowerCase()));
      }),
      { numRuns: 100 }
    );
  });

  it('marks case-insensitive matches', () => {
    expect(splitHighlight('Hello hello', 'HEL')).toEqual([
      { text: 'Hel', match: true },
      { text: 'lo ', match: false },
      { text: 'hel', match: true },
      { text: 'lo', match: false },
    ]);
  });
});
