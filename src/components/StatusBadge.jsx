import React from 'react';

const STATUS_STYLES = {
  paid: {
    bg: 'bg-emerald-50 text-emerald-800 ring-emerald-200/90',
    dot: 'bg-emerald-500',
    label: 'Paid',
  },
  pending: {
    bg: 'bg-amber-50 text-amber-800 ring-amber-200/90',
    dot: 'bg-amber-500',
    label: 'Pending',
  },
  overdue: {
    bg: 'bg-rose-50 text-rose-800 ring-rose-200/90',
    dot: 'bg-rose-500',
    label: 'Overdue',
  },
  draft: {
    bg: 'bg-[#f4f7fa] text-[#3c4f69] ring-[#d4dee9]',
    dot: 'bg-[#87909f]',
    label: 'Draft',
  },
};

export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.draft;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium tracking-tight ring-1 ${style.bg}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {style.label}
    </span>
  );
}

export function TaxTypeBadge({ taxType }) {
  const isIntra = taxType === 'CGST_SGST';
  return (
    <span
      className={`inline-flex items-center rounded-[4px] px-1.5 py-0.5 font-mono text-[10px] font-medium ring-1 ${isIntra
          ? 'bg-[#f5f4ff] text-[#533afd] ring-[#533afd]/25'
          : 'bg-[#f4f7fa] text-[#1a2c44] ring-[#d4dee9]'
        }`}
    >
      {isIntra ? 'CGST + SGST' : 'IGST'}
    </span>
  );
}
