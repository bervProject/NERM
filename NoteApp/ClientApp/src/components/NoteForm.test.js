import React from 'react';
import '@testing-library/jest-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { NoteForm } from './NoteForm';
import { ToastProvider } from './Toasts';
import { getNote, listTags, saveNote } from '../lib/noteApi';

jest.mock('../lib/noteApi');

// Validates: Requirements 7.6, 8.4, 8.6, 8.7

function renderForm(path = '/add-note') {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/add-note" element={<NoteForm />} />
          <Route path="/update-note/:id" element={<NoteForm />} />
          <Route path="/note-list" element={<div>Note list page</div>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>
  );
}

beforeEach(() => {
  jest.resetAllMocks();
  listTags.mockResolvedValue([]);
});

test('shows inline errors for empty title and description and does not save', async () => {
  renderForm();
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));

  expect(screen.getByText('Title is required.')).toBeInTheDocument();
  expect(screen.getByText('Description is required.')).toBeInTheDocument();
  expect(screen.getByLabelText('Title')).toHaveAttribute('aria-invalid', 'true');
  expect(saveNote).not.toHaveBeenCalled();
});

test('treats whitespace-only fields as empty', async () => {
  renderForm();
  await userEvent.type(screen.getByLabelText('Title'), '   ');
  await userEvent.type(screen.getByLabelText('Description'), '   ');
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));

  expect(screen.getByText('Title is required.')).toBeInTheDocument();
  expect(saveNote).not.toHaveBeenCalled();
});

test('locks the form while saving and saves only once', async () => {
  let resolveSave;
  saveNote.mockReturnValue(new Promise((resolve) => { resolveSave = resolve; }));
  renderForm();

  await userEvent.type(screen.getByLabelText('Title'), 'Groceries');
  await userEvent.type(screen.getByLabelText('Description'), 'Milk');
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));

  const button = await screen.findByRole('button', { name: 'Saving...' });
  expect(button).toBeDisabled();
  expect(screen.getByLabelText('Title')).toBeDisabled();
  await userEvent.click(button);
  expect(saveNote).toHaveBeenCalledTimes(1);

  resolveSave({});
  expect(await screen.findByText('Note list page')).toBeInTheDocument();
});

test('re-enables the form and shows an error toast when saving fails', async () => {
  saveNote.mockRejectedValue(new Error('boom'));
  renderForm();

  await userEvent.type(screen.getByLabelText('Title'), 'Groceries');
  await userEvent.type(screen.getByLabelText('Description'), 'Milk');
  await userEvent.click(screen.getByRole('button', { name: 'Submit' }));

  expect(await screen.findByText('Could not save the note. Please try again.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
});

test('shows a loading indicator, then populates the form when editing', async () => {
  let resolveNote;
  getNote.mockReturnValue(new Promise((resolve) => { resolveNote = resolve; }));
  renderForm('/update-note/5');

  expect(screen.getByRole('status')).toHaveTextContent('Loading note...');
  expect(screen.queryByLabelText('Title')).not.toBeInTheDocument();

  resolveNote({ title: 'Groceries', description: 'Milk', tags: [] });
  await waitFor(() => expect(screen.getByLabelText('Title')).toHaveValue('Groceries'));
  expect(screen.getByLabelText('Description')).toHaveValue('Milk');
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test('shows an error with a link back to the list when loading fails', async () => {
  getNote.mockRejectedValue(new Error('not found'));
  renderForm('/update-note/5');

  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this note.');
  expect(screen.getByRole('link', { name: 'Back to notes' })).toHaveAttribute('href', '/note-list');
  expect(screen.queryByLabelText('Title')).not.toBeInTheDocument();
});
