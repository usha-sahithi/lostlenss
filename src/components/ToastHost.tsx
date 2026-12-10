import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AnimatePresence } from 'framer-motion';
import { Toast } from './ui';

type ToastKind = 'success' | 'error' | 'info';

interface ToastState {
  showToast: (message: string, kind?: ToastKind) => void;
}

const ToastContext = createContext<ToastState | null>(null);

function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; kind: ToastKind; key: number } | null>(null);

  const showToast = useCallback((message: string, kind: ToastKind = 'success') => {
    setToast({ message, kind, key: Date.now() });
    window.setTimeout(() => setToast(null), 3800);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <AnimatePresence>
        {toast && <Toast key={toast.key} message={toast.message} kind={toast.kind} />}
      </AnimatePresence>
    </ToastContext.Provider>
  );
}

function useToast(): ToastState {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

export { ToastProvider, useToast };
