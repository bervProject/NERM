import React from 'react';
import '@testing-library/jest-dom';
import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider, useToast } from './Toasts';

// Validates: Requirements 7.1, 9.5
function Trigger() {
  const { success, error } = useToast();
  return (
    <>
      <button onClick={() => success('Saved!')}>ok</button>
      <button onClick={() => error('Failed!')}>bad</button>
    </>
  );
}

const setup = () => render(<ToastProvider><Trigger /></ToastProvider>);

test('toast container is a polite live region', () => {
  setup();
  expect(screen.getByTestId('toast-container')).toHaveAttribute('aria-live', 'polite');
});

test('success toast renders inside the live region with status role', async () => {
  setup();
  await userEvent.click(screen.getByText('ok'));
  const msg = screen.getByRole('status');
  expect(msg).toHaveTextContent('Saved!');
  expect(screen.getByTestId('toast-container')).toContainElement(msg);
});

test('error toast uses alert role and can be dismissed', async () => {
  setup();
  await userEvent.click(screen.getByText('bad'));
  expect(screen.getByText('Failed!')).toHaveAttribute('role', 'alert');
  await userEvent.click(screen.getByLabelText('Dismiss'));
  expect(screen.queryByText('Failed!')).not.toBeInTheDocument();
});

test('toast auto-dismisses after timeout', () => {
  jest.useFakeTimers();
  try {
    setup();
    act(() => { screen.getByText('ok').click(); });
    expect(screen.getByRole('status')).toBeInTheDocument();
    act(() => { jest.advanceTimersByTime(5000); });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  } finally {
    jest.useRealTimers();
  }
});

