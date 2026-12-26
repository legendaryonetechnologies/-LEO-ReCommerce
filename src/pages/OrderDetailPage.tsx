import { Link, useNavigate, useParams } from 'react-router-dom';
import { Archive, ArrowLeft, RotateCcw } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { getRemainingEligibleQty } from '../domain/rules';
import { hasPermission } from '../domain/permissions';
import { formatCurrency, formatDate, formatDateTime } from '../utils/format';
import { Badge, statusTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, PageHeader } from '../components/ui/Common';

export function OrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { orders, rmas, branches, settings, currentRole, archiveOrderLine, addToast } = useAppStore();

  const order = orders.find((o) => o.id === id);
  if (!order) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-semibold">Order line not found.</p>
        <Button className="mt-4" onClick={() => navigate('/orders')}>Back to Orders</Button>
      </Card>
    );
  }

  const branch = branches.find((b) => b.id === order.branchId);
  const linkedRmas = rmas.filter((r) => r.orderLineId === order.id);
  const remainingQty = getRemainingEligibleQty(order, rmas);
  const lineTotal = order.salePrice * order.lineQty + order.taxAmount;

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" onClick={() => navigate('/orders')}>
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Order References
      </Button>

      <PageHeader
        title={`${order.orderId} · ${order.sku}`}
        subtitle={`${order.productName} · Reference ${order.referenceId}`}
        badge={<Badge tone={statusTone(order.status)}>{order.status}</Badge>}
        actions={
          <>
            {remainingQty > 0 && hasPermission(currentRole, 'rmas:write') && !order.archived && (
              <Button variant="primary" size="sm" onClick={() => navigate(`/rmas?new=1&orderLineId=${order.id}`)}>
                <RotateCcw className="h-3.5 w-3.5" /> Create RMA Request
              </Button>
            )}
            {hasPermission(currentRole, 'records:archive') && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  archiveOrderLine(order.id, !order.archived);
                  addToast({ title: order.archived ? 'Order restored' : 'Order archived', type: 'info' });
                }}
              >
                <Archive className="h-3.5 w-3.5" /> {order.archived ? 'Restore' : 'Archive'}
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2 space-y-4">
          <h2 className="text-sm font-bold text-charcoal-900 dark:text-white">Line &amp; Financial Snapshot</h2>
          <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            <div><div className="text-[11px] uppercase text-charcoal-400">Customer Alias</div><div className="font-semibold">{order.customerAlias}</div></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Channel</div><div className="font-medium">{order.channel}</div></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Hub</div><div className="font-medium">{branch?.name ?? '—'}</div></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Ordered Qty</div><div className="font-bold tabular-nums">{order.lineQty} unit(s)</div></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Remaining Eligible</div><div className="font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{remainingQty} unit(s)</div></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Fulfilment Date</div><div className="font-medium">{formatDate(order.fulfilmentDate, settings.dateFormat)}</div></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Unit Price</div><div className="font-semibold tabular-nums">{formatCurrency(order.salePrice, settings.currency)}</div></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Line Tax</div><div className="font-semibold tabular-nums">{formatCurrency(order.taxAmount, settings.currency)}</div></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Gross Line Total</div><div className="font-bold tabular-nums text-coral-600 dark:text-coral-400">{formatCurrency(lineTotal, settings.currency)}</div></div>
          </div>

          <div className="rounded-xl border border-lilac-200 bg-lilac-50/70 p-4 dark:border-lilac-500/30 dark:bg-lilac-500/10">
            <div className="text-xs font-bold text-lilac-900 dark:text-lilac-200">
              Captured Return Policy Snapshot: {order.policySnapshot.name}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-4 text-xs text-charcoal-700 dark:text-charcoal-300">
              <span>Window: <strong>{order.policySnapshot.returnWindowDays} days</strong></span>
              <span>Restocking Fee: <strong>{order.policySnapshot.restockingFeePct}%</strong></span>
              <span>Damage Deduction: <strong>{order.policySnapshot.damageDeductionPct}%</strong></span>
              <span>Missing Item Fee: <strong>{formatCurrency(order.policySnapshot.missingItemFeeInr, settings.currency)}</strong></span>
            </div>
          </div>
          <div className="text-[11px] text-charcoal-400">
            Source: {order.source} · Created {formatDateTime(order.createdAt)} · Updated {formatDateTime(order.updatedAt)}
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-charcoal-900 dark:text-white">Linked RMAs ({linkedRmas.length})</h2>
          </div>
          {linkedRmas.length === 0 ? (
            <p className="text-xs text-charcoal-500 dark:text-charcoal-400">No return requests created for this line yet.</p>
          ) : (
            <div className="space-y-2.5">
              {linkedRmas.map((r) => (
                <Link
                  key={r.id}
                  to={`/rmas/${r.id}`}
                  className="block rounded-lg border border-[#E5E3EE] p-3 transition-colors hover:border-coral-300 hover:bg-lilac-50/40 dark:border-[#2C2F3D] dark:hover:bg-charcoal-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-coral-600 dark:text-coral-400">{r.rmaNumber}</span>
                    <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                  </div>
                  <div className="mt-1 text-xs text-charcoal-600 dark:text-charcoal-300">
                    {r.requestedQty} unit(s) · {r.reason}
                  </div>
                  <div className="mt-0.5 text-[11px] text-charcoal-400">{formatDate(r.requestDate, settings.dateFormat)}</div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
