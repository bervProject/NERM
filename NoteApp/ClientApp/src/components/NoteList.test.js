import React from 'react';
import '@testing-library/jest-dom';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { NoteList } from './NoteList';
import { ToastProvider } from './Toasts';
import { deleteNote, listNotes, listTags } from '../lib/noteApi';

jest.mock('../lib/noteApi');

// Validates: Requirements 3.2, 3.3, 3.4, 3.7, 5.1, 5.3, 5.4, 6.2, 6.3, 6.4, 6.5, 6.6, 7.2

const note = (id, title, tags = []) => ({
  id, title, description: `${title} body`, tags,
  createDateTimeOffset: '2024-01-01T00:00:00Z', updateDateTimeOffset: '2024-01-02T00:00:00Z',
});
const page = (items, total = items.length) => ({ items, total, page: 1, pageSize: 10 });

function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

function Location() {
  const { search } = useLocation();
  return <div data-testid="search">{search}</div>;
}

function setup(url = '/') {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[url]}>
        <NoteList />
        <Location />
      </MemoryRouter>
    </ToastProvider>
  );
}

const search = () => screen.getByTestId('search').textContent;

beforeEach(() => {
  jest.resetAllMocks();
  listTags.mockResolvedValue(['work', 'home']);
});

test('shows a loading indicator, then the cards and total', async () => {
  const d = deferred();
  listNotes.mockReturnValue(d.promise);
  setup();
  expect(screen.getByRole('status', { name: 'Loading notes' })).toBeInTheDocument();
  d.resolve(page([note('1', 'Alpha'), note('2', 'Beta')]));
  expect(await screen.findByText('Alpha')).toBeInTheDocument();
  expect(screen.getByText('2 notes found')).toBeInTheDocument();
  expect(screen.queryByRole('status', { name: 'Loading notes' })).not.toBeInTheDocument();
});

test('empty state without filters links to note creation', async () => {
  listNotes.mockResolvedValue(page([]));
  setup();
  const link = await screen.findByRole('link', { name: /create your first note/i });
  expect(link).toHaveAttribute('href', '/note-form');
});

test('empty state with filters offers to clear them', async () => {
  listNotes.mockResolvedValue(page([]));
  setup('/?keyword=zzz');
  expect(await screen.findByText(/No notes match your filters/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reset all filters' }));
  await waitFor(() => expect(search()).toBe(''));
  await waitFor(() => expect(listNotes).toHaveBeenLastCalledWith(
    expect.objectContaining({ keyword: '' }), expect.anything()));
});

test('error state shows a retry control that reloads', async () => {
  listNotes.mockRejectedValueOnce(new Error('boom'));
  setup();
  expect(await screen.findByText('Could not load notes. Please try again.')).toBeInTheDocument();
  listNotes.mockResolvedValueOnce(page([note('1', 'Recovered')]));
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('Recovered')).toBeInTheDocument();
  expect(screen.queryByText('Could not load notes. Please try again.')).not.toBeInTheDocument();
});

test('pagination appears for multiple pages; first page disables previous', async () => {
  listNotes.mockResolvedValue(page([note('1', 'Alpha')], 25));
  setup();
  expect(await screen.findByText('Page 1 of 3')).toBeInTheDocument();
  expect(screen.getByLabelText('Previous page').closest('li')).toHaveClass('disabled');
  expect(screen.getByLabelText('Next page').closest('li')).not.toHaveClass('disabled');
  fireEvent.click(screen.getByLabelText('Next page'));
  await waitFor(() => expect(search()).toBe('?page=2'));
  expect(listNotes).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2 }), expect.anything());
});

test('last page disables next; single page shows no pagination', async () => {
  listNotes.mockResolvedValue(page([note('1', 'Alpha')], 25));
  setup('/?page=3');
  expect(await screen.findByText('Page 3 of 3')).toBeInTheDocument();
  expect(screen.getByLabelText('Next page').closest('li')).toHaveClass('disabled');
  expect(screen.getByLabelText('Previous page').closest('li')).not.toHaveClass('disabled');
  fireEvent.click(screen.getByLabelText('Next page'));
  expect(search()).toBe('?page=3');
});

test('no pagination when results fit on one page', async () => {
  listNotes.mockResolvedValue(page([note('1', 'Alpha')], 10));
  setup();
  await screen.findByText('Alpha');
  expect(screen.queryByLabelText('Next page')).not.toBeInTheDocument();
});

