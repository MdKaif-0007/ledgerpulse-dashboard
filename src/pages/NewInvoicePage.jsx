import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import { ArrowLeft, CheckCircle2, FileDown, Info, Plus, Save, Send, Trash2 } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { calculateInvoiceTotals, GST_RATES, SELLER_PROFILE } from '../utils/gstEngine';
import { formatINR } from '../utils/formatters';
import { InvoiceA4Preview } from '../components/InvoiceA4Preview';

const EMPTY_LINE = {
  desc: '',
  hsn: '998314',
  qty: 1,
  rate: 0,
  discount: 0,
  gstRate: 18,
};

export function NewInvoicePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { clients, invoices, nextInvoiceNumber, createInvoice, showToast } = useLedger();

  const printRef = useRef(null);
  const preselectedClientId = searchParams.get('clientId');
  const duplicateId = searchParams.get('duplicateId');

  const duplicateSource = useMemo(
    () => (duplicateId ? invoices.find((inv) => inv.id === duplicateId) : null),
    [duplicateId, invoices]
  );

  const [invoiceNumber, setInvoiceNumber] = useState(nextInvoiceNumber);
  const [clientId, setClientId] = useState(() => {
    if (duplicateSource) return duplicateSource.clientId;
    if (preselectedClientId && clients.some((c) => c.id === preselectedClientId)) return preselectedClientId;
    return clients[0]?.id || '';
  });
  const [issueDate, setIssueDate] = useState('2026-12-03');
  const [dueDate, setDueDate] = useState('2026-12-18');
  const [notes, setNotes] = useState(
    duplicateSource?.notes ||
      'Payment due within 15 days of invoice date. Please quote the invoice number on NEFT/RTGS remittance.'
  );
  const [lineItems, setLineItems] = useState(() => {
    if (duplicateSource?.lineItems?.length) {
      return duplicateSource.lineItems.map((l) => ({ ...l }));
    }
    return [
      {
        desc: 'LedgerPulse Enterprise SaaS Subscription (Monthly)',
        hsn: '998314',
        qty: 1,
        rate: 85000,
        discount: 0,
        gstRate: 18,
      },
      {
        desc: 'Automated GST E-Invoice & Reconciliation Add-on',
        hsn: '998313',
        qty: 1,
        rate: 25000,
        discount: 5,
        gstRate: 18,
      },
    ];
  });

  useEffect(() => {
    setInvoiceNumber(nextInvoiceNumber);
  }, [nextInvoiceNumber]);

  useEffect(() => {
    if (preselectedClientId && clients.some((c) => c.id === preselectedClientId)) {
      setClientId(preselectedClientId);
    }
  }, [preselectedClientId, clients]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === clientId) || clients[0],
    [clients, clientId]
  );

  const totals = useMemo(
    () => calculateInvoiceTotals(lineItems, selectedClient?.stateCode || '27'),
    [lineItems, selectedClient]
  );

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: invoiceNumber || 'LedgerPulse-Tax-Invoice',
    pageStyle: `
      @page { size: A4; margin: 12mm; }
      @media print {
        body { background: #ffffff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      }
    `,
  });

  const updateLine = (idx, field, value) => {
    setLineItems((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)));
  };

  const addLine = () => {
    setLineItems((prev) => [...prev, { ...EMPTY_LINE }]);
  };

  const removeLine = (idx) => {
    if (lineItems.length <= 1) return;
    setLineItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = (status) => {
    if (!selectedClient) {
      showToast('Select a client', 'Please select a client before saving.', 'info');
      return;
    }
    const validLines = lineItems.filter((l) => l.desc.trim() && Number(l.qty) > 0);
    if (validLines.length === 0) {
      showToast('Add a line item', 'At least one item with a description and quantity > 0 is required.', 'info');
      return;
    }

    const created = createInvoice({
      invoiceNumber,
      clientId: selectedClient.id,
      issueDate,
      dueDate,
      lineItems: validLines,
      notes,
      status,
    });

    if (created) {
      navigate(`/invoices?invoiceId=${created.id}`);
    }
  };

  const previewInvoice = {
    invoiceNumber,
    issueDate,
    dueDate,
    lineItems,
    notes,
    amountPaid: 0,
    status: 'preview',
  };

  return (
    <div className="space-y-5 pt-2">
      {/* Header Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/invoices')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] bg-white text-[#3c4f69] ring-1 ring-[#d4dee9] hover:bg-[#f4f7fa]"
            aria-label="Back to invoices"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-[24px] font-bold tracking-tight text-[#1a2c44]">
              {duplicateSource ? `Duplicate ${duplicateSource.invoiceNumber}` : 'New tax invoice'}
            </h1>
            <p className="text-[13px] text-[#3c4f69]">
              Real-time intra-state (CGST+SGST) vs. inter-state (IGST) calculation with A4 print preview.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-white px-3 py-1.5 text-[13px] font-medium text-[#1a2c44] ring-1 ring-[#d4dee9] transition duration-150 hover:bg-[#f4f7fa]"
          >
            <FileDown className="h-3.5 w-3.5 text-[#3c4f69]" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={() => handleSave('draft')}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-white px-3 py-1.5 text-[13px] font-medium text-[#1a2c44] ring-1 ring-[#d4dee9] transition duration-150 hover:bg-[#f4f7fa]"
          >
            <Save className="h-3.5 w-3.5 text-[#3c4f69]" />
            Save draft
          </button>
          <button
            type="button"
            onClick={() => handleSave('pending')}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#533afd] px-3.5 py-1.5 text-[13px] font-semibold text-white transition duration-150 hover:bg-[#675dff]"
          >
            <Send className="h-3.5 w-3.5" />
            Issue invoice
          </button>
        </div>
      </div>

      {/* Split-Screen Builder + Live A4 Preview */}
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <div className="no-print space-y-5 xl:col-span-5">
          {/* Client & Invoice Meta */}
          <div className="stripe-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-[#1a2c44]">Invoice details</h2>
              <span className="font-mono text-[11px] text-[#3c4f69]">
                Seller: {SELLER_PROFILE.stateCode} ({SELLER_PROFILE.stateName})
              </span>
            </div>

            <div>
              <label htmlFor="inv-client-select" className="block text-[13px] font-medium text-[#1a2c44]">
                Bill To Client
              </label>
              <select
                id="inv-client-select"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="mt-1.5 w-full rounded-[6px] bg-white px-3 py-2 text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.companyName} ({c.stateCode} - {c.stateName})
                  </option>
                ))}
              </select>
            </div>

            {selectedClient && (
              <div className="flex items-start gap-2.5 rounded-[6px] bg-[#f5f4ff] p-3 text-[12px] text-[#1a2c44] ring-1 ring-[#533afd]/25">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#533afd]" />
                <div>
                  <p className="font-semibold text-[#533afd]">
                    {totals.isIntraState
                      ? 'Intra-State Supply → CGST + SGST Applied'
                      : 'Inter-State Supply → IGST Applied'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#3c4f69]">
                    Client state {selectedClient.stateCode} ({selectedClient.stateName}) vs. Seller state{' '}
                    {SELLER_PROFILE.stateCode} ({SELLER_PROFILE.stateName}) • GSTIN{' '}
                    <span className="font-mono">{selectedClient.gstin}</span>
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[12px] font-medium text-[#1a2c44]">Invoice #</label>
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  className="mt-1 w-full rounded-[6px] bg-white px-2.5 py-1.5 font-mono text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#1a2c44]">Issue Date</label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className="mt-1 w-full rounded-[6px] bg-white px-2.5 py-1.5 text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#1a2c44]">Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1 w-full rounded-[6px] bg-white px-2.5 py-1.5 text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Dynamic Line Items */}
          <div className="stripe-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-[#1a2c44]">Line items & GST slabs</h2>
              <button
                type="button"
                onClick={addLine}
                className="inline-flex items-center gap-1 rounded-[6px] bg-[#f4f7fa] px-2.5 py-1 text-[12px] font-medium text-[#1a2c44] ring-1 ring-[#d4dee9] hover:bg-[#ebeff5]"
              >
                <Plus className="h-3.5 w-3.5 text-[#533afd]" />
                Add row
              </button>
            </div>

            <div className="space-y-3">
              {lineItems.map((item, idx) => (
                <div key={idx} className="rounded-[6px] bg-[#f4f7fa] p-3 ring-1 ring-[#d4dee9] space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#3c4f69]">
                        Description
                      </label>
                      <input
                        type="text"
                        value={item.desc}
                        onChange={(e) => updateLine(idx, 'desc', e.target.value)}
                        placeholder="Service or product description"
                        className="mt-1 w-full rounded-[6px] bg-white px-2.5 py-1.5 text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeLine(idx)}
                      disabled={lineItems.length <= 1}
                      className="mt-5 rounded-[6px] p-1.5 text-[#3c4f69] hover:bg-rose-50 hover:text-rose-700 disabled:opacity-35"
                      title="Remove line item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    <div>
                      <label className="block text-[11px] font-medium text-[#3c4f69]">HSN/SAC</label>
                      <input
                        type="text"
                        value={item.hsn}
                        onChange={(e) => updateLine(idx, 'hsn', e.target.value)}
                        className="mt-1 w-full rounded-[6px] bg-white px-2 py-1 font-mono text-[12px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#3c4f69]">Qty</label>
                      <input
                        type="number"
                        min="0"
                        value={item.qty}
                        onChange={(e) => updateLine(idx, 'qty', e.target.value)}
                        className="mt-1 w-full rounded-[6px] bg-white px-2 py-1 tabular-nums text-[12px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#3c4f69]">Rate (₹)</label>
                      <input
                        type="number"
                        min="0"
                        value={item.rate}
                        onChange={(e) => updateLine(idx, 'rate', e.target.value)}
                        className="mt-1 w-full rounded-[6px] bg-white px-2 py-1 tabular-nums text-[12px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#3c4f69]">Disc %</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={item.discount}
                        onChange={(e) => updateLine(idx, 'discount', e.target.value)}
                        className="mt-1 w-full rounded-[6px] bg-white px-2 py-1 tabular-nums text-[12px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#3c4f69]">GST %</label>
                      <select
                        value={item.gstRate}
                        onChange={(e) => updateLine(idx, 'gstRate', Number(e.target.value))}
                        className="mt-1 w-full rounded-[6px] bg-white px-2 py-1 tabular-nums text-[12px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                      >
                        {GST_RATES.map((rate) => (
                          <option key={rate} value={rate}>
                            {rate}%
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[#1a2c44]">Payment Terms & Notes</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1 w-full rounded-[6px] bg-white px-3 py-2 text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
              />
            </div>

            {/* Stripe Navy Math Summary Bar */}
            <div className="rounded-[8px] bg-[#0a2540] p-4 text-white">
              <div className="grid grid-cols-3 gap-2 text-[12px]">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-300">Taxable</p>
                  <p className="mt-0.5 tabular-nums font-medium">{formatINR(totals.subtotal)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-300">
                    {totals.isIntraState ? 'CGST + SGST' : 'IGST'}
                  </p>
                  <p className="mt-0.5 tabular-nums font-medium">{formatINR(totals.taxAmount)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] uppercase tracking-wider text-[#a9a2ff]">Grand Total</p>
                  <p className="mt-0.5 tabular-nums text-[15px] font-bold">{formatINR(totals.grandTotal)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Live A4 Tax Invoice Preview */}
        <div className="xl:col-span-7">
          <div className="no-print mb-2 flex items-center justify-between px-1 text-[12px] text-[#3c4f69]">
            <span className="flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#533afd]" />
              Live A4 print-ready tax invoice preview
            </span>
            <span className="font-mono">@page A4 · 12mm margin</span>
          </div>
          <InvoiceA4Preview ref={printRef} invoice={previewInvoice} client={selectedClient} />
        </div>
      </div>
    </div>
  );
}
