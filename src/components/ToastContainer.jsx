import React from 'react';
import { CheckCircle2, Info, X } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';

export function ToastContainer() {
  const { toasts, dismissToast } = useLedger();

  if (toasts.length === 0) return null;

  return (
    <div className="no-print fixed bottom-10 right-5 z-50 flex w-full max-w-sm flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="pointer-events-auto flex items-start gap-3 rounded-[8px] bg-white p-3.5 shadow-lg ring-1 ring-[#d4dee9] transition-all duration-150"
        >
          <div className="mt-0.5 shrink-0">
            {toast.tone === 'info' ? (
              <Info className="h-4 w-4 text-[#533afd]" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-[#1a2c44]">{toast.title}</p>
            {toast.description && (
              <p className="mt-0.5 text-[12px] leading-relaxed text-[#3c4f69]">{toast.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="rounded-[4px] p-0.5 text-[#3c4f69] hover:bg-[#f4f7fa] hover:text-[#1a2c44]"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
