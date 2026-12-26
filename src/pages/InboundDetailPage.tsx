import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ClipboardCheck } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { hasPermission } from '../domain/permissions';
import { formatDate, formatDateTime } from '../utils/format';
import { Badge, statusTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, PageHeader } from '../components/ui/Common';

export function InboundDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { inboundReceipts, rmas, inspections, settings, currentRole, approveInboundException, addToast } = useAppStore();

  const rec = inboundReceipts.find((i) => i.id === id);
  if (!rec) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-semibold">Inbound receipt not found.</p>
        <Button className="mt-4" onClick={() => navigate('/inbound')}>Back to Inbound</Button>
      </Card>
    );
  }

  const rma = rmas.find((r) => r.id === rec.rmaId);
  const linkedInspections = inspections.filter((i) => i.inboundId === rec.id);

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" onClick={() => navigate('/inbound')}>
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Inbound Returns
      </Button>

      <PageHeader
        title={rec.referenceId}
        subtitle={`Package ${rec.packageRef} · ${rec.carrierLabel}`}
        badge={<Badge tone={statusTone(rec.status)}>{rec.status}</Badge>}
        actions={
          <>
            {rec.isOverReceiptException && !rec.exceptionApprovedBy && hasPermission(currentRole, 'inbound:exception') && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  approveInboundException(rec.id);
                  addToast({ title: 'Exception approved', message: `${rec.referenceId} cleared for inspection.`, type: 'success' });
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve Exception
              </Button>
            )}
            {hasPermission(currentRole, 'inspections:write') && (
              <Button size="sm" variant="lilac" onClick={() => navigate(`/inspections?new=1&rmaId=${rec.rmaId}&inboundId=${rec.id}`)}>
                <ClipboardCheck className="h-3.5 w-3.5" /> Start Inspection
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2 space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            <div><div className="text-[11px] uppercase text-charcoal-400">Linked RMA</div><Link to={`/rmas/${rec.rmaId}`} className="font-mono font-bold text-coral-600 hover:underline">{rma?.rmaNumber ?? '—'}</Link></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Received Date</div><div className="font-medium">{formatDate(rec.receivedDate, settings.dateFormat)}</div></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Intake Worker</div><div className="font-medium">{rec.intakeWorker}</div></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Actual Qty</div><div className="font-bold tabular-nums">{rec.actualQty}</div></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Expected Qty</div><div className="font-bold tabular-nums">{rec.expectedQty}</div></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Condition</div><div><Badge tone={statusTone(rec.receivedCondition)}>{rec.receivedCondition}</Badge></div></div>
          </div>

          <div className="rounded-lg bg-[#FAF9FD] p-3.5 text-xs dark:bg-[#151720]">
            <div><strong>Missing Items:</strong> {rec.missingItems}</div>
            {rec.discrepancyNote && <div className="mt-1"><strong>Discrepancy Note:</strong> {rec.discrepancyNote}</div>}
            {rec.isOverReceiptException && (
              <div className="mt-2 font-semibold text-rose-600 dark:text-rose-400">
                Over-Receipt Exception Flagged {rec.exceptionApprovedBy ? `(Approved by ${rec.exceptionApprovedBy})` : '(Pending Supervisor Review)'}
              </div>
            )}
          </div>
          <div className="text-[11px] text-charcoal-400">Logged {formatDateTime(rec.createdAt)}</div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-sm font-bold">Linked Inspections ({linkedInspections.length})</h2>
          {linkedInspections.length === 0 ? (
            <p className="text-xs text-charcoal-400">Not inspected yet.</p>
          ) : (
            <div className="space-y-2">
              {linkedInspections.map((i) => (
                <Link key={i.id} to={`/inspections/${i.id}`} className="block rounded-lg border border-[#E5E3EE] p-3 hover:border-coral-300 dark:border-[#2C2F3D]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-coral-600">{i.referenceId}</span>
                    <Badge tone={statusTone(i.grade)}>{i.grade}</Badge>
                  </div>
                  <div className="mt-1 text-xs text-charcoal-500">{i.disposition} · {i.status}</div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
