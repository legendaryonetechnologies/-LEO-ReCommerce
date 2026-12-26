import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Download, FileSpreadsheet, Plus, ReceiptIndianRupee } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { hasPermission } from '../domain/permissions';
import { calculateRefundBreakdown } from '../domain/rules';
import { exportToCSV, exportToExcel, formatCurrency, formatDate, todayISO } from '../utils/format';
import { Badge, statusTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, Modal, PageHeader } from '../components/ui/Common';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import type { RefundPaymentLabel, RefundRecord } from '../domain/types';

const PAYMENT_LABELS: RefundPaymentLabel[] = [
  'Simulated Bank Transfer (IMPS/NEFT)',
  'Simulated UPI Refund',
  'Simulated Store Credit',
  'Simulated Card Reversal',
  'Exchange Value Offset',
];

export function RefundsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    refunds,
    rmas,
    orders,
    inspections,
    inboundReceipts,
    settings,
    currentRole,
    selectedBranchFilter,
    createRefund,
    addToast,
  } = useAppStore();

  const canWrite = hasPermission(currentRole, 'refunds:write');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(searchParams.get('new') === '1');

  const [form, setForm] = useState({
    rmaId: searchParams.get('rmaId') ?? rmas[0]?.id ?? '',
    qty: 1,
    paymentLabel: 'Simulated UPI Refund' as RefundPaymentLabel,
    recordedDate: todayISO(),
    rootCause: rmas[0]?.reason ?? 'Defective / DOA',
    simulatedRefNote: '',
  });
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setCreateOpen(true);
      const rmaId = searchParams.get('rmaId');
      if (rmaId) {
        const match = rmas.find((r) => r.id === rmaId);
        if (match) setForm((f) => ({ ...f, rmaId, qty: match.requestedQty, rootCause: match.reason }));
      }
    }
  }, [searchParams, rmas]);

  const selectedRma = rmas.find((r) => r.id === form.rmaId);
  const selectedOrder = selectedRma ? orders.find((o) => o.id === selectedRma.orderLineId) : undefined;
  const selectedInspection = selectedRma ? inspections.find((i) => i.rmaId === selectedRma.id) : undefined;
  const hasMissing = selectedRma
    ? inboundReceipts.some((i) => i.rmaId === selectedRma.id && i.missingItems && i.missingItems.toLowerCase() !== 'none')
    : false;

  const preview = useMemo(() => {
    if (!selectedOrder) return null;
    return calculateRefundBreakdown(selectedOrder, form.qty, selectedInspection, hasMissing);
  }, [selectedOrder, form.qty, selectedInspection, hasMissing]);

  const filtered = useMemo(() => {
    return refunds.filter((r) => {
      if (r.archived) return false;
      if (selectedBranchFilter !== 'ALL' && r.branchId !== selectedBranchFilter) return false;
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      return true;
    });
  }, [refunds, selectedBranchFilter, statusFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const res = createRefund({
      ...form,
      qty: Number(form.qty),
      submitForApproval: true,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Could not create refund record.');
      return;
    }
    addToast({ title: `Recorded ${res.data!.referenceId}`, message: 'Local simulated refund submitted for approval.', type: 'success' });
    setCreateOpen(false);
    setSearchParams({});
    navigate(`/refunds/${res.data!.id}`);
  };

  const columns: ColumnDef<RefundRecord>[] = [
    {
      key: 'ref',
      header: 'Refund ID',
      sortValue: (r) => r.referenceId,
      render: (r) => (
        <Link to={`/refunds/${r.id}`} className="font-mono text-xs font-bold text-coral-600 hover:underline dark:text-coral-400">
          {r.referenceId}
        </Link>
      ),
    },
    {
      key: 'rma',
      header: 'RMA',
      sortValue: (r) => rmas.find((m) => m.id === r.rmaId)?.rmaNumber ?? '',
      render: (r) => <span className="font-mono text-xs font-semibold">{rmas.find((m) => m.id === r.rmaId)?.rmaNumber ?? '—'}</span>,
    },
    {
      key: 'gross',
      header: 'Refundable',
      sortValue: (r) => r.grossRefundable,
      render: (r) => <span className="tabular-nums text-xs">{formatCurrency(r.grossRefundable, settings.currency)}</span>,
    },
    {
      key: 'ded',
      header: 'Deductions',
      sortValue: (r) => r.totalDeductions,
      render: (r) => (
        <span className="tabular-nums text-xs text-rose-600 dark:text-rose-400">
          {r.totalDeductions > 0 ? `-${formatCurrency(r.totalDeductions, settings.currency)}` : '—'}
        </span>
      ),
    },
    {
      key: 'net',
      header: 'Net Refund',
      sortValue: (r) => r.netRefundAmount,
      render: (r) => <span className="font-bold tabular-nums text-xs">{formatCurrency(r.netRefundAmount, settings.currency)}</span>,
    },
    {
      key: 'label',
      header: 'Payment Label (Sim.)',
      sortValue: (r) => r.paymentLabel,
      render: (r) => <span className="text-xs">{r.paymentLabel}</span>,
    },
    {
      key: 'date',
      header: 'Recorded',
      sortValue: (r) => r.recordedDate,
      render: (r) => <span className="text-xs whitespace-nowrap">{formatDate(r.recordedDate, settings.dateFormat)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (r) => r.status,
      render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge>,
    },
  ];

  const handleExport = (kind: 'csv' | 'xlsx') => {
    const data = filtered.map((r) => ({
      RefundID: r.referenceId,
      RMA: rmas.find((m) => m.id === r.rmaId)?.rmaNumber ?? '',
      Qty: r.qty,
      GrossRefundableINR: r.grossRefundable,
      DeductionsINR: r.totalDeductions,
      NetRefundINR: r.netRefundAmount,
      PaymentLabelSimulated: r.paymentLabel,
      Status: r.status,
      RecordedDate: r.recordedDate,
      RootCause: r.rootCause,
    }));
    if (kind === 'csv') exportToCSV('leo-recommerce-refunds.csv', data);
    else exportToExcel('leo-recommerce-refunds.xlsx', 'Refund Ledger', data);
    addToast({ title: `Exported ${kind.toUpperCase()}`, type: 'success' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Refund Records & Reconciliation"
        subtitle="Local refund accounting and simulated statuses only — no live payment gateway, bank transfer, or settlement."
        badge={<Badge tone="warning">Simulated Ledger</Badge>}
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => handleExport('csv')}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleExport('xlsx')}>
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
            </Button>
            {canWrite && (
              <Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Record Refund
              </Button>
            )}
          </>
        }
      />

      <DataTable
        rows={filtered}
        columns={columns}
        searchPlaceholder="Search refund ID, RMA, payment label, root cause…"
        searchFilter={(r, q) =>
          r.referenceId.toLowerCase().includes(q) ||
          r.paymentLabel.toLowerCase().includes(q) ||
          r.rootCause.toLowerCase().includes(q) ||
          (rmas.find((m) => m.id === r.rmaId)?.rmaNumber.toLowerCase().includes(q) ?? false)
        }
        onRowClick={(r) => navigate(`/refunds/${r.id}`)}
        toolbarExtra={
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#E5E3EE] bg-white px-2.5 text-xs dark:border-[#2C2F3D] dark:bg-[#14151C]"
          >
            <option value="ALL">All Statuses</option>
            <option value="Draft">Draft</option>
            <option value="Pending Approval">Pending Approval</option>
            <option value="Approved">Approved</option>
            <option value="Posted">Posted</option>
            <option value="Reversed">Reversed</option>
            <option value="Voided">Voided</option>
          </select>
        }
        emptyState={
          <EmptyState
            icon={<ReceiptIndianRupee className="h-6 w-6" />}
            title="No refund records found"
            description="Record a simulated local refund linked to an RMA to reconcile deductions."
          />
        }
      />

      <Modal
        open={createOpen}
        onClose={() => { setCreateOpen(false); setSearchParams({}); }}
        title="Record Simulated Refund Entry"
        subtitle="Calculated from saved order price snapshots and policy deduction rules. No real money moves."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Linked RMA *</label>
              <select
                required
                value={form.rmaId}
                onChange={(e) => {
                  const r = rmas.find((m) => m.id === e.target.value);
                  setForm({ ...form, rmaId: e.target.value, qty: r?.requestedQty ?? 1, rootCause: r?.reason ?? form.rootCause });
                }}
                className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]"
              >
                {rmas.filter((r) => !r.archived).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.rmaNumber} — {r.requestedQty} unit(s) [{r.status}]
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Quantity *</label>
              <input type="number" min={1} max={selectedRma?.requestedQty ?? 1} required value={form.qty} onChange={(e) => setForm({ ...form, qty: Number(e.target.value) })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm tabular-nums dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Recorded Date *</label>
              <input type="date" required value={form.recordedDate} onChange={(e) => setForm({ ...form, recordedDate: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Payment Label (Simulated)</label>
              <select value={form.paymentLabel} onChange={(e) => setForm({ ...form, paymentLabel: e.target.value as RefundPaymentLabel })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
                {PAYMENT_LABELS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Root Cause</label>
              <select value={form.rootCause} onChange={(e) => setForm({ ...form, rootCause: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
                {settings.dictionaries.returnReasons.map((rs) => <option key={rs} value={rs}>{rs}</option>)}
              </select>
            </div>
          </div>

          {preview && (
            <div className="rounded-xl border border-lilac-200 bg-lilac-50/70 p-4 text-xs dark:border-lilac-500/30 dark:bg-lilac-500/10 space-y-1.5">
              <div className="flex justify-between">
                <span>Gross Refundable (incl. proportional tax)</span>
                <strong className="tabular-nums">{formatCurrency(preview.grossRefundable, settings.currency)}</strong>
              </div>
              {preview.deductions.map((d) => (
                <div key={d.id} className="flex justify-between text-rose-700 dark:text-rose-300">
                  <span>{d.label} <span className="opacity-75">({d.ruleBasis})</span></span>
                  <span className="tabular-nums">-{formatCurrency(d.amount, settings.currency)}</span>
                </div>
              ))}
              <div className="flex justify-between border-t border-lilac-200 pt-1.5 text-sm font-bold dark:border-lilac-500/30">
                <span>Net Simulated Refund</span>
                <span className="tabular-nums text-coral-600 dark:text-coral-400">{formatCurrency(preview.netRefundAmount, settings.currency)}</span>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold">Reference Note</label>
            <input value={form.simulatedRefNote} onChange={(e) => setForm({ ...form, simulatedRefNote: e.target.value })} placeholder="Optional local demo reference ID…" className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Submit for Finance Approval</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
