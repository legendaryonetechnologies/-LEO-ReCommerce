import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Papa from 'papaparse';
import {
  Archive,
  Download,
  FileSpreadsheet,
  Plus,
  RotateCcw,
  ShoppingBag,
  Upload,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { hasPermission } from '../domain/permissions';
import { getRemainingEligibleQty } from '../domain/rules';
import { exportToCSV, exportToExcel, formatCurrency, formatDate, todayISO } from '../utils/format';
import { Badge, statusTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState, Modal, PageHeader } from '../components/ui/Common';
import { DataTable, type ColumnDef } from '../components/ui/DataTable';
import type { OrderLineRecord } from '../domain/types';

interface ParsedImportRow {
  orderId: string;
  channel: string;
  customerAlias: string;
  customerContact: string;
  sku: string;
  productName: string;
  category: string;
  lineQty: number;
  salePrice: number;
  taxAmount: number;
  fulfilmentDate: string;
  branchId: string;
  policySnapshotId: string;
  error?: string;
}

export function OrdersPage() {
  const navigate = useNavigate();
  const {
    orders,
    rmas,
    branches,
    policies,
    settings,
    currentRole,
    selectedBranchFilter,
    createOrderLine,
    importOrderLines,
    addToast,
  } = useAppStore();

  const canWrite = hasPermission(currentRole, 'orders:write');
  const canImport = hasPermission(currentRole, 'orders:import');

  const [channelFilter, setChannelFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const [form, setForm] = useState({
    orderId: '',
    channel: settings.dictionaries.channels[0] ?? 'Kaveri Direct Web',
    customerAlias: '',
    customerContact: '',
    sku: '',
    productName: '',
    category: settings.dictionaries.categories[0] ?? 'Audio & Wearables',
    branchId: settings.defaultBranchId,
    lineQty: 1,
    salePrice: 1999,
    taxAmount: 359.82,
    fulfilmentDate: todayISO(),
    policySnapshotId: policies[0]?.id ?? '',
    notes: '',
  });
  const [formError, setFormError] = useState('');

  const [importRows, setImportRows] = useState<ParsedImportRow[]>([]);
  const [importFileName, setImportFileName] = useState('');

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (!showArchived && o.archived) return false;
      if (selectedBranchFilter !== 'ALL' && o.branchId !== selectedBranchFilter) return false;
      if (channelFilter !== 'ALL' && o.channel !== channelFilter) return false;
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      return true;
    });
  }, [orders, showArchived, selectedBranchFilter, channelFilter, statusFilter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const res = createOrderLine({
      ...form,
      lineQty: Number(form.lineQty),
      salePrice: Number(form.salePrice),
      taxAmount: Number(form.taxAmount),
      source: 'Manual',
    });
    if (!res.ok) {
      setFormError(res.error ?? 'Could not save order line.');
      return;
    }
    addToast({ title: 'Order line added', message: `${res.data!.referenceId} (${res.data!.orderId}) saved.`, type: 'success' });
    setCreateOpen(false);
    setForm((f) => ({ ...f, orderId: '', customerAlias: '', customerContact: '', sku: '', productName: '', notes: '' }));
  };

  const handleCsvUpload = (file: File) => {
    setImportFileName(file.name);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const parsed: ParsedImportRow[] = results.data.map((r) => {
          const orderId = (r.orderId || r.order_id || r['Order ID'] || '').trim();
          const sku = (r.sku || r.SKU || '').trim();
          const qty = Number(r.lineQty || r.qty || r.quantity || 1);
          const price = Number(r.salePrice || r.price || 0);
          const tax = Number(r.taxAmount || r.tax || Math.round(price * qty * 0.18 * 100) / 100);
          let error: string | undefined;
          if (!orderId || !sku) error = 'Missing Order ID or SKU';
          else if (!Number.isFinite(qty) || qty <= 0) error = 'Invalid qty';
          else if (!Number.isFinite(price) || price < 0) error = 'Invalid price';
          return {
            orderId,
            channel: (r.channel || settings.dictionaries.channels[0] || 'Kaveri Direct Web').trim(),
            customerAlias: (r.customerAlias || r.customer || 'Demo Customer').trim(),
            customerContact: (r.customerContact || 'demo@example.invalid').trim(),
            sku,
            productName: (r.productName || r.product || sku).trim(),
            category: (r.category || settings.dictionaries.categories[0] || 'General').trim(),
            lineQty: qty,
            salePrice: price,
            taxAmount: tax,
            fulfilmentDate: (r.fulfilmentDate || todayISO()).trim(),
            branchId: settings.defaultBranchId,
            policySnapshotId: policies[0]?.id ?? 'pol-std14',
            error,
          };
        });
        setImportRows(parsed);
      },
    });
  };

  const downloadTemplate = () => {
    exportToCSV('leo-recommerce-orders-template.csv', [
      {
        orderId: 'IND-26-99001',
        channel: 'Kaveri Direct Web',
        customerAlias: 'Arjun Karthik',
        customerContact: 'arjun.k@example.invalid',
        sku: 'SKU-AUD-701',
        productName: 'Demo Studio Speaker Mini',
        category: 'Audio & Wearables',
        lineQty: 2,
        salePrice: 2499,
        taxAmount: 899.64,
        fulfilmentDate: todayISO(),
      },
    ]);
  };

  const runImport = () => {
    const valid = importRows.filter((r) => !r.error);
    if (!valid.length) {
      addToast({ title: 'No valid rows', message: 'Fix CSV errors before importing.', type: 'warning' });
      return;
    }
    const res = importOrderLines(valid.map(({ error: _, ...rest }) => rest));
    if (res.ok && res.data) {
      addToast({
        title: 'Import complete',
        message: `Imported ${res.data.imported} line(s), skipped ${res.data.skippedDuplicates} duplicate(s).`,
        type: 'success',
      });
      setImportRows([]);
      setImportOpen(false);
    }
  };

  const columns: ColumnDef<OrderLineRecord>[] = [
    {
      key: 'ref',
      header: 'Reference',
      sortValue: (r) => r.referenceId,
      render: (r) => (
        <div className="font-mono text-xs font-semibold text-charcoal-900 dark:text-white">{r.referenceId}</div>
      ),
    },
    {
      key: 'orderId',
      header: 'Order ID',
      sortValue: (r) => r.orderId,
      render: (r) => (
        <div>
          <Link to={`/orders/${r.id}`} className="font-mono text-xs font-bold text-coral-600 hover:underline dark:text-coral-400">
            {r.orderId}
          </Link>
          <div className="text-[11px] text-charcoal-500 dark:text-charcoal-400">{r.channel}</div>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer Alias',
      sortValue: (r) => r.customerAlias,
      render: (r) => (
        <div>
          <div className="text-xs font-medium">{r.customerAlias}</div>
          <div className="text-[11px] text-charcoal-400">{r.source}</div>
        </div>
      ),
    },
    {
      key: 'sku',
      header: 'SKU & Product',
      sortValue: (r) => r.sku,
      render: (r) => (
        <div className="max-w-[220px]">
          <div className="font-mono text-[11px] font-semibold text-lilac-700 dark:text-lilac-300">{r.sku}</div>
          <div className="truncate text-xs text-charcoal-600 dark:text-charcoal-300">{r.productName}</div>
        </div>
      ),
    },
    {
      key: 'qty',
      header: 'Qty (Elig.)',
      sortValue: (r) => r.lineQty,
      render: (r) => {
        const rem = getRemainingEligibleQty(r, rmas);
        return (
          <div className="tabular-nums text-xs">
            <span className="font-bold">{r.lineQty}</span>{' '}
            <span className={rem > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-charcoal-400'}>
              ({rem} left)
            </span>
          </div>
        );
      },
    },
    {
      key: 'price',
      header: 'Sale Price',
      sortValue: (r) => r.salePrice,
      render: (r) => (
        <div className="tabular-nums text-xs">
          <div className="font-semibold">{formatCurrency(r.salePrice, settings.currency)}</div>
          <div className="text-[10px] text-charcoal-400">+{formatCurrency(r.taxAmount, settings.currency)} tax</div>
        </div>
      ),
    },
    {
      key: 'date',
      header: 'Fulfilled',
      sortValue: (r) => r.fulfilmentDate,
      render: (r) => <span className="text-xs whitespace-nowrap">{formatDate(r.fulfilmentDate, settings.dateFormat)}</span>,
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
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button size="sm" variant="outline" onClick={() => navigate(`/orders/${r.id}`)}>
            View
          </Button>
          {getRemainingEligibleQty(r, rmas) > 0 && hasPermission(currentRole, 'rmas:write') && !r.archived && (
            <Button size="sm" variant="lilac" onClick={() => navigate(`/rmas?new=1&orderLineId=${r.id}`)}>
              <RotateCcw className="h-3 w-3" /> RMA
            </Button>
          )}
        </div>
      ),
    },
  ];

  const handleExport = (kind: 'csv' | 'xlsx') => {
    const data = filteredOrders.map((o) => ({
      Reference: o.referenceId,
      OrderID: o.orderId,
      Channel: o.channel,
      CustomerAlias: o.customerAlias,
      SKU: o.sku,
      Product: o.productName,
      LineQty: o.lineQty,
      RemainingEligibleQty: getRemainingEligibleQty(o, rmas),
      SalePriceINR: o.salePrice,
      TaxINR: o.taxAmount,
      FulfilmentDate: o.fulfilmentDate,
      Policy: o.policySnapshot.name,
      Status: o.status,
    }));
    if (kind === 'csv') exportToCSV('leo-recommerce-orders.csv', data);
    else exportToExcel('leo-recommerce-orders.xlsx', 'Order References', data);
    addToast({ title: `Exported ${kind.toUpperCase()}`, message: `${data.length} order line(s) exported.`, type: 'success' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Order & Product References"
        subtitle="Manual entry or deduplicated CSV import of fictional order lines with remaining eligible return quantities."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => handleExport('csv')}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => handleExport('xlsx')}>
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
            </Button>
            {canImport && (
              <Button size="sm" variant="lilac" onClick={() => setImportOpen(true)}>
                <Upload className="h-3.5 w-3.5" /> Import CSV
              </Button>
            )}
            {canWrite && (
              <Button size="sm" variant="primary" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Add Order Line
              </Button>
            )}
          </>
        }
      />

      <DataTable
        rows={filteredOrders}
        columns={columns}
        searchPlaceholder="Search Order ID, SKU, customer, product…"
        searchFilter={(r, q) =>
          r.orderId.toLowerCase().includes(q) ||
          r.sku.toLowerCase().includes(q) ||
          r.customerAlias.toLowerCase().includes(q) ||
          r.productName.toLowerCase().includes(q) ||
          r.referenceId.toLowerCase().includes(q)
        }
        onRowClick={(r) => navigate(`/orders/${r.id}`)}
        toolbarExtra={
          <>
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="h-9 rounded-lg border border-[#E5E3EE] bg-white px-2.5 text-xs dark:border-[#2C2F3D] dark:bg-[#14151C]"
            >
              <option value="ALL">All Channels</option>
              {settings.dictionaries.channels.map((ch) => (
                <option key={ch} value={ch}>{ch}</option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-lg border border-[#E5E3EE] bg-white px-2.5 text-xs dark:border-[#2C2F3D] dark:bg-[#14151C]"
            >
              <option value="ALL">All Statuses</option>
              <option value="Fulfilled">Fulfilled</option>
              <option value="Partially Returned">Partially Returned</option>
              <option value="Fully Returned">Fully Returned</option>
            </select>
            <button
              onClick={() => setShowArchived((s) => !s)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                showArchived
                  ? 'border-coral-400 bg-coral-50 text-coral-700 dark:bg-coral-500/15 dark:text-coral-300'
                  : 'border-[#E5E3EE] bg-white text-charcoal-600 dark:border-[#2C2F3D] dark:bg-[#14151C] dark:text-charcoal-300'
              }`}
            >
              <Archive className="h-3.5 w-3.5" /> Archived
            </button>
          </>
        }
        emptyState={
          <EmptyState
            icon={<ShoppingBag className="h-6 w-6" />}
            title="No order references match"
            description="Adjust your filters or add a new fictional order line to begin return tracking."
          />
        }
      />

      {/* Create Order Line Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Order Line Reference"
        subtitle="Duplicate Order ID + SKU combinations are automatically blocked."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Order ID *</label>
              <input required value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })} placeholder="e.g. IND-26-88901" className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Channel *</label>
              <select value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
                {settings.dictionaries.channels.map((ch) => <option key={ch} value={ch}>{ch}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Customer Alias *</label>
              <input required value={form.customerAlias} onChange={(e) => setForm({ ...form, customerAlias: e.target.value })} placeholder="Synthetic name/alias" className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Contact Alias</label>
              <input value={form.customerContact} onChange={(e) => setForm({ ...form, customerContact: e.target.value })} placeholder="alias@example.invalid" className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">SKU *</label>
              <input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="SKU-AUD-204" className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm font-mono dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Product Name *</label>
              <input required value={form.productName} onChange={(e) => setForm({ ...form, productName: e.target.value })} placeholder="Product description" className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Category</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
                {settings.dictionaries.categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Hub / Branch</label>
              <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Line Qty *</label>
              <input type="number" min={1} required value={form.lineQty} onChange={(e) => setForm({ ...form, lineQty: Number(e.target.value) })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm tabular-nums dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Unit Sale Price (INR) *</label>
              <input type="number" min={0} step="0.01" required value={form.salePrice} onChange={(e) => setForm({ ...form, salePrice: Number(e.target.value) })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm tabular-nums dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Line Tax (INR)</label>
              <input type="number" min={0} step="0.01" value={form.taxAmount} onChange={(e) => setForm({ ...form, taxAmount: Number(e.target.value) })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm tabular-nums dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Fulfilment Date *</label>
              <input type="date" required value={form.fulfilmentDate} onChange={(e) => setForm({ ...form, fulfilmentDate: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold">Return Policy Snapshot *</label>
              <select value={form.policySnapshotId} onChange={(e) => setForm({ ...form, policySnapshotId: e.target.value })} className="h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]">
                {policies.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.returnWindowDays}d window, {p.restockingFeePct}% restock fee)
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary">Save Order Line</Button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Fictional Order Lines (CSV)"
        subtitle="Preview rows, inspect validation errors, and deduplicate by Order ID + SKU before importing."
        maxWidth="max-w-4xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-lilac-300 bg-lilac-50/60 p-4 dark:border-lilac-500/30 dark:bg-lilac-500/10">
            <div>
              <div className="text-xs font-bold text-charcoal-900 dark:text-white">
                {importFileName ? `Selected: ${importFileName}` : 'Upload a CSV file'}
              </div>
              <div className="text-[11px] text-charcoal-500 dark:text-charcoal-300">
                Expected columns: orderId, channel, customerAlias, sku, productName, lineQty, salePrice, taxAmount, fulfilmentDate
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={downloadTemplate}>
                <Download className="h-3.5 w-3.5" /> Template
              </Button>
              <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-coral-500 px-3 text-xs font-medium text-white hover:bg-coral-600">
                <Upload className="h-3.5 w-3.5" /> Choose CSV
                <input
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleCsvUpload(f);
                  }}
                />
              </label>
            </div>
          </div>

          {importRows.length > 0 && (
            <div className="max-h-72 overflow-auto rounded-lg border border-[#E5E3EE] dark:border-[#2C2F3D]">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#FAF9FD] dark:bg-[#151720]">
                  <tr>
                    <th className="px-3 py-2">Order ID</th>
                    <th className="px-3 py-2">SKU</th>
                    <th className="px-3 py-2">Customer</th>
                    <th className="px-3 py-2">Qty</th>
                    <th className="px-3 py-2">Price</th>
                    <th className="px-3 py-2">Validation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEBF9] dark:divide-[#262836]">
                  {importRows.map((row, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-mono">{row.orderId || '—'}</td>
                      <td className="px-3 py-2 font-mono">{row.sku || '—'}</td>
                      <td className="px-3 py-2">{row.customerAlias}</td>
                      <td className="px-3 py-2 tabular-nums">{row.lineQty}</td>
                      <td className="px-3 py-2 tabular-nums">{formatCurrency(row.salePrice)}</td>
                      <td className="px-3 py-2">
                        {row.error ? (
                          <Badge tone="danger">{row.error}</Badge>
                        ) : (
                          <Badge tone="success">Ready</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setImportOpen(false)}>Close</Button>
            <Button variant="primary" disabled={importRows.filter((r) => !r.error).length === 0} onClick={runImport}>
              Import Valid Rows ({importRows.filter((r) => !r.error).length})
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
