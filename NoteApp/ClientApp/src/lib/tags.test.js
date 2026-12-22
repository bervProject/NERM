import fc from 'fast-check';
import { addTag } from './tags';

// Feature: ui-remake-and-search-filter, Property 12: Adding tags never creates duplicates
// **Validates: Requirements 8.5**
describe('addTag', () => {
  const tagArb = fc.string({ minLength: 1, maxLength: 12 }).filter(s => s.trim() !== '');
  const listArb = fc.uniqueArray(tagArb.map(s => s.trim()), { maxLength: 10 });

  it('Property 12: result has no duplicates, contains the tag, and is idempotent', () => {
    fc.assert(
      fc.property(listArb, tagArb, (tags, tag) => {
        const once = addTag(tags, tag);
        expect(new Set(once).size).toBe(once.length);
        expect(once).toContain(tag.trim());
        expect(addTag(once, tag)).toEqual(once);
      }),
      { numRuns: 100 }
    );
  });

  it('ignores empty tags and does not mutate input', () => {
    const tags = ['a'];
    expect(addTag(tags, '  ')).toEqual(['a']);
    addTag(tags, 'b');
    expect(tags).toEqual(['a']);
  });
});
