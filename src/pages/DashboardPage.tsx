import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  ClipboardCheck,
  Clock,
  PackageCheck,
  Plus,
  ReceiptIndianRupee,
  RotateCcw,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAppStore } from '../store/useAppStore';
import { computeDashboardMetrics } from '../domain/rules';
import { formatCurrency, formatDate, formatDateTime } from '../utils/format';
import { Badge, statusTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, PageHeader } from '../components/ui/Common';

const PIE_COLORS = ['#E85D4A', '#8F7AD0', '#38BDF8', '#10B981', '#F59E0B', '#64748B'];

export function DashboardPage() {
  const navigate = useNavigate();
  const {
    orders,
    rmas,
    inboundReceipts,
    inspections,
    restocks,
    refunds,
    activities,
    selectedBranchFilter,
    branches,
    settings,
  } = useAppStore();

  const metrics = useMemo(
    () =>
      computeDashboardMetrics({
        orders,
        rmas,
        inboundReceipts,
        inspections,
        restocks,
        refunds,
        branchFilter: selectedBranchFilter,
      }),
    [orders, rmas, inboundReceipts, inspections, restocks, refunds, selectedBranchFilter]
  );

  const inBranch = (branchId: string) =>
    selectedBranchFilter === 'ALL' || branchId === selectedBranchFilter;

  const exceptionItems = useMemo(() => {
    const items: { id: string; ref: string; kind: string; reason: string; badge: string; to: string; date: string }[] = [];
    for (const r of rmas.filter((x) => !x.archived && inBranch(x.branchId))) {
      if (r.status === 'Exception' || r.policyOutcome === 'Window Expired' || r.policyOutcome === 'Qty Exceeded') {
        if (r.status !== 'Rejected' && r.status !== 'Cancelled') {
          items.push({
            id: r.id,
            ref: r.rmaNumber,
            kind: 'RMA Policy',
            reason: r.policyExplanation,
            badge: r.policyOutcome,
            to: `/rmas/${r.id}`,
            date: r.requestDate,
          });
        }
      }
    }
    for (const i of inboundReceipts.filter((x) => !x.archived && inBranch(x.branchId))) {
      if (i.isOverReceiptException && !i.exceptionApprovedBy) {
        items.push({
          id: i.id,
          ref: i.referenceId,
          kind: 'Over-Receipt',
          reason: `Received ${i.actualQty} unit(s) vs ${i.expectedQty} expected. ${i.discrepancyNote ?? ''}`,
          badge: 'Discrepancy Hold',
          to: `/inbound/${i.id}`,
          date: i.receivedDate,
        });
      }
    }
    return items.slice(0, 6);
  }, [rmas, inboundReceipts, selectedBranchFilter]);

  const pendingApprovals = useMemo(() => {
    const list: { id: string; ref: string; type: string; detail: string; to: string; status: string }[] = [];
    rmas
      .filter((r) => !r.archived && inBranch(r.branchId) && r.status === 'Pending Review')
      .forEach((r) =>
        list.push({
          id: r.id,
          ref: r.rmaNumber,
          type: 'RMA Review',
          detail: `${r.reason} · ${r.requestedQty} unit(s)`,
          to: `/rmas/${r.id}`,
          status: r.status,
        })
      );
    inspections
      .filter((i) => !i.archived && inBranch(i.branchId) && i.status === 'Pending Approval')
      .forEach((i) =>
        list.push({
          id: i.id,
          ref: i.referenceId,
          type: 'Inspection',
          detail: `${i.grade} → ${i.disposition}`,
          to: `/inspections/${i.id}`,
          status: i.status,
        })
      );
    refunds
      .filter((rf) => !rf.archived && inBranch(rf.branchId) && rf.status === 'Pending Approval')
      .forEach((rf) =>
        list.push({
          id: rf.id,
          ref: rf.referenceId,
          type: 'Refund',
          detail: `${formatCurrency(rf.netRefundAmount, settings.currency)} · ${rf.paymentLabel}`,
          to: `/refunds/${rf.id}`,
          status: rf.status,
        })
      );
    return list.slice(0, 6);
  }, [rmas, inspections, refunds, selectedBranchFilter, settings.currency]);

  const statusBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of rmas.filter((x) => !x.archived && inBranch(x.branchId))) {
      counts.set(r.status, (counts.get(r.status) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [rmas, selectedBranchFilter]);

  const activeHubName =
    selectedBranchFilter === 'ALL'
      ? 'All Tamil Nadu Hubs'
      : branches.find((b) => b.id === selectedBranchFilter)?.name ?? 'Selected Hub';

  const kpis = [
    {
      label: 'Open Returns',
      value: metrics.openReturns,
      sub: `${metrics.returnRatePct}% unit return rate`,
      icon: RotateCcw,
      tone: 'text-coral-600 bg-coral-50 dark:bg-coral-500/15 dark:text-coral-300',
      to: '/rmas',
    },
    {
      label: 'Active Exceptions',
      value: metrics.exceptionCount,
      sub: `${metrics.pendingApprovals} approvals waiting`,
      icon: AlertTriangle,
      tone: 'text-rose-600 bg-rose-50 dark:bg-rose-500/15 dark:text-rose-300',
      to: '/rmas?status=Exception',
    },
    {
      label: 'Inspection Turnaround',
      value: `${metrics.avgInspectionTurnaroundDays}d`,
      sub: 'Avg receipt → grade',
      icon: Clock,
      tone: 'text-lilac-700 bg-lilac-100 dark:bg-lilac-500/15 dark:text-lilac-300',
      to: '/inspections',
    },
    {
      label: 'Restocked Units',
      value: metrics.restockedUnits,
      sub: 'Approved sellable credits',
      icon: Boxes,
      tone: 'text-emerald-700 bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-300',
      to: '/restock',
    },
    {
      label: 'Refund Records',
      value: formatCurrency(metrics.postedRefundTotal, settings.currency),
      sub: `${formatCurrency(metrics.pendingRefundTotal, settings.currency)} pending (sim.)`,
      icon: ReceiptIndianRupee,
      tone: 'text-sky-700 bg-sky-50 dark:bg-sky-500/15 dark:text-sky-300',
      to: '/refunds',
    },
    {
      label: 'Recovery Value',
      value: formatCurrency(metrics.recoveryValue, settings.currency),
      sub: 'Approved inspection est.',
      icon: TrendingUp,
      tone: 'text-charcoal-800 bg-charcoal-100 dark:bg-charcoal-700/50 dark:text-charcoal-100',
      to: '/reports',
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Exception-First Returns Board"
        subtitle={`Live operational snapshot · ${activeHubName} · Local browser dataset`}
        badge={<Badge tone="lilac">Demo Session</Badge>}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => navigate('/orders')}>
              <Plus className="h-3.5 w-3.5" /> Add / Import Order
            </Button>
            <Button variant="primary" size="sm" onClick={() => navigate('/rmas?new=1')}>
              <RotateCcw className="h-3.5 w-3.5" /> New RMA Request
            </Button>
          </>
        }
      />

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link
              key={kpi.label}
              to={kpi.to}
              className="group rounded-xl border border-[#E5E3EE] bg-white p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-coral-300 hover:shadow-panel dark:border-[#2C2F3D] dark:bg-[#1B1D26] dark:hover:border-coral-500/50"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-charcoal-500 dark:text-charcoal-400">
                  {kpi.label}
                </span>
                <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${kpi.tone}`}>
                  <Icon className="h-3.5 w-3.5" />
                </div>
              </div>
              <div className="mt-2.5 text-xl font-bold tracking-tight text-charcoal-900 tabular-nums dark:text-white">
                {kpi.value}
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-charcoal-500 dark:text-charcoal-400">
                <span className="truncate">{kpi.sub}</span>
                <ArrowRight className="h-3 w-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 text-coral-500" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Primary Workflow Strip */}
      <Card className="p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-charcoal-600 dark:text-charcoal-300">
            End-to-End Returns Pipeline
          </div>
          <span className="text-[11px] text-charcoal-500 dark:text-charcoal-400">
            Click any stage to open its working queue
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: '1. Orders', count: orders.filter((o) => !o.archived && inBranch(o.branchId)).length, to: '/orders', color: 'border-l-charcoal-600' },
            { label: '2. RMA Intake', count: rmas.filter((r) => !r.archived && inBranch(r.branchId)).length, to: '/rmas', color: 'border-l-coral-500' },
            { label: '3. Inbound', count: inboundReceipts.filter((i) => !i.archived && inBranch(i.branchId)).length, to: '/inbound', color: 'border-l-sky-500' },
            { label: '4. Inspection', count: inspections.filter((i) => !i.archived && inBranch(i.branchId)).length, to: '/inspections', color: 'border-l-lilac-500' },
            { label: '5. Restock', count: restocks.filter((r) => !r.archived && inBranch(r.branchId)).length, to: '/restock', color: 'border-l-emerald-500' },
            { label: '6. Refunds', count: refunds.filter((r) => !r.archived && inBranch(r.branchId)).length, to: '/refunds', color: 'border-l-amber-500' },
          ].map((stage) => (
            <Link
              key={stage.label}
              to={stage.to}
              className={`rounded-lg border border-[#E5E3EE] border-l-4 ${stage.color} bg-[#FAF9FD] px-3 py-2.5 transition-colors hover:bg-lilac-100/60 dark:border-[#2C2F3D] dark:bg-[#151720] dark:hover:bg-charcoal-800`}
            >
              <div className="text-[11px] font-semibold text-charcoal-600 dark:text-charcoal-300">{stage.label}</div>
              <div className="mt-0.5 text-lg font-bold tabular-nums text-charcoal-900 dark:text-white">{stage.count}</div>
            </Link>
          ))}
        </div>
      </Card>

      {/* Exception Board + Pending Approvals */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Card className="xl:col-span-7 overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5E3EE] bg-coral-50/50 px-5 py-3.5 dark:border-[#2C2F3D] dark:bg-coral-500/10">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-coral-600 dark:text-coral-400" />
              <h2 className="text-sm font-bold text-charcoal-900 dark:text-white">Exception &amp; Discrepancy Queue</h2>
              <Badge tone="danger">{exceptionItems.length}</Badge>
            </div>
            <Link to="/rmas?status=Exception" className="text-xs font-semibold text-coral-600 hover:underline dark:text-coral-400">
              View all
            </Link>
          </div>
          <div className="divide-y divide-[#EFEBF9] dark:divide-[#262836]">
            {exceptionItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-charcoal-500 dark:text-charcoal-400">
                No active policy or over-receipt exceptions in this hub.
              </div>
            ) : (
              exceptionItems.map((ex) => (
                <Link
                  key={`${ex.kind}-${ex.id}`}
                  to={ex.to}
                  className="flex flex-col gap-2 px-5 py-3.5 transition-colors hover:bg-lilac-50/60 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-charcoal-800/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-charcoal-900 dark:text-white">{ex.ref}</span>
                      <Badge tone={statusTone(ex.badge)}>{ex.badge}</Badge>
                      <span className="text-[11px] text-charcoal-400">{ex.kind} · {formatDate(ex.date, settings.dateFormat)}</span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-charcoal-600 dark:text-charcoal-300">{ex.reason}</p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-coral-600 dark:text-coral-400">
                    Review <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ))
            )}
          </div>
        </Card>

        <Card className="xl:col-span-5 overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#E5E3EE] bg-lilac-50/80 px-5 py-3.5 dark:border-[#2C2F3D] dark:bg-lilac-500/10">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-lilac-700 dark:text-lilac-300" />
              <h2 className="text-sm font-bold text-charcoal-900 dark:text-white">Pending Approvals</h2>
              <Badge tone="lilac">{pendingApprovals.length}</Badge>
            </div>
          </div>
          <div className="divide-y divide-[#EFEBF9] dark:divide-[#262836]">
            {pendingApprovals.length === 0 ? (
              <div className="p-8 text-center text-xs text-charcoal-500 dark:text-charcoal-400">
                No approvals waiting right now.
              </div>
            ) : (
              pendingApprovals.map((item) => (
                <Link
                  key={`${item.type}-${item.id}`}
                  to={item.to}
                  className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-lilac-50/50 dark:hover:bg-charcoal-800/40"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-charcoal-900 dark:text-white">{item.ref}</span>
                      <span className="rounded bg-charcoal-100 px-1.5 py-0.5 text-[10px] font-medium text-charcoal-600 dark:bg-charcoal-800 dark:text-charcoal-300">
                        {item.type}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-xs text-charcoal-500 dark:text-charcoal-400">{item.detail}</div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-lilac-600 dark:text-lilac-300" />
                </Link>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Charts + Activity */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-charcoal-900 dark:text-white">Return Root Causes</h2>
              <p className="text-[11px] text-charcoal-500 dark:text-charcoal-400">Click a bar to filter RMAs by reason</p>
            </div>
            <Link to="/reports" className="text-xs font-semibold text-lilac-700 hover:underline dark:text-lilac-300">
              Reports
            </Link>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.rootCauses.slice(0, 6)} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E3EE" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#777C92' }} />
                <YAxis type="category" dataKey="reason" width={120} tick={{ fontSize: 11, fill: '#585C70' }} />
                <Tooltip
                  contentStyle={{ borderRadius: 10, border: '1px solid #E5E3EE', fontSize: 12 }}
                />
                <Bar
                  dataKey="count"
                  fill="#E85D4A"
                  radius={[0, 6, 6, 0]}
                  cursor="pointer"
                  onClick={(entry) => {
                    const reason = (entry as { payload?: { reason?: string } })?.payload?.reason;
                    if (reason) {
                      navigate(`/rmas?reason=${encodeURIComponent(reason)}`);
                    }
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-3">
          <h2 className="text-sm font-bold text-charcoal-900 dark:text-white">RMA Status Mix</h2>
          <p className="mb-2 text-[11px] text-charcoal-500 dark:text-charcoal-400">Live count across current hub</p>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusBreakdown}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={42}
                  outerRadius={68}
                  paddingAngle={2}
                >
                  {statusBreakdown.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {statusBreakdown.slice(0, 6).map((s, idx) => (
              <span
                key={s.name}
                className="inline-flex items-center gap-1 rounded-full bg-charcoal-50 px-2 py-0.5 text-[10px] font-medium text-charcoal-700 dark:bg-charcoal-800 dark:text-charcoal-300"
              >
                <span className="h-2 w-2 rounded-full" style={{ background: PIE_COLORS[idx % PIE_COLORS.length] }} />
                {s.name}: {s.value}
              </span>
            ))}
          </div>
        </Card>

        <Card className="p-5 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-charcoal-900 dark:text-white">Recent Activity</h2>
            <PackageCheck className="h-4 w-4 text-charcoal-400" />
          </div>
          <div className="space-y-3 max-h-60 overflow-y-auto pr-1 scrollbar-thin">
            {activities.slice(0, 7).map((act) => (
              <div key={act.id} className="flex gap-2.5 text-xs">
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                    act.severity === 'danger'
                      ? 'bg-rose-500'
                      : act.severity === 'warning'
                        ? 'bg-amber-500'
                        : act.severity === 'success'
                          ? 'bg-emerald-500'
                          : 'bg-lilac-500'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-charcoal-900 dark:text-white truncate">{act.action}</span>
                    <span className="shrink-0 font-mono text-[10px] text-charcoal-400">{act.entityRef}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-charcoal-500 dark:text-charcoal-400">{act.summary}</p>
                  <span className="text-[10px] text-charcoal-400">
                    {act.actor} · {formatDateTime(act.timestamp)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
