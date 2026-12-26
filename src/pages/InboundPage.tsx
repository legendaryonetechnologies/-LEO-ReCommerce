import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Download, PackageCheck, Plus } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { hasPermission } from '../domain/permissions';
import { getTotalReceivedQtyForRma } from '../domain/rules';
import { exportToCSV, formatDate, todayISO } from '../utils/format';
import { Badge, statusTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, Modal, PageHeader } from '../components/ui/Common';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import type { InboundReceiptRecord, ReceivedCondition } from '../domain/types';

const CONDITIONS: ReceivedCondition[] = [
  'Sealed / Unopened',
  'Opened - Intact',
  'Minor Packaging Wear',
  'Visible Damage',
  'Missing Accessories',
  'Wrong Item',
];

export function InboundPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    inboundReceipts,
    rmas,
    settings,
    currentRole,
    selectedBranchFilter,
    createInboundReceipt,
    addToast,
  } = useAppStore();

  const canWrite = hasPermission(currentRole, 'inbound:write');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(searchParams.get('new') === '1');

  const eligibleRmas = useMemo(
    () => rmas.filter((r) => !r.archived && r.status !== 'Rejected' && r.status !== 'Cancelled'),
    [rmas]
  );

  const [form, setForm] = useState({
    rmaId: searchParams.get('rmaId') ?? eligibleRmas[0]?.id ?? '',
    packageRef: '',
    carrierLabel: settings.dictionaries.carriers[0] ?? 'Simulated BlueDart Express',
    receivedDate: todayISO(),
    actualQty: 1,
    receivedCondition: 'Opened - Intact' as ReceivedCondition,
    intakeWorker: settings.dictionaries.intakeWorkers[0] ?? 'Karthik Raj',
    missingItems: 'None',
    discrepancyNote: '',
    allowOverReceiptException: false,
  });
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setCreateOpen(true);
      const rmaId = searchParams.get('rmaId');
      if (rmaId) setForm((f) => ({ ...f, rmaId }));
    }
  }, [searchParams]);

  const selectedRma = rmas.find((r) => r.id === form.rmaId);
  const alreadyReceived = selectedRma ? getTotalReceivedQtyForRma(selectedRma.id, inboundReceipts) : 0;
  const remainingExpected = selectedRma ? Math.max(0, selectedRma.requestedQty - alreadyReceived) : 0;
  const isOver = Boolean(selectedRma && form.actualQty > remainingExpected);

  const filtered = useMemo(() => {
    return inboundReceipts.filter((i) => {
      if (i.archived) return false;
      if (selectedBranchFilter !== 'ALL' && i.branchId !== selectedBranchFilter) return false;
      if (statusFilter !== 'ALL' && i.status !== statusFilter) return false;
      return true;
    });
  }, [inboundReceipts, selectedBranchFilter, statusFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const res = createInboundReceipt({ ...form, actualQty: Number(form.actualQty) });
    if (!res.ok) {
      setFormError(res.error ?? 'Could not record receipt.');
      return;
    }
    addToast({
      title: `Recorded ${res.data!.referenceId}`,
      message: res.data!.isOverReceiptException ? 'Flagged as Over-Receipt Exception.' : 'Inbound receipt saved.',
      type: res.data!.isOverReceiptException ? 'warning' : 'success',
    });
    setCreateOpen(false);
    setSearchParams({});
    navigate(`/inbound/${res.data!.id}`);
  };

  const columns: ColumnDef<InboundReceiptRecord>[] = [
    {
      key: 'ref',
      header: 'Receipt Ref',
      sortValue: (r) => r.referenceId,
      render: (r) => (
        <Link to={`/inbound/${r.id}`} className="font-mono text-xs font-bold text-coral-600 hover:underline dark:text-coral-400">
          {r.referenceId}
        </Link>
      ),
    },
    {
      key: 'rma',
      header: 'RMA #',
      sortValue: (r) => rmas.find((m) => m.id === r.rmaId)?.rmaNumber ?? '',
      render: (r) => <span className="font-mono text-xs font-semibold">{rmas.find((m) => m.id === r.rmaId)?.rmaNumber ?? '—'}</span>,
    },
    {
      key: 'pkg',
      header: 'Package Ref',
      sortValue: (r) => r.packageRef,
      render: (r) => (
        <div>
          <div className="font-mono text-xs">{r.packageRef}</div>
          <div className="text-[11px] text-charcoal-400">{r.carrierLabel}</div>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Received Date',
      sortValue: (r) => r.receivedDate,
      render: (r) => <span className="text-xs whitespace-nowrap">{formatDate(r.receivedDate, settings.dateFormat)}</span>,
    },
    {
      key: 'qty',
      header: 'Actual / Exp.',
      sortValue: (r) => r.actualQty,
      render: (r) => (
        <span className={`font-bold tabular-nums text-xs ${r.isOverReceiptException ? 'text-rose-600 dark:text-rose-400' : ''}`}>
          {r.actualQty} / {r.expectedQty}
        </span>
      ),
    },
    {
      key: 'cond',
      header: 'Condition',
      sortValue: (r) => r.receivedCondition,
      render: (r) => <Badge tone={statusTone(r.receivedCondition)}>{r.receivedCondition}</Badge>,
    },
    {
      key: 'worker',
      header: 'Intake Worker',
      sortValue: (r) => r.intakeWorker,
      render: (r) => <span className="text-xs">{r.intakeWorker}</span>,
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
        <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); navigate(`/inbound/${r.id}`); }}>
          View
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inbound Returns"
        subtitle="Record partial receipts, missing items, and discrepancies. Over-receipts are blocked without an explicit exception flag."
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                exportToCSV(
                  'leo-recommerce-inbound.csv',
                  filtered.map((i) => ({
                    Reference: i.referenceId,
                    RMA: rmas.find((m) => m.id === i.rmaId)?.rmaNumber ?? '',
                    PackageRef: i.packageRef,
                    ReceivedDate: i.receivedDate,
                    ActualQty: i.actualQty,
                    ExpectedQty: i.expectedQty,
                    Condition: i.receivedCondition,
                    IntakeWorker: i.intakeWorker,
                    Status: i.status,
                  }))
                );
                addToast({ title: 'Exported Inbound CSV', type: 'success' });
              }}
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            {canWrite && (
              <Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Record Receipt
              </Button>
            )}
          </>
        }
      />

      <DataTable
        rows={filtered}
        columns={columns}
        searchPlaceholder="Search receipt ref, package ref, worker…"
        searchFilter={(r, q) =>
          r.referenceId.toLowerCase().includes(q) ||
          r.packageRef.toLowerCase().includes(q) ||
          r.intakeWorker.toLowerCase().includes(q) ||
          (rmas.find((m) => m.id === r.rmaId)?.rmaNumber.toLowerCase().includes(q) ?? false)
        }
        onRowClick={(r) => navigate(`/inbound/${r.id}`)}
        toolbarExtra={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#E5E3EE] bg-white px-2.5 text-xs dark:border-[#2C2F3D] dark:bg-[#14151C]"
          >
            <option value="ALL">All Statuses</option>
            <option value="Received">Received</option>
            <option value="Partial Receipt">Partial Receipt</option>
            <option value="Discrepancy Hold">Discrepancy Hold</option>
            <option value="Exception Approved">Exception Approved</option>
          </select>
        }
        emptyState={
          <EmptyState
            icon={<PackageCheck className="h-6 w-6" />}
            title="No inbound receipts found"
            description="Record an incoming return parcel linked to an approved RMA."
          />
        }
      />

      <Modal
        open={createOpen}
        onClose={() => { setCreateOpen(false); setSearchParams({}); }}
        title="Record Inbound Return Receipt"
        subtitle="Quantities above approved remaining RMA qty are blocked unless flagged as an exception."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold">Linked RMA *</label>
            <select required value={form.rmaId} onChange={(e) => setForm({ ...form, rmaId: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
              {eligibleRmas.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.rmaNumber} — {r.requestedQty} req ({getTotalReceivedQtyForRma(r.id, inboundReceipts)} rec) [{r.status}]
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Package Reference *</label>
              <input required value={form.packageRef} onChange={(e) => setForm({ ...form, packageRef: e.target.value })} placeholder="PKG-TN-90550" className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm font-mono dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Carrier Label (Simulated)</label>
              <select value={form.carrierLabel} onChange={(e) => setForm({ ...form, carrierLabel: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
                {settings.dictionaries.carriers.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Received Date *</label>
              <input type="date" required value={form.receivedDate} onChange={(e) => setForm({ ...form, receivedDate: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Actual Qty Received * (Remaining: {remainingExpected})</label>
              <input type="number" min={1} required value={form.actualQty} onChange={(e) => setForm({ ...form, actualQty: Number(e.target.value) })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm tabular-nums dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Received Condition *</label>
              <select value={form.receivedCondition} onChange={(e) => setForm({ ...form, receivedCondition: e.target.value as ReceivedCondition })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
                {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Intake Worker</label>
              <select value={form.intakeWorker} onChange={(e) => setForm({ ...form, intakeWorker: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
                {settings.dictionaries.intakeWorkers.map((w) => <option key={w} value={w}>{w}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Missing Items</label>
            <input value={form.missingItems} onChange={(e) => setForm({ ...form, missingItems: e.target.value })} placeholder="None or list missing accessories…" className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]" />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Discrepancy Note</label>
            <textarea rows={2} value={form.discrepancyNote} onChange={(e) => setForm({ ...form, discrepancyNote: e.target.value })} placeholder="Outer carton condition or quantity mismatch note…" className="w-full rounded-lg border border-[#E5E3EE] bg-white p-2.5 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]" />
          </div>

          {isOver && (
            <label className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
              <input
                type="checkbox"
                checked={form.allowOverReceiptException}
                onChange={(e) => setForm({ ...form, allowOverReceiptException: e.target.checked })}
                className="mt-0.5 rounded border-rose-400"
              />
              <span>
                <strong>Log as Over-Receipt Exception:</strong> Actual qty ({form.actualQty}) exceeds remaining approved qty ({remainingExpected}). Item will be placed on Discrepancy Hold for supervisor review.
              </span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Receipt</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
