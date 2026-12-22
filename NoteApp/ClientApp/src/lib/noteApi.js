import { serializeFilters } from './filterState';

async function request(url, options) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const error = new Error(`Request failed with status ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response;
}

/** GET note with filters. Resolves to { items, total, page, pageSize }. */
export async function listNotes(filters, signal) {
  const query = serializeFilters(filters).toString();
  const response = await request(query ? `note?${query}` : 'note', { signal });
  return response.json();
}

export async function getNote(id, signal) {
  const response = await request(`note/${encodeURIComponent(id)}`, { signal });
  return response.json();
}

/** Creates the note when it has no id, otherwise updates it. */
export async function saveNote({ id, title, description, tags }) {
  const response = await request(id ? `note/${encodeURIComponent(id)}` : 'note', {
    method: id ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, description, tags }),
  });
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

export async function deleteNote(id) {
  await request(`note/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function listTags(signal) {
  const response = await request('note/tags', { signal });
  return response.json();
}
