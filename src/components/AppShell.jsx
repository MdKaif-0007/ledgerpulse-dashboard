import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Building2,
  Calculator,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  FileText,
  HelpCircle,
  Home,
  Info,
  Landmark,
  Menu,
  Pin,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Settings,
  Terminal,
  X,
} from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { SELLER_PROFILE } from '../utils/gstEngine';
import { CommandPalette } from './CommandPalette';
import { ToastContainer } from './ToastContainer';

const PRIMARY_NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/invoices', label: 'Invoices', icon: FileText, end: true },
  { to: '/invoices/new', label: 'New Invoice', icon: FilePlus2, end: true },
  { to: '/clients', label: 'Clients', icon: Building2, end: true },
  { to: '/tax-summary', label: 'GST Summary', icon: Calculator, end: true },
];

export function AppShell({ children }) {
  const navigate = useNavigate();
  const { invoices, resetDemoData } = useLedger();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const pendingGPrefix = useRef(false);
  const gTimer = useRef(null);

  const overdueCount = useMemo(
    () => invoices.filter((inv) => inv.status === 'overdue').length,
    [invoices]
  );

  const paidRatio = useMemo(() => {
    const active = invoices.filter((i) => i.status !== 'draft');
    if (active.length === 0) return 0;
    const paid = active.filter((i) => i.status === 'paid').length;
    return Math.round((paid / active.length) * 100);
  }, [invoices]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (paletteOpen) return;

      const target = e.target;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();

      if (pendingGPrefix.current) {
        pendingGPrefix.current = false;
        clearTimeout(gTimer.current);
        if (key === 'i') {
          e.preventDefault();
          navigate('/invoices');
          return;
        }
        if (key === 'c') {
          e.preventDefault();
          navigate('/clients');
          return;
        }
        if (key === 'o') {
          e.preventDefault();
          navigate('/');
          return;
        }
        if (key === 't') {
          e.preventDefault();
          navigate('/tax-summary');
          return;
        }
      }

      if (key === 'g') {
        pendingGPrefix.current = true;
        clearTimeout(gTimer.current);
        gTimer.current = setTimeout(() => {
          pendingGPrefix.current = false;
        }, 900);
        return;
      }

      if (key === 'n') {
        e.preventDefault();
        navigate('/invoices/new');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      clearTimeout(gTimer.current);
    };
  }, [navigate, paletteOpen]);

  return (
    <div className="app-shell-root flex h-screen flex-col overflow-hidden bg-white text-[#1a2c44]">
      {/* Stripe Deep Navy Sandbox Top Bar */}
      <div className="no-print shrink-0 bg-[#0a2540] px-4 py-1.5 text-white">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13px] font-medium">
            <span>Sandbox</span>
            <Info className="h-3.5 w-3.5 text-slate-300" />
            <span className="rounded bg-white/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-slate-100">
              TEST MODE
            </span>
          </div>

          <p className="hidden text-center text-[13px] text-slate-100 md:block">
            Live Interactive Sandbox: Create a GST invoice, simulate a payment, or export a tax report.
          </p>

          <button
            type="button"
            onClick={resetDemoData}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#533afd] px-3 py-1 text-[12px] font-semibold text-white transition duration-150 hover:bg-[#675dff]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset Demo Data
          </button>
        </div>
      </div>

      {/* Fixed Shell Body */}
      <div className="app-shell-body mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 overflow-hidden">
        {/* Mobile Sidebar Backdrop */}
        {mobileOpen && (
          <div
            className="no-print fixed inset-0 z-40 bg-black/40 lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Fixed Left Sidebar (zero scroll-flicker) */}
        <aside
          className={`no-print fixed inset-y-0 left-0 z-40 flex h-full shrink-0 flex-col border-r border-[#e3e8ee] bg-white lg:static lg:translate-x-0 ${
            collapsed ? 'lg:w-[68px]' : 'lg:w-[228px]'
          } ${mobileOpen ? 'w-[228px] translate-x-0' : '-translate-x-full'}`}
        >
          {/* Account Switcher Row */}
          <div className="flex h-14 shrink-0 items-center justify-between px-3.5">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="flex min-w-0 items-center gap-2.5 rounded-[6px] px-1 py-1 text-left transition hover:bg-[#f4f7fa]"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[#d4dee9] bg-[#f4f7fa] text-[12px] font-semibold text-[#1a2c44]">
                LP
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="truncate text-[13px] font-semibold text-[#1a2c44]">LedgerPulse</span>
                    <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#87909f]" />
                  </div>
                  <p className="truncate font-mono text-[11px] text-[#3c4f69]">
                    {SELLER_PROFILE.gstin}
                  </p>
                </div>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden rounded-[6px] p-1 text-[#87909f] hover:bg-[#f4f7fa] hover:text-[#1a2c44] lg:inline-flex"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="rounded-[6px] p-1 text-[#87909f] hover:bg-[#f4f7fa] lg:hidden"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-2.5 py-2 space-y-5">
            {/* Primary Navigation */}
            <nav aria-label="Primary navigation" className="space-y-0.5">
              {PRIMARY_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-[6px] px-2.5 py-1.5 text-[14px] leading-5 transition-colors duration-150 ${
                        isActive
                          ? 'bg-[#f5f4ff] font-medium text-[#533afd]'
                          : 'font-normal text-[#1a2c44] hover:bg-[#f4f7fa]'
                      }`
                    }
                    title={collapsed ? item.label : undefined}
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-[#533afd]' : 'text-[#3c4f69]'
                          }`}
                        />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </nav>

            {/* Shortcuts Section */}
            {!collapsed && (
              <nav aria-label="Pinned shortcuts" className="space-y-1">
                <p className="px-2.5 text-[12px] font-medium text-[#87909f]">Shortcuts</p>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/invoices?invoiceId=inv-014');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[6px] px-2.5 py-1.5 text-left text-[13px] text-[#1a2c44] transition-colors hover:bg-[#f4f7fa]"
                >
                  <Pin className="h-3.5 w-3.5 shrink-0 text-[#87909f]" />
                  <span className="truncate">LP-2026-014 (Overdue)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/invoices/new');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[6px] px-2.5 py-1.5 text-left text-[13px] text-[#1a2c44] transition-colors hover:bg-[#f4f7fa]"
                >
                  <Pin className="h-3.5 w-3.5 shrink-0 text-[#87909f]" />
                  <span className="truncate">New Tax Invoice</span>
                </button>
              </nav>
            )}

            {/* Products / Modules Section */}
            {!collapsed && (
              <nav aria-label="GST modules" className="space-y-1">
                <p className="px-2.5 text-[12px] font-medium text-[#87909f]">Products</p>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/');
                  }}
                  className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-1.5 text-left text-[13px] text-[#1a2c44] transition-colors hover:bg-[#f4f7fa]"
                >
                  <span className="flex items-center gap-2.5">
                    <Landmark className="h-3.5 w-3.5 text-[#3c4f69]" />
                    <span>Treasury</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/invoices');
                  }}
                  className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-1.5 text-left text-[13px] text-[#1a2c44] transition-colors hover:bg-[#f4f7fa]"
                >
                  <span className="flex items-center gap-2.5">
                    <Receipt className="h-3.5 w-3.5 text-[#3c4f69]" />
                    <span>Billing & Links</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate('/tax-summary');
                  }}
                  className="flex w-full items-center justify-between rounded-[6px] px-2.5 py-1.5 text-left text-[13px] text-[#1a2c44] transition-colors hover:bg-[#f4f7fa]"
                >
                  <span className="flex items-center gap-2.5">
                    <Calculator className="h-3.5 w-3.5 text-[#3c4f69]" />
                    <span>GST Reporting</span>
                  </span>
                </button>
              </nav>
            )}
          </div>

          {/* Sidebar Bottom Command Trigger */}
          <div className="shrink-0 border-t border-[#e3e8ee] px-3 py-2.5">
            {!collapsed ? (
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="flex w-full items-center justify-between rounded-[6px] px-1.5 py-1 text-left text-[12px] text-[#3c4f69] hover:bg-[#f4f7fa]"
              >
                <span className="flex items-center gap-2 font-medium">
                  <Terminal className="h-3.5 w-3.5 text-[#3c4f69]" />
                  <span>Command & Keys</span>
                </span>
                <kbd className="rounded bg-[#f4f7fa] px-1.5 py-0.5 font-mono text-[10px] text-[#3c4f69] ring-1 ring-[#d4dee9]">
                  ⌘K
                </kbd>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="mx-auto flex h-7 w-7 items-center justify-center rounded-[6px] text-[#3c4f69] hover:bg-[#f4f7fa]"
                title="Command Palette (Cmd/Ctrl + K)"
              >
                <Terminal className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </aside>

        {/* Main Content Column (Header fixed + Main scrolls independently) */}
        <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden bg-white">
          <header className="no-print flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#e3e8ee]/70 bg-white px-4 sm:px-8">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="rounded-[6px] p-1.5 text-[#3c4f69] ring-1 ring-[#d4dee9] hover:bg-[#f4f7fa] lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="flex w-full max-w-[340px] items-center justify-between gap-2 rounded-[6px] bg-[#f4f7fa] px-3 py-1.5 text-[13px] text-[#3c4f69] transition duration-150 hover:ring-1 hover:ring-[#d4dee9]"
              >
                <span className="flex items-center gap-2 truncate">
                  <Search className="h-3.5 w-3.5 shrink-0 text-[#3c4f69]" />
                  <span className="truncate">Search</span>
                </span>
                <kbd className="hidden rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#3c4f69] ring-1 ring-[#d4dee9] sm:inline-block">
                  ⌘K
                </kbd>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="hidden h-7 w-7 items-center justify-center rounded-full text-[#3c4f69] transition hover:bg-[#f4f7fa] sm:inline-flex"
                aria-label="Open keyboard shortcuts and search"
                title="Shortcuts & Search (Cmd/Ctrl + K)"
              >
                <HelpCircle className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/invoices')}
                className="relative inline-flex h-7 w-7 items-center justify-center rounded-full text-[#3c4f69] transition hover:bg-[#f4f7fa]"
                aria-label={`${overdueCount} overdue invoice notifications`}
                title="View invoices & overdue alerts"
              >
                <Bell className="h-4 w-4" />
                {overdueCount > 0 && (
                  <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#533afd] ring-2 ring-white" />
                )}
              </button>

              <button
                type="button"
                onClick={() => navigate('/tax-summary')}
                className="hidden h-7 w-7 items-center justify-center rounded-full text-[#3c4f69] transition hover:bg-[#f4f7fa] sm:inline-flex"
                aria-label="GST tax summary settings"
                title="GST Liability Summary"
              >
                <Settings className="h-4 w-4" />
              </button>

              {/* Signature Stripe Circular Blurple + Button */}
              <button
                type="button"
                onClick={() => navigate('/invoices/new')}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#533afd] text-white transition duration-150 hover:bg-[#675dff]"
                aria-label="Create new tax invoice"
                title="New Tax Invoice (N)"
              >
                <Plus className="h-4 w-4" />
              </button>

              {/* Stripe-style Collection Progress Pill */}
              <button
                type="button"
                onClick={() => navigate('/invoices')}
                className="hidden items-center gap-2 rounded-full bg-[#f4f7fa] py-1 pl-3 pr-2 text-[12px] font-medium text-[#1a2c44] ring-1 ring-[#d4dee9]/70 transition hover:bg-[#ebeff5] sm:inline-flex"
                title="Settlement completion rate across issued invoices"
              >
                <span>Settlements</span>
                <span className="tabular-nums text-[#533afd]">{paidRatio}%</span>
              </button>
            </div>
          </header>

          <main className="app-shell-main flex-1 overflow-y-auto overscroll-contain px-4 pb-10 pt-2 sm:px-8">
            {children}
          </main>
        </div>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <ToastContainer />
    </div>
  );
}
