import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import {
  Bell,
  Check,
  CheckCircle2,
  Copy,
  CopyPlus,
  CreditCard,
  Printer,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { formatDate, formatDateTime, formatINR, round2 } from '../utils/formatters';
import { getTaxSplitForInvoice } from '../utils/gstEngine';
import { InvoiceA4Preview } from './InvoiceA4Preview';
import { StatusBadge, TaxTypeBadge } from './StatusBadge';

export function InvoiceDetailDrawer({ invoice, onClose }) {
  const navigate = useNavigate();
  const { clients, recordPayment, sendReminder, promoteDraftToPending, showToast } = useLedger();

  const [partialAmount, setPartialAmount] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const printRef = useRef(null);

  useEffect(() => {
    if (invoice) {
      const rem = round2(Math.max(0, invoice.grandTotal - invoice.amountPaid));
      setPartialAmount(rem > 0 ? String(Math.min(rem, Math.round(rem / 2) || rem)) : '');
    }
  }, [invoice]);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: invoice?.invoiceNumber || 'LedgerPulse-Receipt',
    pageStyle: `
      @page { size: A4; margin: 12mm; }
      @media print {
        body { background: #ffffff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      }
    `,
  });

  if (!invoice) return null;

  const client = clients.find((c) => c.id === invoice.clientId);
  const remaining = round2(Math.max(0, invoice.grandTotal - invoice.amountPaid));
  const taxSplit = getTaxSplitForInvoice(invoice);
  const paymentLink = `https://pay.ledgerpulse.in/i/${invoice.invoiceNumber.toLowerCase()}`;

  const handleCopyPaymentLink = async () => {
    try {
      await navigator.clipboard.writeText(paymentLink);
    } catch {
      // Clipboard might be restricted
    }
    setCopiedLink(true);
    showToast('Payment link copied', paymentLink, 'info');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handlePartialSubmit = (e) => {
    e.preventDefault();
    const numeric = Number(partialAmount);
    if (!numeric || numeric <= 0) return;
    recordPayment(invoice.id, numeric, 'Recorded Payment');
  };

  return (
    <>
      <div
        className="no-print fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
        onClick={onClose}
      >
        <div
          className="flex h-full w-full max-w-xl flex-col border-l border-[#d4dee9] bg-white shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Drawer Header */}
          <div className="flex items-start justify-between gap-3 border-b border-[#e3e8ee] px-6 py-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-mono text-[16px] font-bold text-[#1a2c44]">{invoice.invoiceNumber}</h2>
                <StatusBadge status={invoice.status} />
                <TaxTypeBadge taxType={invoice.taxType} />
              </div>
              <p className="mt-1 text-[13px] font-medium text-[#3c4f69]">
                {invoice.clientName} · <span className="font-mono">{invoice.clientGstin}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-[6px] p-1.5 text-[#3c4f69] hover:bg-[#f4f7fa] hover:text-[#1a2c44]"
              aria-label="Close invoice drawer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {/* Balance Summary Card */}
            <div className="rounded-[8px] bg-[#f4f7fa] p-4 ring-1 ring-[#d4dee9]">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <p className="text-[11px] font-medium text-[#3c4f69]">Grand Total</p>
                  <p className="mt-0.5 tabular-nums text-[14px] font-semibold text-[#1a2c44]">
                    {formatINR(invoice.grandTotal)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#3c4f69]">Collected</p>
                  <p className="mt-0.5 tabular-nums text-[14px] font-semibold text-emerald-700">
                    {formatINR(invoice.amountPaid)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-medium text-[#3c4f69]">Balance Due</p>
                  <p
                    className={`mt-0.5 tabular-nums text-[14px] font-bold ${
                      remaining > 0 ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {formatINR(remaining)}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#d4dee9] pt-3 text-[12px] text-[#3c4f69]">
                <span>
                  Issued <strong className="font-medium text-[#1a2c44]">{formatDate(invoice.issueDate)}</strong>
                </span>
                <span>
                  Due <strong className="font-medium text-[#1a2c44]">{formatDate(invoice.dueDate)}</strong>
                </span>
              </div>
            </div>

            {/* Payment Link & Customer Payment Simulation */}
            <div className="stripe-card p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-[13px] font-semibold text-[#1a2c44]">Payment Link & Simulation</p>
                <span className="font-mono text-[11px] text-[#3c4f69]">Sandbox Settlement</span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyPaymentLink}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[6px] bg-white px-3 py-2 text-[12px] font-medium text-[#1a2c44] ring-1 ring-[#d4dee9] transition duration-150 hover:bg-[#f4f7fa]"
                >
                  {copiedLink ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#3c4f69]" />
                  )}
                  {copiedLink ? 'Payment link copied' : 'Copy payment link'}
                </button>

                {invoice.status === 'draft' ? (
                  <button
                    type="button"
                    onClick={() => promoteDraftToPending(invoice.id)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[6px] bg-[#533afd] px-3 py-2 text-[12px] font-semibold text-white transition duration-150 hover:bg-[#675dff]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Issue to client
                  </button>
                ) : remaining > 0 ? (
                  <button
                    type="button"
                    onClick={() => recordPayment(invoice.id, remaining, 'Simulated Customer Payment')}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[6px] bg-[#533afd] px-3 py-2 text-[12px] font-semibold text-white transition duration-150 hover:bg-[#675dff]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Simulate customer payment
                  </button>
                ) : (
                  <div className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[6px] bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-800 ring-1 ring-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Settled in full
                  </div>
                )}
              </div>

              {remaining > 0 && invoice.status !== 'draft' && (
                <form
                  onSubmit={handlePartialSubmit}
                  className="flex flex-wrap items-center gap-2 border-t border-[#e3e8ee] pt-3"
                >
                  <div className="relative flex-1 min-w-[140px]">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[12px] text-[#3c4f69]">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="1"
                      max={remaining}
                      step="0.01"
                      value={partialAmount}
                      onChange={(e) => setPartialAmount(e.target.value)}
                      placeholder="Partial amount"
                      aria-label="Partial payment amount in INR"
                      className="w-full rounded-[6px] bg-white py-1.5 pl-6 pr-2.5 tabular-nums text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#f4f7fa] px-3 py-1.5 text-[12px] font-medium text-[#1a2c44] ring-1 ring-[#d4dee9] hover:bg-[#ebeff5]"
                  >
                    <CreditCard className="h-3.5 w-3.5 text-[#3c4f69]" />
                    Record partial
                  </button>
                  <button
                    type="button"
                    onClick={() => sendReminder(invoice.id)}
                    className="inline-flex items-center gap-1 rounded-[6px] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#3c4f69] ring-1 ring-[#d4dee9] hover:bg-[#f4f7fa]"
                    title="Send payment reminder"
                  >
                    <Bell className="h-3.5 w-3.5" />
                    Remind
                  </button>
                </form>
              )}
            </div>

            {/* Line Items & Tax Breakdown */}
            <div className="stripe-card overflow-hidden">
              <div className="border-b border-[#e3e8ee] px-4 py-2.5">
                <p className="text-[13px] font-semibold text-[#1a2c44]">Invoice line breakdown</p>
              </div>
              <div className="divide-y divide-[#e3e8ee] px-4">
                {(invoice.lineItems || []).map((item, idx) => {
                  const taxable = round2(item.qty * item.rate * (1 - (item.discount || 0) / 100));
                  return (
                    <div key={idx} className="flex items-start justify-between gap-3 py-2.5 text-[13px]">
                      <div className="min-w-0">
                        <p className="font-medium text-[#1a2c44]">{item.desc}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#3c4f69]">
                          HSN {item.hsn} · {item.qty} × {formatINR(item.rate)} · GST {item.gstRate}%
                        </p>
                      </div>
                      <span className="shrink-0 tabular-nums font-medium text-[#1a2c44]">
                        {formatINR(taxable)}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="space-y-1.5 border-t border-[#e3e8ee] bg-[#f4f7fa] px-4 py-3 text-[13px]">
                <div className="flex justify-between text-[#3c4f69]">
                  <span>Taxable Subtotal</span>
                  <span className="tabular-nums font-medium text-[#1a2c44]">{formatINR(invoice.subtotal)}</span>
                </div>
                {invoice.taxType === 'CGST_SGST' ? (
                  <>
                    <div className="flex justify-between text-[#3c4f69]">
                      <span>CGST</span>
                      <span className="tabular-nums">{formatINR(taxSplit.cgst)}</span>
                    </div>
                    <div className="flex justify-between text-[#3c4f69]">
                      <span>SGST</span>
                      <span className="tabular-nums">{formatINR(taxSplit.sgst)}</span>
                    </div>
                  </>
                ) : (
                  <div className="flex justify-between text-[#3c4f69]">
                    <span>IGST</span>
                    <span className="tabular-nums">{formatINR(taxSplit.igst)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#d4dee9] pt-1.5 font-semibold text-[#1a2c44]">
                  <span>Total Invoice Value</span>
                  <span className="tabular-nums">{formatINR(invoice.grandTotal)}</span>
                </div>
              </div>
            </div>

            {/* Stripe-Style Vertical Activity Feed */}
            <div>
              <p className="mb-3 text-[13px] font-semibold text-[#1a2c44]">Activity & Audit Timeline</p>
              <div className="relative ml-2 space-y-4 border-l border-[#d4dee9] pl-5">
                {(invoice.events || []).map((ev, idx) => {
                  const isSettled = ev.label.toLowerCase().includes('settled');
                  const isPartial = ev.label.toLowerCase().includes('partial');
                  const isReminder =
                    ev.label.toLowerCase().includes('reminder') ||
                    ev.label.toLowerCase().includes('overdue');

                  let dotClass = 'border-[#87909f] bg-white';
                  if (isSettled) dotClass = 'border-emerald-500 bg-emerald-500';
                  else if (isPartial) dotClass = 'border-[#533afd] bg-[#533afd]';
                  else if (isReminder) dotClass = 'border-amber-500 bg-amber-400';

                  return (
                    <div key={`${idx}-${ev.timestamp}`} className="relative">
                      <span
                        className={`absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full border-2 ${dotClass}`}
                      />
                      <p className="text-[13px] font-medium text-[#1a2c44]">{ev.label}</p>
                      <p className="mt-0.5 tabular-nums text-[11px] text-[#3c4f69]">
                        {formatDateTime(ev.timestamp)}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Drawer Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e3e8ee] bg-[#f4f7fa] px-6 py-3.5">
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate(`/invoices/new?duplicateId=${invoice.id}`);
              }}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-white px-3 py-1.5 text-[12px] font-medium text-[#1a2c44] ring-1 ring-[#d4dee9] hover:bg-[#f4f7fa]"
            >
              <CopyPlus className="h-3.5 w-3.5 text-[#3c4f69]" />
              Duplicate invoice
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#533afd] px-3.5 py-1.5 text-[12px] font-semibold text-white transition duration-150 hover:bg-[#675dff]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print / Download PDF
            </button>
          </div>
        </div>
      </div>

      <div
        style={{ position: 'fixed', left: '-9999px', top: 0, width: '794px', pointerEvents: 'none' }}
        aria-hidden="true"
      >
        <InvoiceA4Preview ref={printRef} invoice={invoice} client={client} />
      </div>
    </>
  );
}
