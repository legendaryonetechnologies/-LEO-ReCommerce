import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ClipboardCheck, Download, Plus } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { hasPermission } from '../domain/permissions';
import { suggestDisposition, suggestRecoveryEstimate } from '../domain/rules';
import { exportToCSV, formatCurrency, formatDate, todayISO } from '../utils/format';
import { Badge, statusTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, EmptyState, Modal, PageHeader } from '../components/ui/Common';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import type { ChecklistItem, DispositionDecision, InspectionGrade, InspectionRecord } from '../domain/types';

const GRADES: InspectionGrade[] = [
  'A - Like New',
  'B - Minor Wear',
  'C - Refurbishable',
  'D - Damaged',
  'F - Unusable',
];

const DISPOSITIONS: DispositionDecision[] = ['Sellable', 'Refurbish', 'Quarantine', 'Recycle', 'Reject'];

const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { id: 'chk-1', label: 'Outer packaging & seals checked', result: 'Pass' },
  { id: 'chk-2', label: 'Functional / power bench test', result: 'Pass' },
  { id: 'chk-3', label: 'Cosmetic surface & wear inspection', result: 'Pass' },
  { id: 'chk-4', label: 'All accessories & manuals present', result: 'Pass' },
];

export function InspectionsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    inspections,
    inboundReceipts,
    rmas,
    orders,
    settings,
    currentRole,
    selectedBranchFilter,
    createInspection,
    addToast,
  } = useAppStore();

  const canWrite = hasPermission(currentRole, 'inspections:write');
  const [gradeFilter, setGradeFilter] = useState('ALL');
  const [createOpen, setCreateOpen] = useState(searchParams.get('new') === '1');

  const [form, setForm] = useState({
    inboundId: searchParams.get('inboundId') ?? inboundReceipts[0]?.id ?? '',
    checklistName: 'Standard ReCommerce QC Checklist v2',
    checklistItems: DEFAULT_CHECKLIST,
    grade: 'A - Like New' as InspectionGrade,
    defectNote: '',
    inspector: settings.dictionaries.inspectors[0] ?? 'Meenakshi Iyer',
    inspectedDate: todayISO(),
    recoveryEstimate: 0,
    disposition: 'Sellable' as DispositionDecision,
  });

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setCreateOpen(true);
      const inb = searchParams.get('inboundId');
      if (inb) setForm((f) => ({ ...f, inboundId: inb }));
    }
  }, [searchParams]);

  const selectedInbound = inboundReceipts.find((i) => i.id === form.inboundId);
  const selectedRma = selectedInbound ? rmas.find((r) => r.id === selectedInbound.rmaId) : undefined;
  const selectedOrder = selectedRma ? orders.find((o) => o.id === selectedRma.orderLineId) : undefined;

  useEffect(() => {
    if (selectedOrder && selectedInbound) {
      setForm((f) => ({
        ...f,
        recoveryEstimate: suggestRecoveryEstimate(selectedOrder, selectedInbound.actualQty, f.grade),
        disposition: suggestDisposition(f.grade),
      }));
    }
  }, [form.inboundId, form.grade]);

  const filtered = useMemo(() => {
    return inspections.filter((i) => {
      if (i.archived) return false;
      if (selectedBranchFilter !== 'ALL' && i.branchId !== selectedBranchFilter) return false;
      if (gradeFilter !== 'ALL' && i.grade !== gradeFilter) return false;
      return true;
    });
  }, [inspections, selectedBranchFilter, gradeFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInbound || !selectedRma) return;
    const res = createInspection({
      rmaId: selectedRma.id,
      inboundId: selectedInbound.id,
      inspectedQty: selectedInbound.actualQty,
      checklistName: form.checklistName,
      checklistItems: form.checklistItems,
      grade: form.grade,
      defectNote: form.defectNote,
      inspector: form.inspector,
      inspectedDate: form.inspectedDate,
      recoveryEstimate: Number(form.recoveryEstimate),
      disposition: form.disposition,
      submitForApproval: true,
    });
    if (!res.ok) {
      addToast({ title: 'Inspection failed', message: res.error, type: 'error' });
      return;
    }
    addToast({ title: `Saved ${res.data!.referenceId}`, message: 'Submitted for human disposition approval (no auto-certification).', type: 'success' });
    setCreateOpen(false);
    setSearchParams({});
    navigate(`/inspections/${res.data!.id}`);
  };

  const columns: ColumnDef<InspectionRecord>[] = [
    {
      key: 'ref',
      header: 'Inspection ID',
      sortValue: (r) => r.referenceId,
      render: (r) => (
        <Link to={`/inspections/${r.id}`} className="font-mono text-xs font-bold text-coral-600 hover:underline dark:text-coral-400">
          {r.referenceId}
        </Link>
      ),
    },
    {
      key: 'sku',
      header: 'RMA Item',
      sortValue: (r) => r.sku,
      render: (r) => (
        <div>
          <div className="font-mono text-xs font-semibold">{r.sku}</div>
          <div className="max-w-[200px] truncate text-[11px] text-charcoal-500">{r.productName}</div>
        </div>
      ),
    },
    {
      key: 'grade',
      header: 'Grade',
      sortValue: (r) => r.grade,
      render: (r) => <Badge tone={statusTone(r.grade)}>{r.grade}</Badge>,
    },
    {
      key: 'disp',
      header: 'Disposition',
      sortValue: (r) => r.disposition,
      render: (r) => <Badge tone={statusTone(r.disposition)}>{r.disposition}</Badge>,
    },
    {
      key: 'inspector',
      header: 'Inspector',
      sortValue: (r) => r.inspector,
      render: (r) => <span className="text-xs">{r.inspector}</span>,
    },
    {
      key: 'rec',
      header: 'Recovery Est.',
      sortValue: (r) => r.recoveryEstimate,
      render: (r) => <span className="font-semibold tabular-nums text-xs">{formatCurrency(r.recoveryEstimate, settings.currency)}</span>,
    },
    {
      key: 'date',
      header: 'Date',
      sortValue: (r) => r.inspectedDate,
      render: (r) => <span className="text-xs whitespace-nowrap">{formatDate(r.inspectedDate, settings.dateFormat)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      sortValue: (r) => r.status,
      render: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge>,
    },
  ];

  const gradeSummary = useMemo(
    () =>
      GRADES.map((g) => ({
        grade: g,
        count: filtered.filter((i) => i.grade === g).length,
      })),
    [filtered]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Inspection & Grading"
        subtitle="Human-verified condition grading panels (A–F) and disposition sign-off. No automatic condition certification."
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                exportToCSV(
                  'leo-recommerce-inspections.csv',
                  filtered.map((i) => ({
                    Reference: i.referenceId,
                    SKU: i.sku,
                    Grade: i.grade,
                    Disposition: i.disposition,
                    Inspector: i.inspector,
                    RecoveryEstimateINR: i.recoveryEstimate,
                    Status: i.status,
                    Date: i.inspectedDate,
                  }))
                );
                addToast({ title: 'Exported Inspections CSV', type: 'success' });
              }}
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            {canWrite && (
              <Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> New Inspection
              </Button>
            )}
          </>
        }
      />

      {/* Condition Grading Summary Panels */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {gradeSummary.map((gs) => (
          <Card
            key={gs.grade}
            className={`cursor-pointer p-3.5 transition-all hover:border-coral-300 ${gradeFilter === gs.grade ? 'ring-2 ring-coral-500' : ''}`}
          >
            <button className="w-full text-left" onClick={() => setGradeFilter(gradeFilter === gs.grade ? 'ALL' : gs.grade)}>
              <div className="text-[11px] font-semibold text-charcoal-500 dark:text-charcoal-400">{gs.grade}</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-charcoal-900 dark:text-white">{gs.count}</div>
            </button>
          </Card>
        ))}
      </div>

      <DataTable
        rows={filtered}
        columns={columns}
        searchPlaceholder="Search inspection ID, SKU, inspector…"
        searchFilter={(r, q) =>
          r.referenceId.toLowerCase().includes(q) ||
          r.sku.toLowerCase().includes(q) ||
          r.productName.toLowerCase().includes(q) ||
          r.inspector.toLowerCase().includes(q)
        }
        onRowClick={(r) => navigate(`/inspections/${r.id}`)}
        toolbarExtra={
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="h-9 rounded-lg border border-[#E5E3EE] bg-white px-2.5 text-xs dark:border-[#2C2F3D] dark:bg-[#14151C]"
          >
            <option value="ALL">All Grades</option>
            {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        }
        emptyState={
          <EmptyState
            icon={<ClipboardCheck className="h-6 w-6" />}
            title="No inspections found"
            description="Select an inbound receipt to complete a condition grading checklist."
          />
        }
      />

      <Modal
        open={createOpen}
        onClose={() => { setCreateOpen(false); setSearchParams({}); }}
        title="Condition Grading & Inspection"
        subtitle="Rule-based recovery estimates are suggestions only and require human review."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Inbound Receipt *</label>
              <select required value={form.inboundId} onChange={(e) => setForm({ ...form, inboundId: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
                {inboundReceipts.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.referenceId} ({i.packageRef}) · {i.actualQty} unit(s)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Inspector *</label>
              <select value={form.inspector} onChange={(e) => setForm({ ...form, inspector: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
                {settings.dictionaries.inspectors.map((ins) => <option key={ins} value={ins}>{ins}</option>)}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-[#E5E3EE] bg-[#FAF9FD] p-3.5 dark:border-[#2C2F3D] dark:bg-[#151720]">
            <div className="mb-2 text-xs font-bold text-charcoal-800 dark:text-charcoal-100">Condition Checklist</div>
            <div className="space-y-2">
              {form.checklistItems.map((item, idx) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>{item.label}</span>
                  <div className="flex gap-1">
                    {(['Pass', 'Fail', 'N/A'] as const).map((val) => (
                      <button
                        type="button"
                        key={val}
                        onClick={() => {
                          const next = [...form.checklistItems];
                          next[idx] = { ...next[idx], result: val };
                          setForm({ ...form, checklistItems: next });
                        }}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          item.result === val
                            ? val === 'Pass'
                              ? 'bg-emerald-600 text-white'
                              : val === 'Fail'
                                ? 'bg-rose-600 text-white'
                                : 'bg-charcoal-700 text-white'
                            : 'bg-white text-charcoal-600 border border-[#E5E3EE] dark:bg-charcoal-800 dark:text-charcoal-300 dark:border-charcoal-700'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Condition Grade *</label>
              <select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value as InspectionGrade })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
                {GRADES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Disposition Decision *</label>
              <select value={form.disposition} onChange={(e) => setForm({ ...form, disposition: e.target.value as DispositionDecision })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
                {DISPOSITIONS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Recovery Est. (INR, editable)</label>
              <input type="number" min={0} step="0.01" value={form.recoveryEstimate} onChange={(e) => setForm({ ...form, recoveryEstimate: Number(e.target.value) })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm tabular-nums dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Defect / Grading Note *</label>
            <textarea required rows={2} value={form.defectNote} onChange={(e) => setForm({ ...form, defectNote: e.target.value })} placeholder="Document bench test observations and justification for grade…" className="w-full rounded-lg border border-[#E5E3EE] bg-white p-2.5 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Submit for Human Approval</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
