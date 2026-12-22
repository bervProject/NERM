import React from 'react';
import '@testing-library/jest-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { FilterPanel, KEYWORD_DEBOUNCE_MS } from './FilterPanel';
import { defaultFilters } from '../lib/filterState';

// Validates: Requirements 3.2, 3.3, 3.4

const base = { ...defaultFilters, tags: [] };

function setup(filters = base, props = {}) {
  const onChange = jest.fn();
  const utils = render(<FilterPanel filters={filters} onChange={onChange} {...props} />);
  return { onChange, ...utils };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('keyword change is debounced by 300 ms and emits once with page reset', () => {
  const { onChange } = setup({ ...base, page: 4 });
  const input = screen.getByLabelText('Keyword');
  fireEvent.change(input, { target: { value: 'a' } });
  act(() => { jest.advanceTimersByTime(KEYWORD_DEBOUNCE_MS - 50); });
  fireEvent.change(input, { target: { value: 'ab' } });
  act(() => { jest.advanceTimersByTime(KEYWORD_DEBOUNCE_MS - 1); });
  expect(onChange).not.toHaveBeenCalled();
  act(() => { jest.advanceTimersByTime(1); });
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ keyword: 'ab', page: 1 }));
});

test('non-keyword inputs emit immediately and reset page to 1', () => {
  const { onChange } = setup({ ...base, page: 3 });
  fireEvent.change(screen.getByLabelText('Tag match'), { target: { value: 'all' } });
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ tagMode: 'all', page: 1 }));
  fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'title:asc' } });
  expect(onChange).toHaveBeenLastCalledWith(
    expect.objectContaining({ sortBy: 'title', sortDir: 'asc', page: 1 }));
  fireEvent.change(screen.getByLabelText('From'), { target: { value: '2024-01-02' } });
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2024-01-02', page: 1 }));
  fireEvent.change(screen.getByLabelText('Notes per page'), { target: { value: '20' } });
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ pageSize: 20, page: 1 }));
  expect(onChange).toHaveBeenCalledTimes(4);
});

test('clear resets inputs, cancels a pending keyword and emits defaults', () => {
  const { onChange } = setup({ ...base, keyword: 'hello', page: 2 });
  const input = screen.getByLabelText('Keyword');
  fireEvent.change(input, { target: { value: 'hello world' } });
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(input).toHaveValue('');
  act(() => { jest.advanceTimersByTime(KEYWORD_DEBOUNCE_MS * 2); });
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith({ ...defaultFilters, tags: [] });
});

test('clear uses onClear when provided and is disabled with no active filters', () => {
  const onClear = jest.fn();
  const { onChange, unmount } = setup({ ...base, keyword: 'x' }, { onClear });
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(onClear).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
  unmount();
  setup();
  expect(screen.getByRole('button', { name: 'Clear filters' })).toBeDisabled();
});

test('shows the number of active filters', () => {
  setup({ ...base, keyword: 'x', tags: ['a'] });
  expect(screen.getByLabelText('2 active filters')).toHaveTextContent('2');
});
