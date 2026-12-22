import React from 'react';
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DeleteModal } from './DeleteModal';

// Validates: Requirements 7.1, 7.3, 9.4
const note = { id: 1, title: 'Groceries' };

test('shows dialog naming the note title', () => {
  render(<DeleteModal note={note} isOpen onConfirm={() => {}} onCancel={() => {}} />);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByText('Groceries')).toBeInTheDocument();
});

test('confirm calls onConfirm only', async () => {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  render(<DeleteModal note={note} isOpen onConfirm={onConfirm} onCancel={onCancel} />);
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(onCancel).not.toHaveBeenCalled();
});

test('cancel calls onCancel only', async () => {
  const onConfirm = jest.fn();
  const onCancel = jest.fn();
  render(<DeleteModal note={note} isOpen onConfirm={onConfirm} onCancel={onCancel} />);
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();
});

test('renders nothing when closed', () => {
  render(<DeleteModal note={note} isOpen={false} onConfirm={() => {}} onCancel={() => {}} />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('buttons are disabled while busy', () => {
  render(<DeleteModal note={note} isOpen busy onConfirm={() => {}} onCancel={() => {}} />);
  expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
});
