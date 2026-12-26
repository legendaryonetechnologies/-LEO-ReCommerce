import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Columns3, Download, List, Plus, RotateCcw } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { evaluateReturnPolicy, getRemainingEligibleQty } from '../domain/rules';
import { hasPermission } from '../domain/permissions';
import { exportToCSV, formatDate, todayISO } from '../utils/format';
import { Badge, statusTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, EmptyState, Modal, PageHeader } from '../components/ui/Common';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import type { RmaRecord } from '../domain/types';

export function RmasPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    rmas,
    orders,
    settings,
    currentRole,
    selectedBranchFilter,
    createRma,
    addToast,
  } = useAppStore();

  const canWrite = hasPermission(currentRole, 'rmas:write');

  const [viewMode, setViewMode] = useState<'table' | 'board'>('table');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') ?? 'ALL');
  const [reasonFilter, setReasonFilter] = useState(searchParams.get('reason') ?? 'ALL');
  const [createOpen, setCreateOpen] = useState(searchParams.get('new') === '1');

  const initialOrderId = searchParams.get('orderLineId') ?? '';
  const [form, setForm] = useState({
    orderLineId: initialOrderId || orders.find((o) => !o.archived && getRemainingEligibleQty(o, rmas) > 0)?.id || '',
    requestedQty: 1,
    reason: settings.dictionaries.returnReasons[0] ?? 'Defective / DOA',
    reasonDetail: '',
    requestDate: todayISO(),
    supportingNote: '',
    supportingImageName: '',
    supportingImageDataUrl: '',
    priority: 'Normal' as 'Normal' | 'High' | 'Urgent',
    assignedTo: settings.dictionaries.inspectors[0] ?? 'Aravind Sundaram',
    preferredResolution: 'Refund' as 'Refund' | 'Exchange' | 'Store Credit',
    asDraft: false,
  });
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setCreateOpen(true);
      const ordId = searchParams.get('orderLineId');
      if (ordId) setForm((f) => ({ ...f, orderLineId: ordId }));
    }
    const st = searchParams.get('status');
    if (st) setStatusFilter(st);
    const rs = searchParams.get('reason');
    if (rs) setReasonFilter(rs);
  }, [searchParams]);

  const selectedOrder = orders.find((o) => o.id === form.orderLineId);
  const policyPreview = useMemo(() => {
    if (!selectedOrder) return null;
    return evaluateReturnPolicy(selectedOrder, form.requestedQty, form.requestDate, rmas);
  }, [selectedOrder, form.requestedQty, form.requestDate, rmas]);

  const filteredRmas = useMemo(() => {
    return rmas.filter((r) => {
      if (r.archived) return false;
      if (selectedBranchFilter !== 'ALL' && r.branchId !== selectedBranchFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (reasonFilter !== 'ALL' && r.reason !== reasonFilter) return false;
      return true;
    });
  }, [rmas, selectedBranchFilter, statusFilter, reasonFilter]);

  const handleImagePick = (file: File) => {
    if (file.size > 1.5 * 1024 * 1024) {
      addToast({ title: 'Image too large', message: 'Please select a local image under 1.5 MB for preview.', type: 'warning' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((f) => ({
        ...f,
        supportingImageName: file.name,
        supportingImageDataUrl: typeof reader.result === 'string' ? reader.result : '',
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const res = createRma(form);
    if (!res.ok) {
      setFormError(res.error ?? 'Could not create RMA.');
      return;
    }
    addToast({
      title: `Created ${res.data!.rmaNumber}`,
      message: `Policy outcome: ${res.data!.policyOutcome}`,
      type: res.data!.status === 'Exception' ? 'warning' : 'success',
    });
    setCreateOpen(false);
    setSearchParams({});
    navigate(`/rmas/${res.data!.id}`);
  };

  const columns: ColumnDef<RmaRecord>[] = [
    {
      key: 'rma',
      header: 'RMA #',
      sortValue: (r) => r.rmaNumber,
      render: (r) => (
        <Link to={`/rmas/${r.id}`} className="font-mono text-xs font-bold text-coral-600 hover:underline dark:text-coral-400">
          {r.rmaNumber}
        </Link>
      ),
    },
    {
      key: 'order',
      header: 'Original Order Line',
      sortValue: (r) => orders.find((o) => o.id === r.orderLineId)?.orderId ?? '',
      render: (r) => {
        const ord = orders.find((o) => o.id === r.orderLineId);
        return (
          <div>
            <div className="font-mono text-xs font-semibold">{ord?.orderId ?? '—'} · {ord?.sku ?? '—'}</div>
            <div className="text-[11px] text-charcoal-500 dark:text-charcoal-400">{ord?.customerAlias ?? '—'}</div>
          </div>
        );
      },
    },
    {
      key: 'qty',
      header: 'Qty',
      sortValue: (r) => r.requestedQty,
      render: (r) => <span className="font-bold tabular-nums text-xs">{r.requestedQty}</span>,
    },
    {
      key: 'reason',
      header: 'Reason',
      sortValue: (r) => r.reason,
      render: (r) => (
        <div className="max-w-[200px]">
          <div className="text-xs font-medium">{r.reason}</div>
          <div className="truncate text-[11px] text-charcoal-400">{r.reasonDetail}</div>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Request Date',
      sortValue: (r) => r.requestDate,
      render: (r) => <span className="text-xs whitespace-nowrap">{formatDate(r.requestDate, settings.dateFormat)}</span>,
    },
    {
      key: 'policy',
      header: 'Policy Outcome',
      sortValue: (r) => r.policyOutcome,
      render: (r) => <Badge tone={statusTone(r.policyOutcome)}>{r.policyOutcome}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (r) => r.status,
      render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); navigate(`/rmas/${r.id}`); }}>
          Open
        </Button>
      ),
    },
  ];

  const boardColumns = ['Pending Review', 'Exception', 'Approved', 'Partially Received', 'Received', 'Inspected', 'Completed', 'Rejected'];

  const handleExport = () => {
    exportToCSV(
      'leo-recommerce-rmas.csv',
      filteredRmas.map((r) => {
        const ord = orders.find((o) => o.id === r.orderLineId);
        return {
          RMA: r.rmaNumber,
          OrderID: ord?.orderId ?? '',
          SKU: ord?.sku ?? '',
          CustomerAlias: ord?.customerAlias ?? '',
          RequestedQty: r.requestedQty,
          Reason: r.reason,
          RequestDate: r.requestDate,
          PolicyOutcome: r.policyOutcome,
          Status: r.status,
          Resolution: r.preferredResolution,
        };
      })
    );
    addToast({ title: 'Exported RMAs CSV', type: 'success' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Return Requests & RMA"
        subtitle="Transparent rule-based policy checks with manual review, approve/reject decisions, and revision history."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-[#E5E3EE] bg-white p-0.5 dark:border-[#2C2F3D] dark:bg-[#1B1D26]">
              <button
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${viewMode === 'table' ? 'bg-charcoal-900 text-white dark:bg-coral-500' : 'text-charcoal-600 dark:text-charcoal-300'}`}
              >
                <List className="h-3.5 w-3.5" /> Table
              </button>
              <button
                onClick={() => setViewMode('board')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${viewMode === 'board' ? 'bg-charcoal-900 text-white dark:bg-coral-500' : 'text-charcoal-600 dark:text-charcoal-300'}`}
              >
                <Columns3 className="h-3.5 w-3.5" /> Board
              </button>
            </div>
            <Button size="sm" variant="outline" onClick={handleExport}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            {canWrite && (
              <Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> New RMA Request
              </Button>
            )}
          </>
        }
      />

      {viewMode === 'table' ? (
        <DataTable
          rows={filteredRmas}
          columns={columns}
          searchPlaceholder="Search RMA #, reason, detail…"
          searchFilter={(r, q) =>
            r.rmaNumber.toLowerCase().includes(q) ||
            r.reason.toLowerCase().includes(q) ||
            r.reasonDetail.toLowerCase().includes(q) ||
            (orders.find((o) => o.id === r.orderLineId)?.orderId.toLowerCase().includes(q) ?? false)
          }
          onRowClick={(r) => navigate(`/rmas/${r.id}`)}
          toolbarExtra={
            <>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 rounded-lg border border-[#E5E3EE] bg-white px-2.5 text-xs dark:border-[#2C2F3D] dark:bg-[#14151C]"
              >
                <option value="ALL">All Statuses</option>
                {boardColumns.map((s) => <option key={s} value={s}>{s}</option>)}
                <option value="Draft">Draft</option>
                <option value="Cancelled">Cancelled</option>
              </select>
              <select
                value={reasonFilter}
                onChange={(e) => setReasonFilter(e.target.value)}
                className="h-9 rounded-lg border border-[#E5E3EE] bg-white px-2.5 text-xs dark:border-[#2C2F3D] dark:bg-[#14151C]"
              >
                <option value="ALL">All Reasons</option>
                {settings.dictionaries.returnReasons.map((rs) => <option key={rs} value={rs}>{rs}</option>)}
              </select>
            </>
          }
          emptyState={
            <EmptyState
              icon={<RotateCcw className="h-6 w-6" />}
              title="No RMAs match your filters"
              description="Try clearing the status/reason filters or create a new RMA request."
            />
          }
        />
      ) : (
        <div className="flex gap-3.5 overflow-x-auto pb-4 scrollbar-thin">
          {boardColumns.map((colStatus) => {
            const colItems = filteredRmas.filter((r) => r.status === colStatus);
            return (
              <div
                key={colStatus}
                className="w-72 shrink-0 rounded-xl border border-[#E5E3EE] bg-[#FAF9FD] p-3 dark:border-[#2C2F3D] dark:bg-[#151720]"
              >
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-charcoal-800 dark:text-charcoal-100">{colStatus}</span>
                  <Badge tone={statusTone(colStatus)}>{colItems.length}</Badge>
                </div>
                <div className="space-y-2.5">
                  {colItems.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[#DFDCEA] py-6 text-center text-[11px] text-charcoal-400 dark:border-[#2C2F3D]">
                      Empty
                    </div>
                  ) : (
                    colItems.map((r) => {
                      const ord = orders.find((o) => o.id === r.orderLineId);
                      return (
                        <Card key={r.id} className="cursor-pointer p-3 transition-all hover:border-coral-400">
                          <div onClick={() => navigate(`/rmas/${r.id}`)}>
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-xs font-bold text-coral-600 dark:text-coral-400">{r.rmaNumber}</span>
                              <Badge tone={statusTone(r.policyOutcome)}>{r.policyOutcome}</Badge>
                            </div>
                            <div className="mt-1.5 text-xs font-semibold text-charcoal-900 dark:text-white">
                              {ord?.customerAlias ?? '—'} · {r.requestedQty} unit(s)
                            </div>
                            <div className="mt-0.5 text-[11px] text-charcoal-500 dark:text-charcoal-400">{r.reason}</div>
                            <div className="mt-2 flex items-center justify-between text-[10px] text-charcoal-400">
                              <span className="font-mono">{ord?.sku}</span>
                              <span>{formatDate(r.requestDate, settings.dateFormat)}</span>
                            </div>
                          </div>
                        </Card>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create RMA Modal */}
      <Modal
        open={createOpen}
        onClose={() => { setCreateOpen(false); setSearchParams({}); }}
        title="Create Return Request (RMA)"
        subtitle="Policy rules are evaluated transparently in real time before submission."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold">Original Order Line *</label>
            <select
              required
              value={form.orderLineId}
              onChange={(e) => setForm({ ...form, orderLineId: e.target.value })}
              className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]"
            >
              <option value="">Select an order line…</option>
              {orders.filter((o) => !o.archived).map((o) => {
                const rem = getRemainingEligibleQty(o, rmas);
                return (
                  <option key={o.id} value={o.id}>
                    {o.orderId} · {o.sku} · {o.customerAlias} ({rem} of {o.lineQty} eligible)
                  </option>
                );
              })}
            </select>
          </div>

          {policyPreview && (
            <div
              className={`rounded-xl border p-3.5 text-xs ${
                policyPreview.eligible
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'
                  : 'border-rose-200 bg-rose-50/70 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200'
              }`}
            >
              <div className="flex items-center justify-between font-bold">
                <span>Transparent Policy Check: {policyPreview.outcome}</span>
                <span>{policyPreview.daysSinceFulfilment}d / {policyPreview.windowDays}d window</span>
              </div>
              <p className="mt-1 opacity-90">{policyPreview.explanation}</p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Requested Qty *</label>
              <input
                type="number"
                min={1}
                required
                value={form.requestedQty}
                onChange={(e) => setForm({ ...form, requestedQty: Number(e.target.value) })}
                className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm tabular-nums dark:border-[#2C2F3D] dark:bg-[#14151C]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Request Date *</label>
              <input
                type="date"
                required
                value={form.requestDate}
                onChange={(e) => setForm({ ...form, requestDate: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Return Reason *</label>
              <select
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]"
              >
                {settings.dictionaries.returnReasons.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Preferred Resolution</label>
              <select
                value={form.preferredResolution}
                onChange={(e) => setForm({ ...form, preferredResolution: e.target.value as 'Refund' | 'Exchange' | 'Store Credit' })}
                className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]"
              >
                <option value="Refund">Refund</option>
                <option value="Exchange">Exchange</option>
                <option value="Store Credit">Store Credit</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Reason Detail / Customer Note *</label>
            <textarea
              required
              rows={2}
              value={form.reasonDetail}
              onChange={(e) => setForm({ ...form, reasonDetail: e.target.value })}
              placeholder="Describe the reported defect, fit issue, or discrepancy…"
              className="w-full rounded-lg border border-[#E5E3EE] bg-white p-2.5 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Supporting Local Image (Optional preview)</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImagePick(f);
                }}
                className="block w-full text-xs text-charcoal-500 file:mr-2 file:rounded-lg file:border-0 file:bg-lilac-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-lilac-800 hover:file:bg-lilac-200"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Assigned Owner</label>
              <select
                value={form.assignedTo}
                onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]"
              >
                {settings.dictionaries.inspectors.map((i) => <option key={i} value={i}>{i}</option>)}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Submit RMA Request</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
