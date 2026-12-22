function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Splits text into segments, marking those that match keyword
 * (literal, case-insensitive). Concatenating the segment texts yields
 * the original text. Empty segments are omitted.
 */
export function splitHighlight(text, keyword) {
  const source = text == null ? '' : String(text);
  if (source === '') return [];
  if (keyword == null || keyword === '') return [{ text: source, match: false }];

  const parts = source.split(new RegExp(`(${escapeRegExp(String(keyword))})`, 'i'));
  const segments = [];
  parts.forEach((part, index) => {
    if (part !== '') segments.push({ text: part, match: index % 2 === 1 });
  });
  return segments;
}
