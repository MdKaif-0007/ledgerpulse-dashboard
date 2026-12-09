import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  CheckCircle2,
  ChevronDown,
  Info,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLedger } from '../context/LedgerContext';
import {
  formatDate,
  formatINR,
  formatINRCompact,
  getEstimatedSettlementDate,
  round2,
} from '../utils/formatters';
import { getTaxSplitForInvoice } from '../utils/gstEngine';

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function Sparkline({ data, color, id }) {
  return (
    <div className="h-9 w-24 shrink-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.18} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={1.75}
            fill={`url(#${id})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function DeltaBadge({ value, suffix = 'vs last period', invertSentiment = false }) {
  const isPositive = value >= 0;
  const isGood = invertSentiment ? !isPositive : isPositive;
  const Icon = isPositive ? ArrowUpRight : ArrowDownRight;

  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
        isGood ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
      }`}
    >
      <Icon className="h-3 w-3" />
      {isPositive ? '+' : ''}
      {value.toFixed(1)}% {suffix}
    </span>
  );
}

function CashflowTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-[8px] bg-white p-3 shadow-lg ring-1 ring-[#d4dee9]">
      <p className="mb-1.5 text-[12px] font-semibold text-[#1a2c44]">{label} 2026</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-5 text-[12px]">
            <span className="flex items-center gap-1.5 text-[#3c4f69]">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
              {entry.name}
            </span>
            <span className="tabular-nums font-semibold text-[#1a2c44]">{formatINR(entry.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function OverviewPage() {
  const navigate = useNavigate();
  const { invoices, recordPayment, sendReminder } = useLedger();
  const [timeframe, setTimeframe] = useState('6M');
  const [showBenchmark, setShowBenchmark] = useState(true);

  const metrics = useMemo(() => {
    const activeInvoices = invoices.filter((inv) => inv.status !== 'draft');

    const totalCollected = round2(activeInvoices.reduce((sum, inv) => sum + inv.amountPaid, 0));

    const unpaidInvoices = activeInvoices.filter((inv) => inv.status === 'pending' || inv.status === 'overdue');
    const outstandingAmount = round2(
      unpaidInvoices.reduce((sum, inv) => sum + Math.max(0, inv.grandTotal - inv.amountPaid), 0)
    );

    const overdueInvoices = activeInvoices.filter((inv) => inv.status === 'overdue');
    const overdueAmount = round2(
      overdueInvoices.reduce((sum, inv) => sum + Math.max(0, inv.grandTotal - inv.amountPaid), 0)
    );

    let cgstSgstTotal = 0;
    let igstTotal = 0;
    activeInvoices.forEach((inv) => {
      const split = getTaxSplitForInvoice(inv);
      cgstSgstTotal = round2(cgstSgstTotal + split.cgst + split.sgst);
      igstTotal = round2(igstTotal + split.igst);
    });
    const netGstTotal = round2(cgstSgstTotal + igstTotal);

    const clearedBalance = round2(
      activeInvoices.filter((inv) => inv.status === 'paid').reduce((sum, inv) => sum + inv.amountPaid, 0)
    );
    const partialInTransit = round2(unpaidInvoices.reduce((sum, inv) => sum + inv.amountPaid, 0));
    const pendingClearance = round2(outstandingAmount + partialInTransit);

    const monthlyMap = {};
    for (let m = 0; m < 12; m += 1) {
      const key = `2026-${String(m + 1).padStart(2, '0')}`;
      monthlyMap[key] = {
        key,
        month: MONTH_LABELS[m],
        collected: 0,
        pending: 0,
        previousPeriod: 0,
        gst: 0,
      };
    }

    activeInvoices.forEach((inv) => {
      const ym = String(inv.issueDate || '').slice(0, 7);
      if (!monthlyMap[ym]) return;
      monthlyMap[ym].collected = round2(monthlyMap[ym].collected + inv.amountPaid);
      const remaining = round2(Math.max(0, inv.grandTotal - inv.amountPaid));
      monthlyMap[ym].pending = round2(monthlyMap[ym].pending + remaining);
      monthlyMap[ym].gst = round2(monthlyMap[ym].gst + inv.taxAmount);
    });

    const orderedMonths = Object.values(monthlyMap).map((row, idx, arr) => {
      const prev = idx > 0 ? arr[idx - 1].collected : row.collected * 0.86;
      const baseline = prev > 0 ? round2(prev * 0.94) : 145000;
      return {
        ...row,
        previousPeriod: baseline,
      };
    });

    const recentSix = orderedMonths.slice(6, 12);
    const collectedSpark = recentSix.map((m) => ({ value: m.collected }));
    const unpaidSpark = recentSix.map((m, idx) => ({
      value: m.pending + (idx === 5 ? overdueAmount * 0.1 : 12000),
    }));
    const overdueSpark = [
      { value: 85000 },
      { value: 62000 },
      { value: 94000 },
      { value: 112000 },
      { value: Math.max(40000, overdueAmount * 0.88) },
      { value: overdueAmount },
    ];
    const gstSpark = recentSix.map((m) => ({ value: m.gst }));

    // Today trajectory curve for the hero section
    const todaySeries = recentSix.map((m, idx) => ({
      label: m.month,
      current: m.collected,
      baseline: m.previousPeriod,
      idx,
    }));

    const prevMonthCollected = orderedMonths[10]?.collected || 348100;

    return {
      totalCollected,
      prevMonthCollected,
      unpaidCount: unpaidInvoices.length,
      outstandingAmount,
      overdueCount: overdueInvoices.length,
      overdueAmount,
      overdueInvoices,
      cgstSgstTotal,
      igstTotal,
      netGstTotal,
      clearedBalance,
      pendingClearance,
      orderedMonths,
      collectedSpark,
      unpaidSpark,
      overdueSpark,
      gstSpark,
      todaySeries,
    };
  }, [invoices]);

  const chartData = useMemo(() => {
    const all = metrics.orderedMonths;
    if (timeframe === '3M') return all.slice(9, 12);
    if (timeframe === '6M') return all.slice(6, 12);
    return all;
  }, [metrics.orderedMonths, timeframe]);

  const estimatedSettlement = useMemo(() => getEstimatedSettlementDate('2026-12-03'), []);

  return (
    <div className="space-y-8">
      {/* STRIPE "TODAY" HERO SECTION */}
      <section aria-labelledby="today-heading" className="pt-2">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h1 id="today-heading" className="text-[28px] font-bold leading-[34px] tracking-tight text-[#1a2c44]">
            Today
          </h1>
          <div className="flex items-center gap-2">
            <Link
              to="/invoices"
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-white px-3 py-1.5 text-[13px] font-medium text-[#3c4f69] ring-1 ring-[#d4dee9] transition duration-150 hover:bg-[#f4f7fa] hover:text-[#1a2c44]"
            >
              Pay out funds
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left 8 cols: Gross Volume & Comparison Line */}
          <div className="flex flex-col justify-between lg:col-span-8">
            <div className="flex flex-wrap items-start gap-10">
              <div>
                <div className="flex items-center gap-1 text-[13px] font-medium text-[#3c4f69]">
                  <span>Gross volume (Cleared + Partial)</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#87909f]" />
                </div>
                <p className="mt-1 tabular-nums text-[22px] font-semibold leading-7 tracking-tight text-[#1a2c44]">
                  {formatINR(metrics.totalCollected)}
                </p>
                <p className="mt-0.5 text-[12px] text-[#3c4f69]">03 Dec 2026 • FY 2026–27</p>
              </div>

              <div>
                <div className="flex items-center gap-1 text-[13px] font-medium text-[#3c4f69]">
                  <span>Last month</span>
                  <ChevronDown className="h-3.5 w-3.5 text-[#87909f]" />
                </div>
                <p className="mt-1 tabular-nums text-[22px] font-semibold leading-7 tracking-tight text-[#1a2c44]">
                  {formatINR(metrics.prevMonthCollected)}
                </p>
              </div>
            </div>

            <div className="mt-6">
              <div className="h-[112px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={metrics.todaySeries} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                    <Line
                      type="monotone"
                      dataKey="baseline"
                      stroke="#d4dee9"
                      strokeWidth={1.5}
                      strokeDasharray="3 3"
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="current"
                      stroke="#675dff"
                      strokeWidth={2}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-1 flex items-center justify-between border-t border-[#e3e8ee] pt-2 text-[11px] text-[#3c4f69]">
                <span>Jul 2026</span>
                <span>Dec 2026 (Live Sandbox)</span>
              </div>
            </div>
          </div>

          {/* Right 4 cols: Balances & Payouts Rail (Exact Stripe Today Layout) */}
          <div className="flex flex-col justify-between lg:col-span-4 lg:border-l lg:border-[#e3e8ee] lg:pl-8">
            <div className="pb-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-[#1a2c44]">Balances</h2>
                <Link
                  to="/invoices?invoiceId=inv-012"
                  className="text-[13px] font-medium text-[#533afd] hover:underline"
                >
                  View more
                </Link>
              </div>
              <div className="mt-2 flex items-center gap-1.5">
                <p className="tabular-nums text-[22px] font-semibold tracking-tight text-[#1a2c44]">
                  {formatINR(metrics.clearedBalance)}
                </p>
                <span title="Cleared from settled GST invoices">
                  <Info className="h-3.5 w-3.5 text-[#87909f]" />
                </span>
              </div>
              <p className="mt-1 text-[12px] text-[#3c4f69]">
                Available Balance (Cleared) • Ready for sweep
              </p>
            </div>

            <div className="border-t border-[#e3e8ee] pt-5">
              <div className="flex items-center justify-between">
                <h2 className="text-[14px] font-semibold text-[#1a2c44]">Payouts & Clearance</h2>
                <Link
                  to="/invoices"
                  className="text-[13px] font-medium text-[#533afd] hover:underline"
                >
                  View
                </Link>
              </div>
              <p className="mt-2 tabular-nums text-[20px] font-semibold tracking-tight text-[#1a2c44]">
                {formatINR(metrics.pendingClearance)}
              </p>
              <p className="mt-1 text-[12px] text-[#3c4f69]">
                Pending Clearance (In Transit) · Est. settlement{' '}
                <span className="font-medium text-[#1a2c44]">{estimatedSettlement}</span>
              </p>
              <p className="mt-0.5 font-mono text-[11px] text-[#3c4f69]">HDFC Bank •••• 2014</p>
            </div>
          </div>
        </div>
      </section>

      {/* STRIPE "YOUR OVERVIEW" SECTION */}
      <section aria-labelledby="overview-heading" className="border-t border-[#e3e8ee] pt-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="overview-heading" className="text-[20px] font-bold leading-7 tracking-tight text-[#1a2c44]">
            Your overview
          </h2>
        </div>

        {/* Stripe-Style Segmented Filter Pills + Action Buttons */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Timeframe Segmented Pill */}
            <div className="inline-flex items-center rounded-full bg-white text-[12px] ring-1 ring-[#d4dee9]">
              <span className="px-3 py-1 font-medium text-[#3c4f69] border-r border-[#e3e8ee]">
                Timeframe
              </span>
              <div className="flex items-center gap-0.5 px-1.5 py-0.5">
                {['3M', '6M', '1Y'].map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => setTimeframe(tf)}
                    className={`rounded-full px-2 py-0.5 font-medium transition duration-150 ${
                      timeframe === tf
                        ? 'bg-[#f5f4ff] text-[#533afd]'
                        : 'text-[#3c4f69] hover:text-[#1a2c44]'
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            </div>

            {/* Compare Previous Period Pill */}
            <button
              type="button"
              onClick={() => setShowBenchmark((b) => !b)}
              className="inline-flex items-center rounded-full bg-white text-[12px] ring-1 ring-[#d4dee9] transition duration-150 hover:bg-[#f4f7fa]"
            >
              <span className="border-r border-[#e3e8ee] px-3 py-1 font-medium text-[#3c4f69]">
                Compare
              </span>
              <span
                className={`px-3 py-1 font-medium ${
                  showBenchmark ? 'text-[#533afd]' : 'text-[#3c4f69]'
                }`}
              >
                {showBenchmark ? 'Previous period' : 'Hidden'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/invoices/new')}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-white px-3 py-1.5 text-[13px] font-medium text-[#1a2c44] ring-1 ring-[#d4dee9] transition duration-150 hover:bg-[#f4f7fa]"
            >
              <Plus className="h-3.5 w-3.5 text-[#3c4f69]" />
              Add invoice
            </button>
            <Link
              to="/tax-summary"
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-white px-3 py-1.5 text-[13px] font-medium text-[#1a2c44] ring-1 ring-[#d4dee9] transition duration-150 hover:bg-[#f4f7fa]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#3c4f69]" />
              GST report
            </Link>
          </div>
        </div>

        {/* 4 Top KPI Cards with Deltas & Sparklines */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="stripe-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-medium text-[#1a2c44]">Total Collected Revenue</p>
              <Info className="h-3.5 w-3.5 text-[#87909f]" />
            </div>
            <p className="mt-1.5 tabular-nums text-[22px] font-semibold tracking-tight text-[#1a2c44]">
              {formatINR(metrics.totalCollected)}
            </p>
            <div className="mt-3 flex items-end justify-between gap-2">
              <DeltaBadge value={18.4} suffix="vs last period" />
              <Sparkline data={metrics.collectedSpark} color="#533afd" id="spark-collected" />
            </div>
          </div>

          <div className="stripe-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-medium text-[#1a2c44]">Outstanding / Unpaid</p>
              <span className="tabular-nums text-[11px] font-medium text-[#3c4f69]">
                {metrics.unpaidCount} open
              </span>
            </div>
            <p className="mt-1.5 tabular-nums text-[22px] font-semibold tracking-tight text-[#1a2c44]">
              {formatINR(metrics.outstandingAmount)}
            </p>
            <div className="mt-3 flex items-end justify-between gap-2">
              <DeltaBadge value={-3.1} suffix="vs last month" invertSentiment />
              <Sparkline data={metrics.unpaidSpark} color="#675dff" id="spark-unpaid" />
            </div>
          </div>

          <div
            className={`rounded-[8px] p-4 ${
              metrics.overdueAmount > 0
                ? 'bg-rose-50/40 ring-1 ring-rose-300/80'
                : 'stripe-card'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-medium text-[#1a2c44]">Overdue Amount</p>
              {metrics.overdueCount > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-800">
                  <AlertTriangle className="h-2.5 w-2.5" />
                  {metrics.overdueCount} overdue
                </span>
              ) : (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                  All Clear
                </span>
              )}
            </div>
            <p className="mt-1.5 tabular-nums text-[22px] font-semibold tracking-tight text-[#1a2c44]">
              {formatINR(metrics.overdueAmount)}
            </p>
            <div className="mt-3 flex items-end justify-between gap-2">
              <DeltaBadge
                value={metrics.overdueAmount > 0 ? 6.8 : -100}
                suffix="vs last month"
                invertSentiment
              />
              <Sparkline data={metrics.overdueSpark} color="#e11d48" id="spark-overdue" />
            </div>
          </div>

          <div className="stripe-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-[13px] font-medium text-[#1a2c44]">Net GST Billed</p>
              <span className="tabular-nums text-[11px] font-medium text-[#3c4f69]">
                CGST+SGST {formatINRCompact(metrics.cgstSgstTotal)} · IGST {formatINRCompact(metrics.igstTotal)}
              </span>
            </div>
            <p className="mt-1.5 tabular-nums text-[22px] font-semibold tracking-tight text-[#1a2c44]">
              {formatINR(metrics.netGstTotal)}
            </p>
            <div className="mt-3 flex items-end justify-between gap-2">
              <DeltaBadge value={14.2} suffix="vs last month" />
              <Sparkline data={metrics.gstSpark} color="#533afd" id="spark-gst" />
            </div>
          </div>
        </div>

        {/* Cashflow & Receivables Recharts Card */}
        <div className="stripe-card mt-5 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-[14px] font-semibold text-[#1a2c44]">Cashflow & Receivables</h3>
              <p className="text-[12px] text-[#3c4f69]">
                Monthly Collected vs. Pending INR volume with previous-period benchmark
              </p>
            </div>
            <div className="flex items-center gap-4 text-[12px] text-[#3c4f69]">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#533afd]" />
                Collected
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-[#d4dee9]" />
                Pending / Overdue
              </span>
              {showBenchmark && (
                <span className="flex items-center gap-1.5">
                  <span className="w-3 border-t-2 border-dashed border-[#675dff]" />
                  Previous period
                </span>
              )}
            </div>
          </div>

          <div className="h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3e8ee" />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#3c4f69', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val) => formatINRCompact(val)}
                  tick={{ fill: '#3c4f69', fontSize: 12 }}
                  width={56}
                />
                <Tooltip content={<CashflowTooltip />} cursor={{ fill: '#f4f7fa' }} />
                <Bar
                  dataKey="collected"
                  name="Collected"
                  fill="#533afd"
                  radius={[4, 4, 0, 0]}
                  barSize={timeframe === '1Y' ? 16 : 26}
                />
                <Bar
                  dataKey="pending"
                  name="Pending / Overdue"
                  fill="#d4dee9"
                  radius={[4, 4, 0, 0]}
                  barSize={timeframe === '1Y' ? 16 : 26}
                />
                {showBenchmark && (
                  <Line
                    type="monotone"
                    dataKey="previousPeriod"
                    name="Previous Period"
                    stroke="#675dff"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Actionable Overdue Alerts Strip */}
      <section aria-labelledby="overdue-heading" className="stripe-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e3e8ee] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-[6px] bg-rose-50 text-rose-700">
              <AlertTriangle className="h-3.5 w-3.5" />
            </span>
            <div>
              <h2 id="overdue-heading" className="text-[14px] font-semibold text-[#1a2c44]">
                Actionable Overdue Alerts
              </h2>
              <p className="text-[12px] text-[#3c4f69]">
                Dispatch a payment reminder or simulate customer settlement in real time.
              </p>
            </div>
          </div>
          <Link to="/invoices" className="text-[13px] font-medium text-[#533afd] hover:underline">
            View all invoices
          </Link>
        </div>

        {metrics.overdueInvoices.length === 0 ? (
          <div className="flex items-center justify-between px-5 py-6 text-[13px] text-[#3c4f69]">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>Zero overdue invoices. All past-due receivables have been settled.</span>
            </div>
            <Link to="/invoices" className="font-medium text-[#533afd] hover:underline">
              Review paid invoices
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-[#e3e8ee]">
            {metrics.overdueInvoices.map((inv) => {
              const remaining = round2(Math.max(0, inv.grandTotal - inv.amountPaid));
              return (
                <div
                  key={inv.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 transition duration-150 hover:bg-[#f4f7fa]/70"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/invoices?invoiceId=${inv.id}`)}
                      className="rounded-[6px] bg-[#f5f4ff] px-2.5 py-1 font-mono text-[12px] font-semibold text-[#533afd] ring-1 ring-[#533afd]/25 hover:bg-[#ebe8ff]"
                    >
                      {inv.invoiceNumber}
                    </button>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[13px] font-semibold text-[#1a2c44]">
                          {inv.clientName}
                        </span>
                        <span className="hidden font-mono text-[11px] text-[#3c4f69] sm:inline">
                          {inv.clientGstin}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[12px] text-[#3c4f69]">
                        Due {formatDate(inv.dueDate)}
                        {inv.amountPaid > 0 && (
                          <span className="ml-2 font-medium text-emerald-800 tabular-nums">
                            • Partial Paid {formatINR(inv.amountPaid)}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-right">
                      <p className="text-[11px] font-medium text-[#3c4f69]">Balance Due</p>
                      <p className="tabular-nums text-[14px] font-semibold text-rose-700">
                        {formatINR(remaining)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => sendReminder(inv.id)}
                        className="inline-flex items-center gap-1.5 rounded-[6px] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#1a2c44] ring-1 ring-[#d4dee9] transition duration-150 hover:bg-[#f4f7fa]"
                      >
                        <Bell className="h-3.5 w-3.5 text-[#3c4f69]" />
                        Send Reminder
                      </button>
                      <button
                        type="button"
                        onClick={() => recordPayment(inv.id, remaining, 'Quick Settlement')}
                        className="inline-flex items-center gap-1.5 rounded-[6px] bg-[#533afd] px-3 py-1.5 text-[12px] font-semibold text-white transition duration-150 hover:bg-[#675dff]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Paid
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
