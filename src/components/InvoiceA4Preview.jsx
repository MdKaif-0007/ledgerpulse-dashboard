import React, { forwardRef } from 'react';
import { calculateInvoiceTotals, SELLER_PROFILE } from '../utils/gstEngine';
import { formatDate, formatINR, numberToIndianWords, round2 } from '../utils/formatters';

export const InvoiceA4Preview = forwardRef(function InvoiceA4Preview({ invoice, client }, ref) {
  const clientName = client?.companyName || invoice.clientName || 'Select a Client';
  const clientGstin = client?.gstin || invoice.clientGstin || '-';
  const clientStateCode = client?.stateCode || invoice.clientStateCode || '27';
  const clientStateName = client?.stateName || invoice.clientStateName || 'Maharashtra';
  const clientAddress = client?.billingAddress || invoice.clientAddress || '-';

  const totals = calculateInvoiceTotals(invoice.lineItems || [], clientStateCode);
  const amountPaid = Number(invoice.amountPaid) || 0;
  const balanceDue = round2(Math.max(0, totals.grandTotal - amountPaid));

  return (
    <div
      ref={ref}
      className="print-only-container mx-auto w-full max-w-[794px] rounded-xl border border-slate-200 bg-white p-7 text-slate-900 shadow-xs sm:p-9"
    >
      {/* Top Seller & Invoice Meta Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="max-w-sm">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-white">
              <span className="font-mono text-[11px] font-bold">LP</span>
            </div>
            <span className="text-base font-bold tracking-tight text-slate-900">
              {SELLER_PROFILE.companyName}
            </span>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-600">{SELLER_PROFILE.address}</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-slate-700">
            <span>
              <strong className="font-semibold text-slate-900">GSTIN:</strong> {SELLER_PROFILE.gstin}
            </span>
            <span>
              <strong className="font-semibold text-slate-900">PAN:</strong> {SELLER_PROFILE.pan}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500">
            State: {SELLER_PROFILE.stateCode} ({SELLER_PROFILE.stateName}) · {SELLER_PROFILE.email}
          </p>
        </div>

        <div className="text-right">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Tax Invoice
          </p>
          <p className="mt-1 font-mono text-lg font-bold tracking-tight text-slate-900">
            {invoice.invoiceNumber || 'LP-2026-NEW'}
          </p>
          <div className="mt-2 space-y-0.5 text-[11px] text-slate-600">
            <p>
              Issue Date:{' '}
              <span className="tabular-nums font-medium text-slate-900">{formatDate(invoice.issueDate)}</span>
            </p>
            <p>
              Due Date:{' '}
              <span className="tabular-nums font-medium text-slate-900">{formatDate(invoice.dueDate)}</span>
            </p>
            {invoice.status && (
              <p className="pt-1">
                <span className="inline-block rounded border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-700">
                  {invoice.status}
                </span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Bill To & Place of Supply */}
      <div className="mt-5 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4 sm:grid-cols-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Billed To</p>
          <p className="mt-1 text-xs font-semibold text-slate-900">{clientName}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{clientAddress}</p>
          <p className="mt-1.5 font-mono text-[11px] text-slate-800">
            <span className="text-slate-500">GSTIN:</span> {clientGstin}
          </p>
        </div>

        <div className="sm:border-l sm:border-slate-200 sm:pl-4">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            GST Supply Classification
          </p>
          <div className="mt-1.5 space-y-1 text-[11px] text-slate-700">
            <p>
              Place of Supply:{' '}
              <span className="font-semibold text-slate-900">
                {clientStateCode} ({clientStateName})
              </span>
            </p>
            <p>
              Origin State:{' '}
              <span className="font-medium text-slate-900">
                {SELLER_PROFILE.stateCode} ({SELLER_PROFILE.stateName})
              </span>
            </p>
            <p>
              Tax Regime:{' '}
              <span className="font-mono font-semibold text-slate-900">
                {totals.isIntraState ? 'Intra-State (CGST + SGST)' : 'Inter-State (IGST)'}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Line Items Table */}
      <div className="mt-5 overflow-x-auto">
        <table className="w-full border-collapse text-left text-[11px]">
          <thead>
            <tr className="border-y border-slate-200 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-2 py-2">#</th>
              <th className="px-2 py-2">Description</th>
              <th className="px-2 py-2">HSN/SAC</th>
              <th className="px-2 py-2 text-right">Qty</th>
              <th className="px-2 py-2 text-right">Rate</th>
              <th className="px-2 py-2 text-right">Disc %</th>
              <th className="px-2 py-2 text-right">Taxable</th>
              <th className="px-2 py-2 text-right">GST</th>
              <th className="px-2 py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {totals.computedLines.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-6 text-center text-slate-400">
                  Add a line item to preview invoice calculations.
                </td>
              </tr>
            ) : (
              totals.computedLines.map((line, idx) => (
                <tr key={`${idx}-${line.hsn}`} className="align-top">
                  <td className="px-2 py-2.5 tabular-nums text-slate-500">{idx + 1}</td>
                  <td className="px-2 py-2.5 font-medium text-slate-900">
                    {line.desc || <span className="italic text-slate-400">Untitled item</span>}
                  </td>
                  <td className="px-2 py-2.5 font-mono text-slate-600">{line.hsn || '-'}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums text-slate-700">{line.qty}</td>
                  <td className="px-2 py-2.5 text-right tabular-nums text-slate-700">
                    {formatINR(line.rate)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums text-slate-600">
                    {line.discount > 0 ? `${line.discount}%` : '-'}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums text-slate-800">
                    {formatINR(line.taxableValue)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums text-slate-600">{line.gstRate}%</td>
                  <td className="px-2 py-2.5 text-right tabular-nums font-medium text-slate-900">
                    {formatINR(line.lineTotal)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Bottom Summary: Amount in Words + Tax Breakdown */}
      <div className="mt-6 grid grid-cols-1 gap-5 border-t border-slate-200 pt-5 sm:grid-cols-2">
        <div className="space-y-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Total Invoice Value (In Words)
            </p>
            <p className="mt-1 text-xs font-medium leading-relaxed text-slate-800">
              {numberToIndianWords(totals.grandTotal)}
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-[11px] text-slate-600">
            <p className="font-semibold text-slate-800">Remittance & Bank Details</p>
            <p className="mt-1">
              {SELLER_PROFILE.bankName} · A/C{' '}
              <span className="font-mono font-medium text-slate-900">{SELLER_PROFILE.accountNumber}</span>
            </p>
            <p className="mt-0.5">
              IFSC: <span className="font-mono font-medium text-slate-900">{SELLER_PROFILE.ifsc}</span> · UPI:{' '}
              <span className="font-mono text-slate-800">{SELLER_PROFILE.upiId}</span>
            </p>
          </div>

          {invoice.notes && (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Notes</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">{invoice.notes}</p>
            </div>
          )}
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Taxable Subtotal</span>
            <span className="tabular-nums font-medium text-slate-900">{formatINR(totals.subtotal)}</span>
          </div>
          {totals.totalDiscount > 0 && (
            <div className="flex justify-between text-slate-600">
              <span>Line Discounts Included</span>
              <span className="tabular-nums text-emerald-700">− {formatINR(totals.totalDiscount)}</span>
            </div>
          )}

          {totals.isIntraState ? (
            <>
              <div className="flex justify-between text-slate-600">
                <span>CGST (Central Tax)</span>
                <span className="tabular-nums font-medium text-slate-900">{formatINR(totals.cgstAmount)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>SGST (State Tax)</span>
                <span className="tabular-nums font-medium text-slate-900">{formatINR(totals.sgstAmount)}</span>
              </div>
            </>
          ) : (
            <div className="flex justify-between text-slate-600">
              <span>IGST (Integrated Tax)</span>
              <span className="tabular-nums font-medium text-slate-900">{formatINR(totals.igstAmount)}</span>
            </div>
          )}

          <div className="flex justify-between border-t border-slate-200 pt-2.5 text-sm font-bold text-slate-900">
            <span>Grand Total</span>
            <span className="tabular-nums">{formatINR(totals.grandTotal)}</span>
          </div>

          {amountPaid > 0 && (
            <>
              <div className="flex justify-between text-xs text-emerald-700">
                <span>Amount Paid</span>
                <span className="tabular-nums font-medium">− {formatINR(amountPaid)}</span>
              </div>
              <div className="flex justify-between border-t border-dashed border-slate-200 pt-1.5 text-xs font-semibold text-slate-900">
                <span>Balance Due</span>
                <span className="tabular-nums">{formatINR(balanceDue)}</span>
              </div>
            </>
          )}

          <div className="pt-6 text-right">
            <p className="text-[10px] uppercase tracking-wider text-slate-400">
              For {SELLER_PROFILE.companyName}
            </p>
            <p className="mt-5 font-mono text-[11px] font-medium text-slate-700">Authorized Signatory</p>
          </div>
        </div>
      </div>
    </div>
  );
});
