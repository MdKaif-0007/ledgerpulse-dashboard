import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Calculator,
  FilePlus2,
  FileText,
  Home,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { formatINR } from '../utils/formatters';
import { StatusBadge } from './StatusBadge';

export function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const { invoices, clients, resetDemoData } = useLedger();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();

    const quickActions = [
      {
        id: 'act-new-invoice',
        group: 'Actions',
        title: 'New Tax Invoice',
        subtitle: 'Open split-screen GST invoice generator',
        shortcut: 'N',
        icon: FilePlus2,
        onSelect: () => navigate('/invoices/new'),
      },
      {
        id: 'act-reset-demo',
        group: 'Actions',
        title: 'Reset Demo Data',
        subtitle: 'Restore pre-seeded clients, invoices, and expenses',
        icon: RotateCcw,
        onSelect: () => resetDemoData(),
      },
    ];

    const routes = [
      {
        id: 'nav-overview',
        group: 'Navigation',
        title: 'Home Overview',
        subtitle: 'Today volume, balances, payouts & cashflow analytics',
        shortcut: 'G O',
        icon: Home,
        onSelect: () => navigate('/'),
      },
      {
        id: 'nav-invoices',
        group: 'Navigation',
        title: 'Invoices Ledger',
        subtitle: 'Filter invoices, inspect timelines, simulate payments',
        shortcut: 'G I',
        icon: FileText,
        onSelect: () => navigate('/invoices'),
      },
      {
        id: 'nav-clients',
        group: 'Navigation',
        title: 'Clients Directory',
        subtitle: 'GSTIN registry, payment delays & client billing',
        shortcut: 'G C',
        icon: Building2,
        onSelect: () => navigate('/clients'),
      },
      {
        id: 'nav-tax',
        group: 'Navigation',
        title: 'GST Liability Summary',
        subtitle: 'Monthly CGST/SGST/IGST, Input Tax Credit & CSV export',
        shortcut: 'G T',
        icon: Calculator,
        onSelect: () => navigate('/tax-summary'),
      },
    ];

    const invoiceItems = invoices.map((inv) => ({
      id: `inv-${inv.id}`,
      group: 'Invoices',
      title: inv.invoiceNumber,
      subtitle: `${inv.clientName} • ${inv.clientGstin}`,
      meta: formatINR(inv.grandTotal),
      status: inv.status,
      searchText: `${inv.invoiceNumber} ${inv.clientName} ${inv.clientGstin} ${inv.status}`.toLowerCase(),
      icon: FileText,
      onSelect: () => navigate(`/invoices?invoiceId=${inv.id}`),
    }));

    const clientItems = clients.map((cli) => ({
      id: `cli-${cli.id}`,
      group: 'Clients (by Name or GSTIN)',
      title: cli.companyName,
      subtitle: `${cli.gstin} • ${cli.stateCode} (${cli.stateName})`,
      meta: `Billed ${formatINR(cli.totalBilled, { whole: true })}`,
      searchText: `${cli.companyName} ${cli.gstin} ${cli.stateName} ${cli.contactName}`.toLowerCase(),
      icon: Building2,
      onSelect: () => navigate(`/clients?highlight=${cli.id}`),
    }));

    const all = [...quickActions, ...routes, ...invoiceItems, ...clientItems];
    if (!q) {
      return [...quickActions, ...routes, ...invoiceItems.slice(0, 5), ...clientItems.slice(0, 4)];
    }
    return all
      .filter((item) => {
        const hay = item.searchText || `${item.title} ${item.subtitle}`.toLowerCase();
        return hay.includes(q);
      })
      .slice(0, 14);
  }, [query, invoices, clients, navigate, resetDemoData]);

  useEffect(() => {
    if (activeIndex >= items.length) {
      setActiveIndex(0);
    }
  }, [items.length, activeIndex]);

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].onSelect();
      onClose();
    }
  };

  if (!open) return null;

  let lastGroup = null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[12vh] backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-[8px] bg-white shadow-2xl ring-1 ring-[#d4dee9]"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b border-[#e3e8ee] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[#3c4f69]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Jump to invoice (LP-2026-014), search GSTIN, or trigger an action..."
            className="w-full bg-transparent text-[14px] text-[#1a2c44] placeholder:text-[#87909f] focus:outline-none"
          />
          <kbd className="rounded bg-[#f4f7fa] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#3c4f69] ring-1 ring-[#d4dee9]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2">
          {items.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[#3c4f69]">
              No matching invoices, clients, GSTINs, or commands for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const showHeader = item.group !== lastGroup;
              lastGroup = item.group;
              const isActive = idx === activeIndex;

              return (
                <React.Fragment key={item.id}>
                  {showHeader && (
                    <div className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-[#3c4f69]">
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      item.onSelect();
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-[6px] px-2.5 py-2 text-left transition duration-100 ${
                      isActive ? 'bg-[#f5f4ff] text-[#1a2c44]' : 'text-[#1a2c44] hover:bg-[#f4f7fa]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] ring-1 ${
                          isActive
                            ? 'bg-white text-[#533afd] ring-[#533afd]'
                            : 'bg-[#f4f7fa] text-[#3c4f69] ring-[#d4dee9]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[13px] font-semibold text-[#1a2c44]">
                            {item.title}
                          </span>
                          {item.status && <StatusBadge status={item.status} />}
                        </div>
                        <p className="truncate font-mono text-[11px] text-[#3c4f69]">{item.subtitle}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {item.meta && (
                        <span className="tabular-nums text-[12px] font-medium text-[#1a2c44]">
                          {item.meta}
                        </span>
                      )}
                      {item.shortcut && (
                        <kbd className="rounded bg-[#f4f7fa] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#3c4f69] ring-1 ring-[#d4dee9]">
                          {item.shortcut}
                        </kbd>
                      )}
                      {isActive && <ArrowRight className="h-3.5 w-3.5 text-[#533afd]" />}
                    </div>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#e3e8ee] bg-[#f4f7fa] px-4 py-2 text-[11px] text-[#3c4f69]">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] ring-1 ring-[#d4dee9]">↑↓</kbd> Navigate
            </span>
            <span>
              <kbd className="rounded bg-white px-1 py-0.5 font-mono text-[10px] ring-1 ring-[#d4dee9]">↵</kbd> Open
            </span>
          </div>
          <span className="font-mono text-[10px] font-medium text-[#533afd]">LedgerPulse Sandbox</span>
        </div>
      </div>
    </div>
  );
}
