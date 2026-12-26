import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Boxes, Download, Layers, Plus } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { hasPermission } from '../domain/permissions';
import { computeStockBySku } from '../domain/rules';
import { exportToCSV, formatDate } from '../utils/format';
import { Badge, statusTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, EmptyState, Modal, PageHeader } from '../components/ui/Common';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import type { RestockRecord } from '../domain/types';

export function RestockPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    restocks,
    inspections,
    rmas,
    stockMovements,
    settings,
    currentRole,
    selectedBranchFilter,
    createRestock,
    addToast,
  } = useAppStore();

  const canWrite = hasPermission(currentRole, 'restock:write');
  const [tab, setTab] = useState<'records' | 'ledger'>('records');
  const [createOpen, setCreateOpen] = useState(searchParams.get('new') === '1');

  const approvedInspections = useMemo(
    () => inspections.filter((i) => !i.archived && i.status === 'Approved'),
    [inspections]
  );

  const [form, setForm] = useState({
    inspectionId: searchParams.get('inspectionId') ?? approvedInspections[0]?.id ?? '',
    destinationBin: settings.dictionaries.bins[0] ?? 'CHN-A1-01',
    replacementOrderRef: '',
    actionType: 'Restock' as RestockRecord['actionType'],
    qty: 1,
    notes: '',
  });
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setCreateOpen(true);
      const insId = searchParams.get('inspectionId');
      if (insId) setForm((f) => ({ ...f, inspectionId: insId }));
    }
  }, [searchParams]);

  const selectedInspection = inspections.find((i) => i.id === form.inspectionId);

  const filteredRestocks = useMemo(() => {
    return restocks.filter((r) => {
      if (r.archived) return false;
      if (selectedBranchFilter !== 'ALL' && r.branchId !== selectedBranchFilter) return false;
      return true;
    });
  }, [restocks, selectedBranchFilter]);

  const skuLedger = useMemo(() => {
    const movs = stockMovements.filter((m) => selectedBranchFilter === 'ALL' || m.branchId === selectedBranchFilter);
    return computeStockBySku(movs);
  }, [stockMovements, selectedBranchFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!selectedInspection) return;
    const res = createRestock({
      rmaId: selectedInspection.rmaId,
      inspectionId: selectedInspection.id,
      destinationBin: form.destinationBin,
      replacementOrderRef: form.replacementOrderRef.trim() || undefined,
      actionType: form.actionType,
      qty: Number(form.qty),
      notes: form.notes,
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Could not create restock record.');
      return;
    }
    addToast({ title: `Created ${res.data!.referenceId}`, message: 'Ready for credit posting review.', type: 'success' });
    setCreateOpen(false);
    setSearchParams({});
    navigate(`/restock/${res.data!.id}`);
  };

  const columns: ColumnDef<RestockRecord>[] = [
    {
      key: 'ref',
      header: 'Reference',
      sortValue: (r) => r.referenceId,
      render: (r) => (
        <Link to={`/restock/${r.id}`} className="font-mono text-xs font-bold text-coral-600 hover:underline dark:text-coral-400">
          {r.referenceId}
        </Link>
      ),
    },
    {
      key: 'rma',
      header: 'RMA',
      sortValue: (r) => rmas.find((m) => m.id === r.rmaId)?.rmaNumber ?? '',
      render: (r) => <span className="font-mono text-xs">{rmas.find((m) => m.id === r.rmaId)?.rmaNumber ?? '—'}</span>,
    },
    {
      key: 'sku',
      header: 'SKU / Action',
      sortValue: (r) => r.sku,
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-semibold">{r.sku}</div>
          <div className="text-[11px] text-charcoal-500">{r.actionType}</div>
        </div>
      ),
    },
    {
      key: 'disp',
      header: 'Disposition',
      sortValue: (r) => r.disposition,
      render: (r) => <Badge tone={statusTone(r.disposition)}>{r.disposition}</Badge>,
    },
    {
      key: 'bin',
      header: 'Dest. Bin',
      sortValue: (r) => r.destinationBin,
      render: (r) => <span className="font-mono text-xs">{r.destinationBin}</span>,
    },
    {
      key: 'mov',
      header: 'Movement Ref',
      render: (r) => <span className="font-mono text-[11px] text-lilac-700 dark:text-lilac-300">{r.stockMovementRef}</span>,
    },
    {
      key: 'exch',
      header: 'Replacement Ref',
      render: (r) => <span className="font-mono text-[11px] text-charcoal-500">{r.replacementOrderRef ?? '—'}</span>,
    },
    {
      key: 'qty',
      header: 'Qty',
      sortValue: (r) => r.qty,
      render: (r) => <span className="font-bold tabular-nums text-xs">{r.qty}</span>,
    },
    {
      key: 'status',
      header: 'Review Status',
      sortValue: (r) => r.status,
      render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge>,
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Restock & Exchange"
        subtitle="Restore only approved Sellable items to available inventory, track exchanges, and block duplicate stock credits."
        actions={
          <>
            <div className="inline-flex rounded-lg border border-[#E5E3EE] bg-white p-0.5 dark:border-[#2C2F3D] dark:bg-[#1B1D26]">
              <button onClick={() => setTab('records')} className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${tab === 'records' ? 'bg-charcoal-900 text-white dark:bg-coral-500' : 'text-charcoal-600 dark:text-charcoal-300'}`}>
                <Boxes className="h-3.5 w-3.5" /> Restock Queue
              </button>
              <button onClick={() => setTab('ledger')} className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${tab === 'ledger' ? 'bg-charcoal-900 text-white dark:bg-coral-500' : 'text-charcoal-600 dark:text-charcoal-300'}`}>
                <Layers className="h-3.5 w-3.5" /> Stock Buckets
              </button>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                exportToCSV(
                  'leo-recommerce-restock.csv',
                  filteredRestocks.map((r) => ({
                    Ref: r.referenceId,
                    SKU: r.sku,
                    Disposition: r.disposition,
                    Bin: r.destinationBin,
                    MovementRef: r.stockMovementRef,
                    Qty: r.qty,
                    Status: r.status,
                    CreditPosted: r.creditPosted,
                    Date: formatDate(r.createdAt),
                  }))
                );
                addToast({ title: 'Exported Restock CSV', type: 'success' });
              }}
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            {canWrite && (
              <Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> New Restock / Move
              </Button>
            )}
          </>
        }
      />

      {tab === 'records' ? (
        <DataTable
          rows={filteredRestocks}
          columns={columns}
          searchPlaceholder="Search restock ref, SKU, bin, replacement order…"
          searchFilter={(r, q) =>
            r.referenceId.toLowerCase().includes(q) ||
            r.sku.toLowerCase().includes(q) ||
            r.destinationBin.toLowerCase().includes(q) ||
            (r.replacementOrderRef?.toLowerCase().includes(q) ?? false)
          }
          onRowClick={(r) => navigate(`/restock/${r.id}`)}
          emptyState={
            <EmptyState
              icon={<Boxes className="h-6 w-6" />}
              title="No restock records yet"
              description="Approved inspections can be routed into sellable restock, quarantine, or recycle moves."
            />
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="border-b border-[#E5E3EE] px-5 py-3.5 dark:border-[#2C2F3D]">
            <h2 className="text-sm font-bold">Stock Bucket Reconciliation by SKU</h2>
            <p className="text-xs text-charcoal-500">Distinguishes Available, Returned, Held, Reserved, Dispatched, and Damaged buckets.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9FD] text-[11px] uppercase text-charcoal-500 dark:bg-[#151720]">
                <tr>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3 text-right">Available</th>
                  <th className="px-4 py-3 text-right">Returned</th>
                  <th className="px-4 py-3 text-right">Held</th>
                  <th className="px-4 py-3 text-right">Damaged</th>
                  <th className="px-4 py-3 text-right">Net Sellable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEBF9] dark:divide-[#262836]">
                {skuLedger.map((s) => (
                  <tr key={s.sku}>
                    <td className="px-4 py-3 font-mono font-semibold text-lilac-700 dark:text-lilac-300">{s.sku}</td>
                    <td className="px-4 py-3">{s.productName}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">{s.buckets.Available}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{s.buckets.Returned}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-amber-700 dark:text-amber-400">{s.buckets.Held}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-rose-700 dark:text-rose-400">{s.buckets.Damaged}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{s.netSellable}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={createOpen}
        onClose={() => { setCreateOpen(false); setSearchParams({}); }}
        title="Create Restock or Disposition Move"
        subtitle="Non-sellable dispositions are automatically blocked from Restock actions."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {formError}
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold">Approved Inspection *</label>
            <select required value={form.inspectionId} onChange={(e) => setForm({ ...form, inspectionId: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
              {approvedInspections.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.referenceId} · {i.sku} ({i.grade} → {i.disposition})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Action Type *</label>
              <select value={form.actionType} onChange={(e) => setForm({ ...form, actionType: e.target.value as RestockRecord['actionType'] })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
                <option value="Restock">Restock (Sellable Only)</option>
                <option value="Exchange">Exchange</option>
                <option value="Quarantine Move">Quarantine Move</option>
                <option value="Write-Off / Recycle">Write-Off / Recycle</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Destination Bin *</label>
              <select value={form.destinationBin} onChange={(e) => setForm({ ...form, destinationBin: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm font-mono dark:border-[#2C2F3D] dark:bg-[#14151C]">
                {settings.dictionaries.bins.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Quantity *</label>
              <input type="number" min={1} required value={form.qty} onChange={(e) => setForm({ ...form, qty: Number(e.target.value) })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm tabular-nums dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Replacement Order Ref (Optional)</label>
              <input value={form.replacementOrderRef} onChange={(e) => setForm({ ...form, replacementOrderRef: e.target.value })} placeholder="IND-26-89010-EX" className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm font-mono dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Notes</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-lg border border-[#E5E3EE] bg-white p-2.5 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Create Record</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