test('clicking a card tag adds it to the filter and resets the page', async () => {
  listNotes.mockResolvedValue(page([note('1', 'Alpha', ['work'])], 25));
  setup('/?page=2');
  fireEvent.click(await screen.findByRole('button', { name: 'Filter by tag work' }));
  await waitFor(() => expect(search()).toBe('?tags=work'));
  expect(listNotes).toHaveBeenLastCalledWith(
    expect.objectContaining({ tags: ['work'], page: 1 }), expect.anything());
});

test('changing a filter input requests notes again with page reset', async () => {
  listNotes.mockResolvedValue(page([note('1', 'Alpha')], 25));
  setup('/?page=2');
  await screen.findByText('Alpha');
  fireEvent.change(screen.getByLabelText('Tag match'), { target: { value: 'all' } });
  await waitFor(() => expect(search()).toBe('?tagMode=all'));
  expect(listNotes).toHaveBeenLastCalledWith(
    expect.objectContaining({ tagMode: 'all', page: 1 }), expect.anything());
});

test('keyword typing is debounced before requesting notes', async () => {
  listNotes.mockResolvedValue(page([note('1', 'Alpha')]));
  setup();
  await screen.findByText('Alpha');
  const calls = listNotes.mock.calls.length;
  fireEvent.change(screen.getByLabelText('Keyword'), { target: { value: 'al' } });
  expect(listNotes).toHaveBeenCalledTimes(calls);
  await waitFor(() => expect(search()).toBe('?keyword=al'));
  expect(listNotes).toHaveBeenLastCalledWith(
    expect.objectContaining({ keyword: 'al' }), expect.anything());
});

test('discards an earlier response that arrives after a newer one', async () => {
  const first = deferred();
  const second = deferred();
  listNotes.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
  setup();
  await waitFor(() => expect(listNotes).toHaveBeenCalledTimes(1));
  fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'title:asc' } });
  await waitFor(() => expect(listNotes).toHaveBeenCalledTimes(2));
  second.resolve(page([note('2', 'Newer')]));
  expect(await screen.findByText('Newer')).toBeInTheDocument();
  first.resolve(page([note('1', 'Older')]));
  await new Promise((r) => setTimeout(r, 20));
  expect(screen.queryByText('Older')).not.toBeInTheDocument();
  expect(screen.getByText('Newer')).toBeInTheDocument();
});

test('discards an earlier failure that arrives after a newer success', async () => {
  const first = deferred();
  listNotes.mockReturnValueOnce(first.promise).mockResolvedValueOnce(page([note('2', 'Newer')]));
  setup();
  await waitFor(() => expect(listNotes).toHaveBeenCalledTimes(1));
  fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'title:asc' } });
  expect(await screen.findByText('Newer')).toBeInTheDocument();
  first.reject(new Error('late'));
  await new Promise((r) => setTimeout(r, 20));
  expect(screen.queryByText('Could not load notes. Please try again.')).not.toBeInTheDocument();
});

test('delete flow: confirm dialog, delete, close, refresh and success toast', async () => {
  listNotes
    .mockResolvedValueOnce(page([note('1', 'Alpha'), note('2', 'Beta')]))
    .mockResolvedValueOnce(page([note('2', 'Beta')]));
  deleteNote.mockResolvedValue();
  setup();
  const card = (await screen.findByText('Alpha')).closest('.note-card');
  fireEvent.click(within(card).getByRole('button', { name: 'Delete' }));
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText('Alpha')).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(deleteNote).toHaveBeenCalledWith('1'));
  expect(await screen.findByText('Deleted "Alpha"')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByText('Alpha', { selector: '.card-title' })).not.toBeInTheDocument());
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(listNotes).toHaveBeenCalledTimes(2);
});

test('cancelling the delete dialog keeps the note and does not call the API', async () => {
  listNotes.mockResolvedValue(page([note('1', 'Alpha')]));
  setup();
  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(deleteNote).not.toHaveBeenCalled();
  expect(screen.getByText('Alpha')).toBeInTheDocument();
});

test('failed delete shows an error toast and keeps the list', async () => {
  listNotes.mockResolvedValue(page([note('1', 'Alpha')]));
  deleteNote.mockRejectedValue(new Error('nope'));
  setup();
  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
  expect(await screen.findByText('Could not delete the note. Please try again.')).toBeInTheDocument();
  expect(listNotes).toHaveBeenCalledTimes(1);
});

test('deleting the last note on a later page goes back one page', async () => {
  listNotes
    .mockResolvedValueOnce(page([note('1', 'Alpha')], 11))
    .mockResolvedValue(page([note('0', 'Earlier')], 10));
  deleteNote.mockResolvedValue();
  setup('/?page=2');
  fireEvent.click(await screen.findByRole('button', { name: 'Delete' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(search()).toBe(''));
  expect(await screen.findByText('Earlier')).toBeInTheDocument();
});
