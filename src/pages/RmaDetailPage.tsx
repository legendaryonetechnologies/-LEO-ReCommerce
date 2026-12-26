import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  PackageCheck,
  ReceiptIndianRupee,
  XCircle,
} from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { hasPermission } from '../domain/permissions';
import { getTotalReceivedQtyForRma } from '../domain/rules';
import { formatDate, formatDateTime } from '../utils/format';
import { Badge, statusTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, PageHeader } from '../components/ui/Common';

export function RmaDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    rmas,
    orders,
    inboundReceipts,
    inspections,
    restocks,
    refunds,
    settings,
    currentRole,
    updateRmaStatus,
    addToast,
  } = useAppStore();

  const [decisionNote, setDecisionNote] = useState('');

  const rma = rmas.find((r) => r.id === id);
  if (!rma) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-semibold">RMA record not found.</p>
        <Button className="mt-4" onClick={() => navigate('/rmas')}>Back to RMAs</Button>
      </Card>
    );
  }

  const order = orders.find((o) => o.id === rma.orderLineId);
  const linkedInbound = inboundReceipts.filter((i) => i.rmaId === rma.id);
  const linkedInspections = inspections.filter((i) => i.rmaId === rma.id);
  const linkedRestocks = restocks.filter((r) => r.rmaId === rma.id);
  const linkedRefunds = refunds.filter((r) => r.rmaId === rma.id);
  const totalReceived = getTotalReceivedQtyForRma(rma.id, inboundReceipts);

  const canApprove = hasPermission(currentRole, 'rmas:approve');
  const canInbound = hasPermission(currentRole, 'inbound:write');

  const handleDecision = (status: 'Approved' | 'Rejected') => {
    if (!decisionNote.trim()) {
      addToast({ title: 'Decision reason required', message: 'Enter a brief reason to preserve in the audit trail.', type: 'warning' });
      return;
    }
    updateRmaStatus(rma.id, status, decisionNote.trim());
    setDecisionNote('');
    addToast({ title: `${rma.rmaNumber} ${status}`, type: status === 'Approved' ? 'success' : 'warning' });
  };

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" onClick={() => navigate('/rmas')}>
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Return Requests
      </Button>

      <PageHeader
        title={rma.rmaNumber}
        subtitle={`${rma.reason} · Linked to ${order?.orderId ?? '—'} (${order?.sku ?? '—'})`}
        badge={
          <div className="flex items-center gap-2">
            <Badge tone={statusTone(rma.status)}>{rma.status}</Badge>
            <Badge tone={statusTone(rma.policyOutcome)}>{rma.policyOutcome}</Badge>
          </div>
        }
        actions={
          <>
            {canInbound && rma.status !== 'Rejected' && rma.status !== 'Cancelled' && (
              <Button size="sm" variant="outline" onClick={() => navigate(`/inbound?new=1&rmaId=${rma.id}`)}>
                <PackageCheck className="h-3.5 w-3.5" /> Log Inbound Receipt
              </Button>
            )}
            {linkedInbound.length > 0 && hasPermission(currentRole, 'inspections:write') && (
              <Button size="sm" variant="lilac" onClick={() => navigate(`/inspections?new=1&rmaId=${rma.id}&inboundId=${linkedInbound[0].id}`)}>
                <ClipboardCheck className="h-3.5 w-3.5" /> Inspect Item
              </Button>
            )}
            {hasPermission(currentRole, 'refunds:write') && (
              <Button size="sm" variant="primary" onClick={() => navigate(`/refunds?new=1&rmaId=${rma.id}`)}>
                <ReceiptIndianRupee className="h-3.5 w-3.5" /> Record Refund
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card className="p-5 space-y-4">
            <h2 className="text-sm font-bold text-charcoal-900 dark:text-white">RMA Details &amp; Policy Evaluation</h2>
            <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
              <div><div className="text-[11px] uppercase text-charcoal-400">Customer Alias</div><div className="font-semibold">{order?.customerAlias ?? '—'}</div></div>
              <div><div className="text-[11px] uppercase text-charcoal-400">Requested Qty</div><div className="font-bold tabular-nums">{rma.requestedQty} unit(s)</div></div>
              <div><div className="text-[11px] uppercase text-charcoal-400">Received Qty</div><div className="font-bold tabular-nums">{totalReceived} / {rma.requestedQty}</div></div>
              <div><div className="text-[11px] uppercase text-charcoal-400">Request Date</div><div className="font-medium">{formatDate(rma.requestDate, settings.dateFormat)}</div></div>
              <div><div className="text-[11px] uppercase text-charcoal-400">Resolution</div><div className="font-medium">{rma.preferredResolution}</div></div>
              <div><div className="text-[11px] uppercase text-charcoal-400">Assigned To</div><div className="font-medium">{rma.assignedTo}</div></div>
            </div>

            <div className="rounded-lg bg-[#FAF9FD] p-3.5 text-xs dark:bg-[#151720]">
              <div className="font-semibold text-charcoal-900 dark:text-white">Customer Issue Note</div>
              <p className="mt-1 text-charcoal-600 dark:text-charcoal-300">{rma.reasonDetail}</p>
              {rma.supportingNote && <p className="mt-1 text-charcoal-400">Supporting note: {rma.supportingNote}</p>}
            </div>

            {rma.supportingImageDataUrl && (
              <div>
                <div className="mb-1.5 text-xs font-semibold">Local Supporting Image Preview ({rma.supportingImageName})</div>
                <img src={rma.supportingImageDataUrl} alt="Supporting return preview" className="max-h-48 rounded-lg border border-[#E5E3EE] object-contain" />
              </div>
            )}

            <div className="rounded-lg border border-lilac-200 bg-lilac-50/70 p-3.5 text-xs dark:border-lilac-500/30 dark:bg-lilac-500/10">
              <div className="font-bold text-lilac-900 dark:text-lilac-200">Policy Outcome: {rma.policyOutcome}</div>
              <p className="mt-1 text-charcoal-700 dark:text-charcoal-300">{rma.policyExplanation}</p>
              {rma.decisionReason && (
                <p className="mt-2 font-medium text-charcoal-900 dark:text-white">
                  Reviewer Decision ({rma.reviewedBy}): {rma.decisionReason}
                </p>
              )}
            </div>

            {canApprove && (rma.status === 'Pending Review' || rma.status === 'Exception' || rma.status === 'Draft') && (
              <div className="rounded-xl border border-coral-200 bg-coral-50/50 p-4 dark:border-coral-500/30 dark:bg-coral-500/10">
                <div className="mb-2 text-xs font-bold text-charcoal-900 dark:text-white">Manual Review Decision</div>
                <input
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder="Enter approval/rejection reason (preserved in revision history)…"
                  className="mb-3 h-9 w-full rounded-lg border border-[#E5E3EE] bg-white px-3 text-sm dark:border-[#2C2F3D] dark:bg-[#14151C]"
                />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="primary" onClick={() => handleDecision('Approved')}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve RMA
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => handleDecision('Rejected')}>
                    <XCircle className="h-3.5 w-3.5" /> Reject RMA
                  </Button>
                </div>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 text-sm font-bold text-charcoal-900 dark:text-white">Revision &amp; Audit History</h2>
            <div className="space-y-3">
              {rma.revisions.map((rev) => (
                <div key={rev.version} className="flex gap-3 border-l-2 border-lilac-300 pl-3 text-xs dark:border-lilac-500/40">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold">v{rev.version}</span>
                      <Badge tone={statusTone(rev.status)}>{rev.status}</Badge>
                      <span className="text-charcoal-400">{rev.changedBy} · {formatDateTime(rev.changedAt)}</span>
                    </div>
                    <p className="mt-0.5 text-charcoal-600 dark:text-charcoal-300">{rev.note}</p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-4">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-charcoal-500">Linked Order Line</div>
            {order ? (
              <Link to={`/orders/${order.id}`} className="block rounded-lg border border-[#E5E3EE] p-3 hover:border-coral-300 dark:border-[#2C2F3D]">
                <div className="font-mono text-xs font-bold text-coral-600 dark:text-coral-400">{order.orderId}</div>
                <div className="mt-0.5 text-xs font-medium">{order.productName}</div>
                <div className="mt-0.5 font-mono text-[11px] text-charcoal-400">{order.sku}</div>
              </Link>
            ) : <span className="text-xs text-charcoal-400">Unavailable</span>}
          </Card>

          <Card className="p-4 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-charcoal-500">Downstream Records</div>
            <div className="space-y-1.5 text-xs">
              {linkedInbound.map((i) => (
                <Link key={i.id} to={`/inbound/${i.id}`} className="flex items-center justify-between rounded-lg bg-[#FAF9FD] px-3 py-2 hover:bg-lilac-100/60 dark:bg-[#151720] dark:hover:bg-charcoal-800">
                  <span className="font-mono font-semibold">Inbound: {i.referenceId}</span>
                  <Badge tone={statusTone(i.status)}>{i.status}</Badge>
                </Link>
              ))}
              {linkedInspections.map((i) => (
                <Link key={i.id} to={`/inspections/${i.id}`} className="flex items-center justify-between rounded-lg bg-[#FAF9FD] px-3 py-2 hover:bg-lilac-100/60 dark:bg-[#151720] dark:hover:bg-charcoal-800">
                  <span className="font-mono font-semibold">Inspect: {i.referenceId}</span>
                  <Badge tone={statusTone(i.grade)}>{i.grade}</Badge>
                </Link>
              ))}
              {linkedRestocks.map((r) => (
                <Link key={r.id} to={`/restock/${r.id}`} className="flex items-center justify-between rounded-lg bg-[#FAF9FD] px-3 py-2 hover:bg-lilac-100/60 dark:bg-[#151720] dark:hover:bg-charcoal-800">
                  <span className="font-mono font-semibold">Restock: {r.referenceId}</span>
                  <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                </Link>
              ))}
              {linkedRefunds.map((r) => (
                <Link key={r.id} to={`/refunds/${r.id}`} className="flex items-center justify-between rounded-lg bg-[#FAF9FD] px-3 py-2 hover:bg-lilac-100/60 dark:bg-[#151720] dark:hover:bg-charcoal-800">
                  <span className="font-mono font-semibold">Refund: {r.referenceId}</span>
                  <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                </Link>
              ))}
              {linkedInbound.length === 0 && linkedInspections.length === 0 && linkedRestocks.length === 0 && linkedRefunds.length === 0 && (
                <p className="py-2 text-charcoal-400">No downstream records yet.</p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
