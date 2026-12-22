import fc from 'fast-check';
import {
  parseFilters,
  serializeFilters,
  TAG_MODES,
  DATE_FIELDS,
  SORT_FIELDS,
  SORT_DIRS,
  MIN_PAGE_SIZE,
  MAX_PAGE_SIZE,
} from './filterState';

// Feature: ui-remake-and-search-filter, Property 7: Filter state URL round trip
const dateArb = fc.oneof(
  fc.constant(''),
  fc
    .date({ min: new Date('1970-01-01T00:00:00Z'), max: new Date('2100-12-31T00:00:00Z'), noInvalidDate: true })
    .map((d) => d.toISOString().slice(0, 10))
);

const tagArb = fc.string({ minLength: 1, maxLength: 20 }).filter((t) => t.trim() === t && t !== '');

const filterStateArb = fc.record({
  keyword: fc.string({ maxLength: 50 }),
  tags: fc.uniqueArray(tagArb, { maxLength: 8 }),
  tagMode: fc.constantFrom(...TAG_MODES),
  dateField: fc.constantFrom(...DATE_FIELDS),
  from: dateArb,
  to: dateArb,
  sortBy: fc.constantFrom(...SORT_FIELDS),
  sortDir: fc.constantFrom(...SORT_DIRS),
  page: fc.integer({ min: 1, max: 1000000 }),
  pageSize: fc.integer({ min: MIN_PAGE_SIZE, max: MAX_PAGE_SIZE }),
});

describe('Property 7: Filter state URL round trip', () => {
  /** **Validates: Requirements 4.1, 4.2** */
  it('parseFilters(serializeFilters(state)) equals state', () => {
    fc.assert(
      fc.property(filterStateArb, (state) => {
        expect(parseFilters(serializeFilters(state))).toEqual(state);
      }),
      { numRuns: 100 }
    );
  });

  /** **Validates: Requirements 4.1, 4.2** */
  it('round trips through the string form of the query', () => {
    fc.assert(
      fc.property(filterStateArb, (state) => {
        expect(parseFilters(serializeFilters(state).toString())).toEqual(state);
      }),
      { numRuns: 100 }
    );
  });
});
