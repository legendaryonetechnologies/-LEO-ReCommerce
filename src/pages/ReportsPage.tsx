import { useMemo, useState } from 'react';
import { BarChart3, Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppStore } from '../store/useAppStore';
import { computeDashboardMetrics, roundINR } from '../domain/rules';
import { exportToCSV, exportToExcel, exportToPDF, formatCurrency } from '../utils/format';
import { Button } from '../components/ui/Button';
import { Card, PageHeader } from '../components/ui/Common';
import { Badge } from '../components/ui/Badge';

const COLORS = ['#E85D4A', '#8F7AD0', '#10B981', '#F59E0B', '#38BDF8', '#64748B'];

export function ReportsPage() {
  const {
    orders,
    rmas,
    inboundReceipts,
    inspections,
    restocks,
    refunds,
    branches,
    settings,
  } = useAppStore();

  const [branchFilter, setBranchFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('2026-12-01');
  const [dateTo, setDateTo] = useState('2026-12-31');

  const filteredRmas = useMemo(
    () =>
      rmas.filter(
        (r) =>
          !r.archived &&
          (branchFilter === 'ALL' || r.branchId === branchFilter) &&
          r.requestDate >= dateFrom &&
          r.requestDate <= dateTo
      ),
    [rmas, branchFilter, dateFrom, dateTo]
  );

  const filteredInspections = useMemo(
    () =>
      inspections.filter(
        (i) =>
          !i.archived &&
          (branchFilter === 'ALL' || i.branchId === branchFilter) &&
          i.inspectedDate >= dateFrom &&
          i.inspectedDate <= dateTo
      ),
    [inspections, branchFilter, dateFrom, dateTo]
  );

  const filteredRefunds = useMemo(
    () =>
      refunds.filter(
        (rf) =>
          !rf.archived &&
          (branchFilter === 'ALL' || rf.branchId === branchFilter) &&
          rf.recordedDate >= dateFrom &&
          rf.recordedDate <= dateTo
      ),
    [refunds, branchFilter, dateFrom, dateTo]
  );

  const metrics = useMemo(
    () =>
      computeDashboardMetrics({
        orders,
        rmas: filteredRmas,
        inboundReceipts,
        inspections: filteredInspections,
        restocks,
        refunds: filteredRefunds,
        branchFilter,
      }),
    [orders, filteredRmas, inboundReceipts, filteredInspections, restocks, filteredRefunds, branchFilter]
  );

  const dispositionData = useMemo(() => {
    const map = new Map<string, { name: string; count: number; recovery: number }>();
    for (const i of filteredInspections) {
      if (!map.has(i.disposition)) map.set(i.disposition, { name: i.disposition, count: 0, recovery: 0 });
      const entry = map.get(i.disposition)!;
      entry.count += 1;
      entry.recovery = roundINR(entry.recovery + i.recoveryEstimate);
    }
    return Array.from(map.values());
  }, [filteredInspections]);

  const channelData = useMemo(() => {
    const map = new Map<string, { channel: string; orders: number; returns: number }>();
    for (const o of orders.filter((x) => !x.archived && (branchFilter === 'ALL' || x.branchId === branchFilter))) {
      if (!map.has(o.channel)) map.set(o.channel, { channel: o.channel, orders: 0, returns: 0 });
      map.get(o.channel)!.orders += o.lineQty;
    }
    for (const r of filteredRmas) {
      const ord = orders.find((o) => o.id === r.orderLineId);
      if (ord) {
        if (!map.has(ord.channel)) map.set(ord.channel, { channel: ord.channel, orders: 0, returns: 0 });
        map.get(ord.channel)!.returns += r.requestedQty;
      }
    }
    return Array.from(map.values());
  }, [orders, filteredRmas, branchFilter]);

  const exportRows = filteredRefunds.map((rf) => ({
    RefundID: rf.referenceId,
    RMA: rmas.find((r) => r.id === rf.rmaId)?.rmaNumber ?? '',
    Date: rf.recordedDate,
    RootCause: rf.rootCause,
    GrossINR: rf.grossRefundable,
    DeductionsINR: rf.totalDeductions,
    NetINR: rf.netRefundAmount,
    Status: rf.status,
    PaymentLabel: rf.paymentLabel,
  }));

  const handlePDF = () => {
    exportToPDF(
      'LEO ReCommerce — Returns & Refund Reconciliation Report',
      `Period: ${dateFrom} to ${dateTo} | Hub: ${branchFilter === 'ALL' ? 'All TN Hubs' : branches.find((b) => b.id === branchFilter)?.name ?? ''}`,
      ['Refund ID', 'RMA', 'Date', 'Root Cause', 'Gross (INR)', 'Deductions', 'Net Refund', 'Status'],
      exportRows.map((r) => [
        r.RefundID,
        r.RMA,
        r.Date,
        r.RootCause,
        r.GrossINR.toFixed(2),
        r.DeductionsINR.toFixed(2),
        r.NetINR.toFixed(2),
        r.Status,
      ]),
      settings,
      `leo-recommerce-report-${dateFrom}-to-${dateTo}.pdf`
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Analytics Centre"
        subtitle="Calculated directly from persisted browser records and active filter scope. Simulated financial values only."
        badge={<Badge tone="lilac">Live Derived</Badge>}
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => exportToCSV('leo-recommerce-report.csv', exportRows)}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => exportToExcel('leo-recommerce-report.xlsx', 'Refunds Report', exportRows)}>
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
            </Button>
            <Button size="sm" variant="lilac" onClick={handlePDF}>
              <FileText className="h-3.5 w-3.5" /> PDF Report
            </Button>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
          </>
        }
      />

      {/* Filter Bar */}
      <Card className="flex flex-wrap items-center gap-3 p-4 no-print">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-charcoal-500">Hub:</span>
          <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="h-8 rounded-lg border border-[#E5E3EE] bg-white px-2.5 text-xs dark:border-[#2C2F3D] dark:bg-[#14151C]">
            <option value="ALL">All Tamil Nadu Hubs</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-charcoal-500">From:</span>
          <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-8 rounded-lg border border-[#E5E3EE] bg-white px-2.5 text-xs dark:border-[#2C2F3D] dark:bg-[#14151C]" />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-charcoal-500">To:</span>
          <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-8 rounded-lg border border-[#E5E3EE] bg-white px-2.5 text-xs dark:border-[#2C2F3D] dark:bg-[#14151C]" />
        </div>
      </Card>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {[
          { label: 'Unit Return Rate', val: `${metrics.returnRatePct}%`, sub: `${metrics.totalReturnedUnits} / ${metrics.totalOrderUnits} units` },
          { label: 'Inspection Turnaround', val: `${metrics.avgInspectionTurnaroundDays} days`, sub: 'Receipt to grading avg' },
          { label: 'Recovery Value Est.', val: formatCurrency(metrics.recoveryValue, settings.currency), sub: 'Approved inspections' },
          { label: 'Net Refunds (Posted/Appr.)', val: formatCurrency(metrics.postedRefundTotal, settings.currency), sub: 'Simulated local ledger' },
        ].map((s) => (
          <Card key={s.label} className="p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-500">{s.label}</div>
            <div className="mt-1.5 text-2xl font-bold tabular-nums text-charcoal-900 dark:text-white">{s.val}</div>
            <div className="mt-0.5 text-[11px] text-charcoal-400">{s.sub}</div>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-1 text-sm font-bold flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-coral-500" /> Orders vs Returns by Channel
          </h2>
          <p className="mb-3 text-[11px] text-charcoal-500">Units fulfilled compared with active return requests</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={channelData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E3EE" vertical={false} />
                <XAxis dataKey="channel" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="orders" name="Ordered Units" fill="#8F7AD0" radius={[4, 4, 0, 0]} />
                <Bar dataKey="returns" name="Returned Units" fill="#E85D4A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-1 text-sm font-bold">Inspection Disposition &amp; Recovery Mix</h2>
          <p className="mb-3 text-[11px] text-charcoal-500">Approved &amp; pending inspection counts by disposition</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={dispositionData} dataKey="count" nameKey="name" innerRadius={52} outerRadius={86} paddingAngle={3}>
                  {dispositionData.map((d, idx) => (
                    <Cell key={d.name} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Underlying Financial Table */}
      <Card className="overflow-hidden">
        <div className="border-b border-[#E5E3EE] px-5 py-3.5 dark:border-[#2C2F3D]">
          <h2 className="text-sm font-bold">Refund Reconciliation Detail ({filteredRefunds.length} records)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9FD] text-[11px] uppercase text-charcoal-500 dark:bg-[#151720]">
              <tr>
                <th className="px-4 py-3">Refund ID</th>
                <th className="px-4 py-3">RMA</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Root Cause</th>
                <th className="px-4 py-3 text-right">Gross</th>
                <th className="px-4 py-3 text-right">Deductions</th>
                <th className="px-4 py-3 text-right">Net Refund</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEBF9] dark:divide-[#262836]">
              {exportRows.map((row) => (
                <tr key={row.RefundID}>
                  <td className="px-4 py-2.5 font-mono font-semibold text-coral-600">{row.RefundID}</td>
                  <td className="px-4 py-2.5 font-mono">{row.RMA}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap">{row.Date}</td>
                  <td className="px-4 py-2.5">{row.RootCause}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatCurrency(row.GrossINR, settings.currency)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-rose-600">-{formatCurrency(row.DeductionsINR, settings.currency)}</td>
                  <td className="px-4 py-2.5 text-right font-bold tabular-nums">{formatCurrency(row.NetINR, settings.currency)}</td>
                  <td className="px-4 py-2.5">{row.Status}</td>
                </tr>
              ))}
              {exportRows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-charcoal-400">
                    No refund records in this date range.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
