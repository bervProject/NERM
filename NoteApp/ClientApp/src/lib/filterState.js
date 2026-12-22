export const TAG_MODES = ['any', 'all'];
export const DATE_FIELDS = ['created', 'updated'];
export const SORT_FIELDS = ['title', 'created', 'updated'];
export const SORT_DIRS = ['asc', 'desc'];
export const MIN_PAGE_SIZE = 1;
export const MAX_PAGE_SIZE = 100;

export const defaultFilters = Object.freeze({
  keyword: '',
  tags: [],
  tagMode: 'any',
  dateField: 'updated',
  from: '',
  to: '',
  sortBy: 'updated',
  sortDir: 'desc',
  page: 1,
  pageSize: 10,
});

function toParams(input) {
  if (input instanceof URLSearchParams) return input;
  return new URLSearchParams(input || '');
}

function oneOf(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

function parseIntInRange(value, min, max, fallback) {
  if (value === null || !/^\d+$/.test(value)) return fallback;
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= min && n <= max ? n : fallback;
}

function parseDate(value, fallback) {
  if (value === null || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return fallback;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value ? value : fallback;
}

/** Reads filter state from a URLSearchParams (or query string). Invalid values fall back to defaults. */
export function parseFilters(searchParams) {
  const p = toParams(searchParams);
  const d = defaultFilters;
  const tags = [];
  p.getAll('tags').forEach((t) => {
    if (t !== '' && t.trim() === t && !tags.includes(t)) tags.push(t);
  });
  return {
    keyword: p.get('keyword') ?? d.keyword,
    tags,
    tagMode: oneOf(p.get('tagMode'), TAG_MODES, d.tagMode),
    dateField: oneOf(p.get('dateField'), DATE_FIELDS, d.dateField),
    from: parseDate(p.get('from'), d.from),
    to: parseDate(p.get('to'), d.to),
    sortBy: oneOf(p.get('sortBy'), SORT_FIELDS, d.sortBy),
    sortDir: oneOf(p.get('sortDir'), SORT_DIRS, d.sortDir),
    page: parseIntInRange(p.get('page'), 1, Number.MAX_SAFE_INTEGER, d.page),
    pageSize: parseIntInRange(p.get('pageSize'), MIN_PAGE_SIZE, MAX_PAGE_SIZE, d.pageSize),
  };
}

/** Builds URLSearchParams from filter state, omitting values equal to defaults. */
export function serializeFilters(filters) {
  const f = { ...defaultFilters, ...filters };
  const d = defaultFilters;
  const p = new URLSearchParams();
  if (f.keyword !== d.keyword) p.set('keyword', f.keyword);
  (f.tags || []).forEach((t) => p.append('tags', t));
  ['tagMode', 'dateField', 'from', 'to', 'sortBy', 'sortDir', 'page', 'pageSize'].forEach((key) => {
    if (f[key] !== d[key]) p.set(key, String(f[key]));
  });
  return p;
}

/** Number of active filters: keyword, tags, from, to, sort, and page size. Sort counts once. */
export function countActive(filters) {
  const f = { ...defaultFilters, ...filters };
  const d = defaultFilters;
  let count = 0;
  if (f.keyword !== d.keyword) count++;
  if ((f.tags || []).length > 0) count++;
  if (f.from !== d.from) count++;
  if (f.to !== d.to) count++;
  if (f.sortBy !== d.sortBy || f.sortDir !== d.sortDir) count++;
  if (f.pageSize !== d.pageSize) count++;
  return count;
}
