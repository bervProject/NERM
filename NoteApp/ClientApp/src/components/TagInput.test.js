import React, { useState } from 'react';
import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TagInput } from './TagInput';

// Validates: Requirements 8.1, 8.2
function Harness({ initial = [], suggestions = [], spy }) {
  const [tags, setTags] = useState(initial);
  return (
    <TagInput
      id="tags"
      value={tags}
      suggestions={suggestions}
      onChange={(n) => { spy && spy(n); setTags(n); }}
    />
  );
}

test('Enter adds a typed tag and clears the input', async () => {
  render(<Harness />);
  const input = screen.getByPlaceholderText(/type a tag/i);
  await userEvent.type(input, 'work{Enter}');
  expect(screen.getByLabelText('Remove tag work')).toBeInTheDocument();
  expect(input).toHaveValue('');
});

test('duplicate tag is ignored', async () => {
  const spy = jest.fn();
  render(<Harness initial={['work']} spy={spy} />);
  await userEvent.type(screen.getByPlaceholderText(/type a tag/i), 'work{Enter}');
  expect(spy).not.toHaveBeenCalled();
  expect(screen.getAllByLabelText(/Remove tag/)).toHaveLength(1);
});

test('remove button removes the tag', async () => {
  render(<Harness initial={['a', 'b']} />);
  await userEvent.click(screen.getByLabelText('Remove tag a'));
  expect(screen.queryByLabelText('Remove tag a')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Remove tag b')).toBeInTheDocument();
});

test('suggestions populate datalist, excluding selected tags', () => {
  const { container } = render(<Harness initial={['a']} suggestions={['a', 'b', 'c']} />);
  const values = [...container.querySelectorAll('datalist option')].map((o) => o.value);
  expect(values).toEqual(['b', 'c']);
  expect(screen.getByPlaceholderText(/type a tag/i)).toHaveAttribute('list', 'tags-suggestions');
});
