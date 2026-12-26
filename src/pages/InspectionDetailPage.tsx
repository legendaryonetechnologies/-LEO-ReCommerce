import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Boxes, CheckCircle2, XCircle } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { hasPermission } from '../domain/permissions';
import { formatCurrency, formatDate } from '../utils/format';
import { Badge, statusTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, PageHeader } from '../components/ui/Common';

export function InspectionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { inspections, rmas, inboundReceipts, settings, currentRole, reviewInspection, addToast } = useAppStore();

  const ins = inspections.find((i) => i.id === id);
  if (!ins) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-semibold">Inspection record not found.</p>
        <Button className="mt-4" onClick={() => navigate('/inspections')}>Back to Inspections</Button>
      </Card>
    );
  }

  const rma = rmas.find((r) => r.id === ins.rmaId);
  const inbound = inboundReceipts.find((i) => i.id === ins.inboundId);
  const canApprove = hasPermission(currentRole, 'inspections:approve');

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" onClick={() => navigate('/inspections')}>
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Inspection &amp; Grading
      </Button>

      <PageHeader
        title={`${ins.referenceId} · ${ins.sku}`}
        subtitle={`${ins.productName} · Inspected by ${ins.inspector}`}
        badge={
          <div className="flex gap-2">
            <Badge tone={statusTone(ins.grade)}>{ins.grade}</Badge>
            <Badge tone={statusTone(ins.disposition)}>{ins.disposition}</Badge>
            <Badge tone={statusTone(ins.status)}>{ins.status}</Badge>
          </div>
        }
        actions={
          <>
            {canApprove && ins.status === 'Pending Approval' && (
              <>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    reviewInspection(ins.id, 'Approved');
                    addToast({ title: `${ins.referenceId} approved`, type: 'success' });
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve Disposition
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    reviewInspection(ins.id, 'Rejected');
                    addToast({ title: `${ins.referenceId} rejected`, type: 'warning' });
                  }}
                >
                  <XCircle className="h-3.5 w-3.5" /> Reject
                </Button>
              </>
            )}
            {ins.status === 'Approved' && hasPermission(currentRole, 'restock:write') && (
              <Button size="sm" variant="lilac" onClick={() => navigate(`/restock?new=1&inspectionId=${ins.id}`)}>
                <Boxes className="h-3.5 w-3.5" /> Create Restock / Move
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2 space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            <div><div className="text-[11px] uppercase text-charcoal-400">RMA</div><Link to={`/rmas/${ins.rmaId}`} className="font-mono font-bold text-coral-600 hover:underline">{rma?.rmaNumber ?? '—'}</Link></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Inbound Ref</div><Link to={`/inbound/${ins.inboundId}`} className="font-mono font-semibold text-lilac-700 hover:underline dark:text-lilac-300">{inbound?.referenceId ?? '—'}</Link></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Date</div><div className="font-medium">{formatDate(ins.inspectedDate, settings.dateFormat)}</div></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Inspected Qty</div><div className="font-bold tabular-nums">{ins.inspectedQty} unit(s)</div></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Recovery Est.</div><div className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">{formatCurrency(ins.recoveryEstimate, settings.currency)}</div></div>
            <div><div className="text-[11px] uppercase text-charcoal-400">Approved By</div><div className="font-medium">{ins.approvedBy ?? 'Pending'}</div></div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-charcoal-500">{ins.checklistName}</h3>
            <div className="divide-y divide-[#EFEBF9] rounded-lg border border-[#E5E3EE] dark:divide-[#262836] dark:border-[#2C2F3D]">
              {ins.checklistItems.map((c) => (
                <div key={c.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                  <div>
                    <div className="font-medium">{c.label}</div>
                    {c.note && <div className="text-[11px] text-charcoal-400">{c.note}</div>}
                  </div>
                  <Badge tone={c.result === 'Pass' ? 'success' : c.result === 'Fail' ? 'danger' : 'neutral'}>{c.result}</Badge>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg bg-[#FAF9FD] p-3.5 text-xs dark:bg-[#151720]">
            <div className="font-bold">Inspector Defect Note</div>
            <p className="mt-1 text-charcoal-600 dark:text-charcoal-300">{ins.defectNote}</p>
          </div>
        </Card>

        <Card className="p-5 text-xs space-y-2">
          <div className="font-bold text-charcoal-900 dark:text-white">Manual Certification Rule</div>
          <p className="text-charcoal-500 dark:text-charcoal-400">
            LEO ReCommerce does not automatically certify item condition. Grade suggestions and recovery estimates are rule-based helpers; an authorized reviewer must approve disposition before restock credit can be posted.
          </p>
        </Card>
      </div>
    </div>
  );
}
