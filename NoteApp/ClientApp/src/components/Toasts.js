import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Toast, ToastBody } from 'reactstrap';

const ToastContext = createContext(null);

const DEFAULT_DURATION = 5000;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);
  const timers = useRef({});

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current[id]);
    delete timers.current[id];
    setToasts((current) => current.filter((t) => t.id !== id));
  }, []);

  const show = useCallback((message, type = 'success') => {
    const id = nextId.current++;
    setToasts((current) => [...current, { id, message, type }]);
    timers.current[id] = setTimeout(() => dismiss(id), DEFAULT_DURATION);
    return id;
  }, [dismiss]);

  useEffect(() => () => {
    Object.values(timers.current).forEach(clearTimeout);
    timers.current = {};
  }, []);

  const api = useMemo(() => ({
    showToast: show,
    success: (message) => show(message, 'success'),
    error: (message) => show(message, 'danger'),
    dismiss
  }), [show, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="position-fixed top-0 end-0 p-3"
        style={{ zIndex: 1080 }}
        aria-live="polite"
        aria-atomic="false"
        data-testid="toast-container"
      >
        {toasts.map((t) => (
          <Toast key={t.id} className="mb-2">
            <ToastBody className={`d-flex justify-content-between align-items-start text-${t.type}`}>
              <span role={t.type === 'danger' ? 'alert' : 'status'}>{t.message}</span>
              <button
                type="button"
                className="btn-close ms-2"
                aria-label="Dismiss"
                onClick={() => dismiss(t.id)}
              />
            </ToastBody>
          </Toast>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
