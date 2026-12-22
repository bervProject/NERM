import fc from 'fast-check';
import {
  parseFilters,
  defaultFilters,
  TAG_MODES,
  DATE_FIELDS,
  SORT_FIELDS,
  SORT_DIRS,
  MIN_PAGE_SIZE,
  MAX_PAGE_SIZE,
} from './filterState';

// Feature: ui-remake-and-search-filter, Property 8: Invalid URL parameters fall back to defaults
// **Validates: Requirements 4.3**

const KEYS = ['keyword', 'tags', 'tagMode', 'dateField', 'from', 'to', 'sortBy', 'sortDir', 'page', 'pageSize', 'other'];
const keyArb = fc.oneof(fc.constantFrom(...KEYS), fc.string({ maxLength: 8 }));
const valueArb = fc.oneof(
  fc.string({ maxLength: 12 }),
  fc.constantFrom('', '0', '-1', '1.5', 'abc', '101', '99999999999999999999', '2024-02-30', '2024-13-01', 'ANY'),
  fc.integer({ min: -50, max: 200 }).map(String),
);
const queryArb = fc.array(fc.tuple(keyArb, valueArb), { maxLength: 12 });

const isValidDate = (s) => {
  if (s === '') return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

describe('Property 8: invalid URL parameters fall back to defaults', () => {
  it('returns a valid state, with defaults for every invalid field', () => {
    fc.assert(
      fc.property(queryArb, (pairs) => {
        const params = new URLSearchParams();
        pairs.forEach(([k, v]) => params.append(k, v));
        const r = parseFilters(params);

        expect(TAG_MODES).toContain(r.tagMode);
        expect(DATE_FIELDS).toContain(r.dateField);
        expect(SORT_FIELDS).toContain(r.sortBy);
        expect(SORT_DIRS).toContain(r.sortDir);
        expect(isValidDate(r.from)).toBe(true);
        expect(isValidDate(r.to)).toBe(true);
        expect(Number.isInteger(r.page) && r.page >= 1).toBe(true);
        expect(Number.isInteger(r.pageSize)).toBe(true);
        expect(r.pageSize).toBeGreaterThanOrEqual(MIN_PAGE_SIZE);
        expect(r.pageSize).toBeLessThanOrEqual(MAX_PAGE_SIZE);
        expect(new Set(r.tags).size).toBe(r.tags.length);

        const first = (k) => (params.has(k) ? params.get(k) : null);
        if (!TAG_MODES.includes(first('tagMode'))) expect(r.tagMode).toBe(defaultFilters.tagMode);
        if (!DATE_FIELDS.includes(first('dateField'))) expect(r.dateField).toBe(defaultFilters.dateField);
        if (!SORT_FIELDS.includes(first('sortBy'))) expect(r.sortBy).toBe(defaultFilters.sortBy);
        if (!SORT_DIRS.includes(first('sortDir'))) expect(r.sortDir).toBe(defaultFilters.sortDir);
        if (first('from') === null || !isValidDate(first('from'))) expect(r.from).toBe(defaultFilters.from);
        if (first('to') === null || !isValidDate(first('to'))) expect(r.to).toBe(defaultFilters.to);
        const page = first('page');
        if (page === null || !/^\d+$/.test(page) || Number(page) < 1) expect(r.page).toBe(defaultFilters.page);
        const ps = first('pageSize');
        if (ps === null || !/^\d+$/.test(ps) || Number(ps) < MIN_PAGE_SIZE || Number(ps) > MAX_PAGE_SIZE) {
          expect(r.pageSize).toBe(defaultFilters.pageSize);
        }
      }),
      { numRuns: 200 },
    );
  });

  it('falls back to defaults for an empty query and specific bad values', () => {
    expect(parseFilters('')).toEqual(defaultFilters);
    const r = parseFilters('page=0&pageSize=500&sortBy=nope&sortDir=up&tagMode=x&dateField=y&from=2024-02-30&to=bad');
    expect(r).toEqual(defaultFilters);
  });
});
