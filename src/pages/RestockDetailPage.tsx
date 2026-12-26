import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, RotateCcw } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { hasPermission } from '../domain/permissions';
import { formatDateTime } from '../utils/format';
import { Badge, statusTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, PageHeader } from '../components/ui/Common';

export function RestockDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { restocks, rmas, inspections, currentRole, postRestockCredit, reverseRestockCredit, addToast } = useAppStore();
  const [reverseReason, setReverseReason] = useState('');

  const rec = restocks.find((r) => r.id === id);
  if (!rec) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-semibold">Restock record not found.</p>
        <Button className="mt-4" onClick={() => navigate('/restock')}>Back to Restock</Button>
      </Card>
    );
  }

  const rma = rmas.find((r) => r.id === rec.rmaId);
  const ins = inspections.find((i) => i.id === rec.inspectionId);
  const canWrite = hasPermission(currentRole, 'restock:write');

  return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" onClick={() => navigate('/restock')}>
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Restock &amp; Exchange
      </Button>

      <PageHeader
        title={`${rec.referenceId} · ${rec.sku}`}
        subtitle={`${rec.productName} · Destination Bin: ${rec.destinationBin}`}
        badge={
          <div className="flex gap-2">
            <Badge tone={statusTone(rec.disposition)}>{rec.disposition}</Badge>
            <Badge tone={statusTone(rec.status)}>{rec.status}</Badge>
          </div>
        }
        actions={
          canWrite && !rec.creditPosted && rec.status === 'Pending Review' && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                const res = postRestockCredit(rec.id);
                if (!res.ok) addToast({ title: 'Blocked', message: res.error, type: 'error' });
                else addToast({ title: 'Stock credit posted', message: `${rec.qty}× ${rec.sku} posted to ${rec.destinationBin}.`, type: 'success' });
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Post Stock Credit
            </Button>
          )
        }
      />

      <Card className="p-5 space-y-4">
        <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
          <div><div className="text-[11px] uppercase text-charcoal-400">RMA</div><Link to={`/rmas/${rec.rmaId}`} className="font-mono font-bold text-coral-600 hover:underline">{rma?.rmaNumber ?? '—'}</Link></div>
          <div><div className="text-[11px] uppercase text-charcoal-400">Inspection</div><Link to={`/inspections/${rec.inspectionId}`} className="font-mono font-semibold text-lilac-700 hover:underline dark:text-lilac-300">{ins?.referenceId ?? '—'}</Link></div>
          <div><div className="text-[11px] uppercase text-charcoal-400">Movement Ref</div><div className="font-mono font-medium">{rec.stockMovementRef}</div></div>
          <div><div className="text-[11px] uppercase text-charcoal-400">Action Type</div><div className="font-medium">{rec.actionType}</div></div>
          <div><div className="text-[11px] uppercase text-charcoal-400">Qty</div><div className="font-bold tabular-nums">{rec.qty}</div></div>
          <div><div className="text-[11px] uppercase text-charcoal-400">Credit Posted?</div><div className="font-semibold">{rec.creditPosted ? 'Yes (Locked)' : 'No'}</div></div>
        </div>
        {rec.replacementOrderRef && (
          <div className="text-xs"><strong>Replacement Order Ref (Simulated):</strong> <span className="font-mono">{rec.replacementOrderRef}</span></div>
        )}
        {rec.notes && <div className="rounded-lg bg-[#FAF9FD] p-3 text-xs dark:bg-[#151720]">{rec.notes}</div>}
        <div className="text-[11px] text-charcoal-400">
          Created {formatDateTime(rec.createdAt)} {rec.postedAt && `· Posted ${formatDateTime(rec.postedAt)} by ${rec.reviewedBy}`}
        </div>

        {canWrite && rec.creditPosted && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
            <div className="mb-2 text-xs font-bold">Reverse Posted Stock Credit</div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder="Reason for reversal (creates offsetting movement)…"
                className="h-9 flex-1 rounded-lg border border-[#E5E3EE] bg-white px-3 text-xs dark:border-[#2C2F3D] dark:bg-[#14151C]"
              />
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  if (!reverseReason.trim()) return addToast({ title: 'Enter reversal reason', type: 'warning' });
                  reverseRestockCredit(rec.id, reverseReason.trim());
                  setReverseReason('');
                  addToast({ title: 'Stock credit reversed', type: 'warning' });
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reverse Credit
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
