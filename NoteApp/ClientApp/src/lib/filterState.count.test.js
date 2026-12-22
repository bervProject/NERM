import fc from 'fast-check';
import {
  countActive,
  defaultFilters,
  TAG_MODES,
  DATE_FIELDS,
  SORT_FIELDS,
  SORT_DIRS,
  MIN_PAGE_SIZE,
  MAX_PAGE_SIZE,
} from './filterState';

const dateArb = fc.oneof(
  fc.constant(''),
  fc
    .date({ min: new Date('2000-01-01T00:00:00Z'), max: new Date('2100-01-01T00:00:00Z'), noInvalidDate: true })
    .map((d) => d.toISOString().slice(0, 10))
);

const filtersArb = fc.record({
  keyword: fc.oneof(fc.constant(''), fc.string({ maxLength: 20 })),
  tags: fc.array(fc.string({ minLength: 1, maxLength: 8 }), { maxLength: 4 }),
  tagMode: fc.constantFrom(...TAG_MODES),
  dateField: fc.constantFrom(...DATE_FIELDS),
  from: dateArb,
  to: dateArb,
  sortBy: fc.constantFrom(...SORT_FIELDS),
  sortDir: fc.constantFrom(...SORT_DIRS),
  page: fc.integer({ min: 1, max: 50 }),
  pageSize: fc.integer({ min: MIN_PAGE_SIZE, max: MAX_PAGE_SIZE }),
});

function expectedCount(f) {
  const d = defaultFilters;
  return [
    f.keyword !== d.keyword,
    f.tags.length > 0,
    f.from !== d.from,
    f.to !== d.to,
    f.sortBy !== d.sortBy || f.sortDir !== d.sortDir,
    f.pageSize !== d.pageSize,
  ].filter(Boolean).length;
}

// Feature: ui-remake-and-search-filter, Property 9: Active filter count
describe('countActive', () => {
  it('equals the number of non-default keyword/tags/from/to/sort/pageSize fields', () => {
    // **Validates: Requirements 3.5**
    fc.assert(
      fc.property(filtersArb, (f) => {
        expect(countActive(f)).toBe(expectedCount(f));
      }),
      { numRuns: 100 }
    );
  });

  it('is 0 for the default state', () => {
    // **Validates: Requirements 3.5**
    expect(countActive(defaultFilters)).toBe(0);
  });
});
