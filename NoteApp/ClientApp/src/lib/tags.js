/**
 * Returns a new tag list with `tag` added. The tag is trimmed; empty
 * values and exact duplicates are ignored (the list is returned unchanged).
 * The input array is never mutated.
 */
export function addTag(tags, tag) {
  const current = Array.isArray(tags) ? tags : [];
  const value = tag == null ? '' : String(tag).trim();
  if (value === '' || current.includes(value)) return [...current];
  return [...current, value];
}
