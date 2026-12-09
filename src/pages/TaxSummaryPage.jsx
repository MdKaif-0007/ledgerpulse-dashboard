import React, { useMemo, useState } from 'react';
import { Calculator, Download, Plus, Receipt, ShieldCheck, X } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';
import { formatDate, formatINR, round2 } from '../utils/formatters';
import { getTaxSplitForInvoice, SELLER_PROFILE } from '../utils/gstEngine';

const MONTH_NAMES = {
  '01': 'January',
  '02': 'February',
  '03': 'March',
  '04': 'April',
  '05': 'May',
  '06': 'June',
  '07': 'July',
  '08': 'August',
  '09': 'September',
  '10': 'October',
  '11': 'November',
  '12': 'December',
};

function formatYearMonth(ym) {
  const [year, month] = ym.split('-');
  return `${MONTH_NAMES[month] || month} ${year}`;
}

export function TaxSummaryPage() {
  const { invoices, expenses, addExpense, showToast } = useLedger();
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expForm, setExpForm] = useState({
    vendor: '',
    category: 'Cloud Infrastructure',
    amount: '',
    inputGst: '',
    date: '2026-12-03',
  });

  const { monthlyRows, totals } = useMemo(() => {
    const map = {};

    const ensureMonth = (ym) => {
      if (!map[ym]) {
        map[ym] = {
          ym,
          label: formatYearMonth(ym),
          invoiceCount: 0,
          taxableValue: 0,
          cgst: 0,
          sgst: 0,
          igst: 0,
          outputGst: 0,
          inputTaxCredit: 0,
          netGstPayable: 0,
        };
      }
      return map[ym];
    };

    invoices
      .filter((inv) => inv.status !== 'draft')
      .forEach((inv) => {
        const ym = String(inv.issueDate || '').slice(0, 7);
        if (!ym) return;
        const row = ensureMonth(ym);
        const split = getTaxSplitForInvoice(inv);
        row.invoiceCount += 1;
        row.taxableValue = round2(row.taxableValue + inv.subtotal);
        row.cgst = round2(row.cgst + split.cgst);
        row.sgst = round2(row.sgst + split.sgst);
        row.igst = round2(row.igst + split.igst);
        row.outputGst = round2(row.outputGst + inv.taxAmount);
      });

    expenses.forEach((exp) => {
      const ym = String(exp.date || '').slice(0, 7);
      if (!ym) return;
      const row = ensureMonth(ym);
      row.inputTaxCredit = round2(row.inputTaxCredit + exp.inputGst);
    });

    const rows = Object.values(map)
      .sort((a, b) => b.ym.localeCompare(a.ym))
      .map((r) => ({
        ...r,
        netGstPayable: round2(Math.max(0, r.outputGst - r.inputTaxCredit)),
      }));

    const grand = rows.reduce(
      (acc, r) => ({
        taxableValue: round2(acc.taxableValue + r.taxableValue),
        cgst: round2(acc.cgst + r.cgst),
        sgst: round2(acc.sgst + r.sgst),
        igst: round2(acc.igst + r.igst),
        outputGst: round2(acc.outputGst + r.outputGst),
        inputTaxCredit: round2(acc.inputTaxCredit + r.inputTaxCredit),
        netGstPayable: round2(acc.netGstPayable + r.netGstPayable),
      }),
      { taxableValue: 0, cgst: 0, sgst: 0, igst: 0, outputGst: 0, inputTaxCredit: 0, netGstPayable: 0 }
    );

    return { monthlyRows: rows, totals: grand };
  }, [invoices, expenses]);

  const handleExportCsv = () => {
    const headers = [
      'Month',
      'Period Code',
      'Invoices Issued',
      'Taxable Value (INR)',
      'CGST (INR)',
      'SGST (INR)',
      'IGST (INR)',
      'Total Output GST (INR)',
      'Input Tax Credit (INR)',
      'Net GST Payable (INR)',
    ];

    const csvRows = [
      headers.join(','),
      ...monthlyRows.map((r) =>
        [
          `"${r.label}"`,
          r.ym,
          r.invoiceCount,
          r.taxableValue.toFixed(2),
          r.cgst.toFixed(2),
          r.sgst.toFixed(2),
          r.igst.toFixed(2),
          r.outputGst.toFixed(2),
          r.inputTaxCredit.toFixed(2),
          r.netGstPayable.toFixed(2),
        ].join(',')
      ),
      [
        '"TOTAL FY 2026"',
        'ALL',
        invoices.filter((i) => i.status !== 'draft').length,
        totals.taxableValue.toFixed(2),
        totals.cgst.toFixed(2),
        totals.sgst.toFixed(2),
        totals.igst.toFixed(2),
        totals.outputGst.toFixed(2),
        totals.inputTaxCredit.toFixed(2),
        totals.netGstPayable.toFixed(2),
      ].join(','),
    ];

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `ledgerpulse-gst-summary-${SELLER_PROFILE.gstin}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast('GST CSV exported', `Downloaded monthly GSTR-3B summary for ${SELLER_PROFILE.gstin}.`);
  };

  const handleAddExpense = (e) => {
    e.preventDefault();
    if (!expForm.vendor.trim() || !expForm.amount) return;
    addExpense({
      vendor: expForm.vendor,
      category: expForm.category,
      amount: Number(expForm.amount),
      inputGst: Number(expForm.inputGst) || round2(Number(expForm.amount) * 0.18),
      date: expForm.date,
    });
    setExpForm({
      vendor: '',
      category: 'Cloud Infrastructure',
      amount: '',
      inputGst: '',
      date: '2026-12-03',
    });
    setExpenseModalOpen(false);
  };

  return (
    <div className="space-y-6 pt-2">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-bold leading-[34px] tracking-tight text-[#1a2c44]">GST Summary</h1>
          <p className="mt-1 text-[13px] text-[#3c4f69]">
            Monthly GSTR-1 / GSTR-3B tax liability reconciliation with Input Tax Credit (ITC) offset.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setExpenseModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-white px-3 py-2 text-[13px] font-medium text-[#1a2c44] ring-1 ring-[#d4dee9] hover:bg-[#f4f7fa]"
          >
            <Plus className="h-3.5 w-3.5 text-[#3c4f69]" />
            Log expense (ITC)
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#533afd] px-3.5 py-2 text-[13px] font-semibold text-white transition duration-150 hover:bg-[#675dff]"
          >
            <Download className="h-3.5 w-3.5" />
            Export accountant CSV
          </button>
        </div>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="stripe-card p-4">
          <p className="text-[12px] font-medium text-[#3c4f69]">Total Taxable Value</p>
          <p className="mt-1.5 tabular-nums text-[20px] font-semibold text-[#1a2c44]">
            {formatINR(totals.taxableValue)}
          </p>
          <p className="mt-1 text-[11px] text-[#3c4f69]">Excludes draft invoices</p>
        </div>
        <div className="stripe-card p-4">
          <p className="text-[12px] font-medium text-[#3c4f69]">Total Output GST</p>
          <p className="mt-1.5 tabular-nums text-[20px] font-semibold text-[#1a2c44]">
            {formatINR(totals.outputGst)}
          </p>
          <p className="mt-1 tabular-nums text-[11px] text-[#3c4f69]">
            CGST+SGST {formatINR(totals.cgst + totals.sgst, { whole: true })} · IGST{' '}
            {formatINR(totals.igst, { whole: true })}
          </p>
        </div>
        <div className="stripe-card p-4">
          <p className="text-[12px] font-medium text-[#3c4f69]">Input Tax Credit (ITC)</p>
          <p className="mt-1.5 tabular-nums text-[20px] font-semibold text-emerald-700">
            − {formatINR(totals.inputTaxCredit)}
          </p>
          <p className="mt-1 text-[11px] text-[#3c4f69]">From {expenses.length} verified B2B expenses</p>
        </div>
        <div className="rounded-[8px] bg-[#f5f4ff] p-4 ring-1 ring-[#533afd]/35">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-semibold text-[#1a2c44]">Net GST Payable</p>
            <Calculator className="h-4 w-4 text-[#533afd]" />
          </div>
          <p className="mt-1.5 tabular-nums text-[20px] font-bold text-[#1a2c44]">
            {formatINR(totals.netGstPayable)}
          </p>
          <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-[#533afd]">
            <ShieldCheck className="h-3 w-3" />
            Ready for GSTR-3B filing
          </p>
        </div>
      </div>

      {/* Monthly Breakdown Table */}
      <div className="stripe-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#e3e8ee] px-5 py-3.5">
          <div>
            <h2 className="text-[14px] font-semibold text-[#1a2c44]">Monthly GST liability breakdown</h2>
            <p className="text-[12px] text-[#3c4f69]">
              Output CGST, SGST & IGST less Input Tax Credit claimed on business expenses
            </p>
          </div>
          <span className="font-mono text-[11px] text-[#3c4f69]">GSTIN {SELLER_PROFILE.gstin}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#e3e8ee] bg-[#f4f7fa] text-[11px] font-semibold uppercase tracking-wider text-[#3c4f69]">
                <th className="px-4 py-3">Month</th>
                <th className="px-4 py-3 text-right">Invoices</th>
                <th className="px-4 py-3 text-right">Taxable Value</th>
                <th className="px-4 py-3 text-right">CGST</th>
                <th className="px-4 py-3 text-right">SGST</th>
                <th className="px-4 py-3 text-right">IGST</th>
                <th className="px-4 py-3 text-right">Input Tax Credit</th>
                <th className="px-4 py-3 text-right">Net GST Payable</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8ee]">
              {monthlyRows.map((row) => (
                <tr key={row.ym} className="hover:bg-[#f4f7fa]/70">
                  <td className="px-4 py-3 font-medium text-[#1a2c44]">{row.label}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#3c4f69]">{row.invoiceCount}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#1a2c44]">
                    {formatINR(row.taxableValue)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#3c4f69]">{formatINR(row.cgst)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#3c4f69]">{formatINR(row.sgst)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#3c4f69]">{formatINR(row.igst)}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-medium text-emerald-700">
                    {row.inputTaxCredit > 0 ? `-${formatINR(row.inputTaxCredit)}` : '-'}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold text-[#1a2c44]">
                    {formatINR(row.netGstPayable)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#d4dee9] bg-[#f4f7fa] font-semibold text-[#1a2c44]">
                <td className="px-4 py-3">Total (YTD 2026)</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {invoices.filter((i) => i.status !== 'draft').length}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{formatINR(totals.taxableValue)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatINR(totals.cgst)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatINR(totals.sgst)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatINR(totals.igst)}</td>
                <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                  − {formatINR(totals.inputTaxCredit)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{formatINR(totals.netGstPayable)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Input Tax Credit Expenses Ledger */}
      <div className="stripe-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#e3e8ee] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-[#3c4f69]" />
            <div>
              <h2 className="text-[14px] font-semibold text-[#1a2c44]">Eligible Input Tax Credit (Expenses)</h2>
              <p className="text-[12px] text-[#3c4f69]">
                Vendor bills contributing ITC offsets to monthly GST payable
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#e3e8ee] bg-[#f4f7fa] text-[11px] font-semibold uppercase tracking-wider text-[#3c4f69]">
                <th className="px-4 py-2.5">Date</th>
                <th className="px-4 py-2.5">Vendor</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5 text-right">Base Amount</th>
                <th className="px-4 py-2.5 text-right">Input GST (ITC)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e3e8ee]">
              {expenses.map((exp) => (
                <tr key={exp.id} className="hover:bg-[#f4f7fa]/60">
                  <td className="px-4 py-2.5 tabular-nums text-[#3c4f69]">{formatDate(exp.date)}</td>
                  <td className="px-4 py-2.5 font-medium text-[#1a2c44]">{exp.vendor}</td>
                  <td className="px-4 py-2.5 text-[#3c4f69]">{exp.category}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[#1a2c44]">
                    {formatINR(exp.amount)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums font-medium text-emerald-700">
                    {formatINR(exp.inputGst)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Expense Modal */}
      {expenseModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 backdrop-blur-[1px]"
          onClick={() => setExpenseModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-[8px] bg-white p-6 shadow-2xl ring-1 ring-[#d4dee9]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#e3e8ee] pb-3">
              <h2 className="text-[15px] font-semibold text-[#1a2c44]">Log Vendor Expense (ITC)</h2>
              <button
                type="button"
                onClick={() => setExpenseModalOpen(false)}
                className="rounded-[6px] p-1 text-[#3c4f69] hover:bg-[#f4f7fa]"
                aria-label="Close expense modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddExpense} className="mt-4 space-y-3">
              <div>
                <label className="block text-[12px] font-medium text-[#1a2c44]">Vendor Name</label>
                <input
                  type="text"
                  required
                  value={expForm.vendor}
                  onChange={(e) => setExpForm({ ...expForm, vendor: e.target.value })}
                  placeholder="e.g., Zoho Corporation Pvt. Ltd."
                  className="mt-1 w-full rounded-[6px] bg-white px-3 py-2 text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#1a2c44]">Category</label>
                  <input
                    type="text"
                    value={expForm.category}
                    onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
                    className="mt-1 w-full rounded-[6px] bg-white px-3 py-2 text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#1a2c44]">Date</label>
                  <input
                    type="date"
                    value={expForm.date}
                    onChange={(e) => setExpForm({ ...expForm, date: e.target.value })}
                    className="mt-1 w-full rounded-[6px] bg-white px-3 py-2 text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#1a2c44]">Taxable Amount (₹)</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={expForm.amount}
                    onChange={(e) => {
                      const amt = e.target.value;
                      setExpForm({
                        ...expForm,
                        amount: amt,
                        inputGst: amt ? String(round2(Number(amt) * 0.18)) : '',
                      });
                    }}
                    className="mt-1 w-full rounded-[6px] bg-white px-3 py-2 tabular-nums text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#1a2c44]">Input GST (18% default)</label>
                  <input
                    type="number"
                    min="0"
                    value={expForm.inputGst}
                    onChange={(e) => setExpForm({ ...expForm, inputGst: e.target.value })}
                    className="mt-1 w-full rounded-[6px] bg-white px-3 py-2 tabular-nums text-[13px] text-[#1a2c44] ring-1 ring-[#d4dee9] focus:outline-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setExpenseModalOpen(false)}
                  className="rounded-[6px] bg-white px-3 py-1.5 text-[12px] font-medium text-[#3c4f69] ring-1 ring-[#d4dee9]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-[6px] bg-[#533afd] px-3.5 py-1.5 text-[12px] font-semibold text-white hover:bg-[#675dff]"
                >
                  Add expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
