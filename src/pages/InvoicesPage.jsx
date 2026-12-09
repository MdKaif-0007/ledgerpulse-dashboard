import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDownUp, ArrowUpDown, FilePlus2, Search } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { formatDate, formatINR, round2 } from '../utils/formatters';
import { StatusBadge, TaxTypeBadge } from '../components/StatusBadge';
import { InvoiceDetailDrawer } from '../components/InvoiceDetailDrawer';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'paid', label: 'Paid' },
  { key: 'pending', label: 'Pending' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'draft', label: 'Draft' },
];

export function InvoicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { invoices } = useLedger();

  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('dueDate');
  const [sortDir, setSortDir] = useState('desc');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState(() => searchParams.get('invoiceId') || null);

  useEffect(() => {
    const paramId = searchParams.get('invoiceId');
    if (paramId) {
      setSelectedInvoiceId(paramId);
    }
  }, [searchParams]);

  const counts = useMemo(() => {
    const map = { all: invoices.length, paid: 0, pending: 0, overdue: 0, draft: 0 };
    invoices.forEach((inv) => {
      if (map[inv.status] !== undefined) map[inv.status] += 1;
    });
    return map;
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices
      .filter((inv) => {
        if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
        if (!q) return true;
        return (
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.clientName.toLowerCase().includes(q) ||
          (inv.clientGstin || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortBy === 'grandTotal') {
          cmp = a.grandTotal - b.grandTotal;
        } else {
          cmp = String(a.dueDate || '').localeCompare(String(b.dueDate || ''));
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [invoices, statusFilter, search, sortBy, sortDir]);

  const selectedInvoice = useMemo(
    () => invoices.find((inv) => inv.id === selectedInvoiceId) || null,
    [invoices, selectedInvoiceId]
  );

  const openDrawer = (id) => {
    setSelectedInvoiceId(id);
    setSearchParams({ invoiceId: id }, { replace: true });
  };

  const closeDrawer = () => {
    setSelectedInvoiceId(null);
    setSearchParams({}, { replace: true });
  };

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('desc');
    }
  };

  return (
    <div className="space-y-5 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold leading-[34px] tracking-tight text-[#1a2c44]">Invoices</h1>
          <p className="mt-1 text-[13px] text-[#3c4f69]">
            Inspect payment audit timelines, copy payment links, or simulate customer settlements.
          </p>
        </div>

        <Link
          to="/invoices/new"
          className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#533afd] px-3.5 py-2 text-[13px] font-semibold text-white transition duration-150 hover:bg-[#675dff]"
        >
          <FilePlus2 className="h-3.5 w-3.5" />
          New tax invoice
        </Link>
      </div>

      {/* Filter Tabs + Search + Sort Controls */}
      <div className="stripe-card flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="flex flex-wrap items-center gap-1">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1.5 text-[13px] font-medium transition duration-150 ${
                  active
                    ? 'bg-[#f5f4ff] text-[#533afd] ring-1 ring-[#533afd]/25'
                    : 'text-[#3c4f69] hover:bg-[#f4f7fa] hover:text-[#1a2c44]'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`tabular-nums rounded-full px-1.5 py-0.2 text-[11px] ${
                    active ? 'bg-white text-[#533afd]' : 'bg-[#f4f7fa] text-[#3c4f69]'
                  }`}
                >
                  {counts[tab.key]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#3c4f69]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter invoice # or client..."
              aria-label="Filter invoices"
              className="w-56 rounded-[6px] bg-[#f4f7fa] py-1.5 pl-8 pr-3 text-[13px] text-[#1a2c44] placeholder:text-[#87909f] ring-1 ring-[#d4dee9] focus:bg-white focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => toggleSort('dueDate')}
            className={`inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1.5 text-[12px] font-medium ring-1 transition duration-150 ${
              sortBy === 'dueDate'
                ? 'bg-[#f5f4ff] text-[#533afd] ring-[#533afd]/30'
                : 'bg-white text-[#3c4f69] ring-[#d4dee9] hover:bg-[#f4f7fa]'
            }`}
          >
            {sortBy === 'dueDate' ? <ArrowDownUp className="h-3.5 w-3.5" /> : <ArrowUpDown className="h-3.5 w-3.5" />}
            Due Date {sortBy === 'dueDate' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
          </button>

          <button
            type="button"
            onClick={() => toggleSort('grandTotal')}
            className={`inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1.5 text-[12px] font-medium ring-1 transition duration-150 ${
              sortBy === 'grandTotal'
                ? 'bg-[#f5f4ff] text-[#533afd] ring-[#533afd]/30'
                : 'bg-white text-[#3c4f69] ring-[#d4dee9] hover:bg-[#f4f7fa]'
            }`}
          >
            {sortBy === 'grandTotal' ? (
              <ArrowDownUp className="h-3.5 w-3.5" />
            ) : (
              <ArrowUpDown className="h-3.5 w-3.5" />
            )}
            Grand Total {sortBy === 'grandTotal' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
          </button>
        </div>
      </div>

      {/* Invoices Data Table */}
      <div className="stripe-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#e3e8ee] bg-[#f4f7fa] text-[11px] font-semibold uppercase tracking-wider text-[#3c4f69]">
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Client & GSTIN</th>
                <th className="px-4 py-3">Tax Regime</th>
                <th className="px-4 py-3">Issue Date</th>
                <th className="px-4 py-3">Due Date</th>
                <th className="px-4 py-3 text-right">Taxable</th>
                <th className="px-4 py-3 text-right">GST</th>
                <th className="px-4 py-3 text-right">Grand Total</th>
                <th className="px-4 py-3 text-right">Balance Due</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8ee]">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-[13px] text-[#3c4f69]">
                    No invoices match the current filters.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => {
                  const balanceDue = round2(Math.max(0, inv.grandTotal - inv.amountPaid));
                  const isSelected = selectedInvoice?.id === inv.id;

                  return (
                    <tr
                      key={inv.id}
                      onClick={() => openDrawer(inv.id)}
                      className={`cursor-pointer transition duration-150 ${
                        isSelected ? 'bg-[#f5f4ff]' : 'hover:bg-[#f4f7fa]/80'
                      }`}
                    >
                      <td className="px-4 py-3 font-mono font-semibold text-[#533afd]">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#1a2c44]">{inv.clientName}</div>
                        <div className="font-mono text-[11px] text-[#3c4f69]">{inv.clientGstin}</div>
                      </td>
                      <td className="px-4 py-3">
                        <TaxTypeBadge taxType={inv.taxType} />
                      </td>
                      <td className="px-4 py-3 tabular-nums text-[#3c4f69]">{formatDate(inv.issueDate)}</td>
                      <td className="px-4 py-3 tabular-nums text-[#3c4f69]">{formatDate(inv.dueDate)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#1a2c44]">
                        {formatINR(inv.subtotal)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums text-[#3c4f69]">
                        {formatINR(inv.taxAmount)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-[#1a2c44]">
                        {formatINR(inv.grandTotal)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right tabular-nums font-medium ${
                          balanceDue > 0 && inv.status !== 'draft' ? 'text-rose-700' : 'text-[#3c4f69]'
                        }`}
                      >
                        {inv.status === 'draft' ? '-' : formatINR(balanceDue)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={inv.status} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <InvoiceDetailDrawer invoice={selectedInvoice} onClose={closeDrawer} />
    </div>
  );
}
