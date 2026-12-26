import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Printer, RotateCcw } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { hasPermission } from '../domain/permissions';
import { formatCurrency, formatDate, formatDateTime } from '../utils/format';
import { Badge, statusTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, PageHeader } from '../components/ui/Common';
import { BrandLogo } from '../components/ui/BrandLogo';

export function RefundDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { refunds, rmas, orders, settings, currentRole, updateRefundStatus, addToast } = useAppStore();
  const [reverseNote, setReverseNote] = useState('');

  const ref = refunds.find((r) => r.id === id);
  if (!ref) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-semibold">Refund record not found.</p>
        <Button className="mt-4" onClick={() => navigate('/refunds')}>Back to Refunds</Button>
      </Card>
    );
  }

  const rma = rmas.find((m) => m.id === ref.rmaId);
  const ord = orders.find((o) => o.id === ref.orderLineId);
  const canApprove = hasPermission(currentRole, 'refunds:approve');
  const canReverse = hasPermission(currentRole, 'refunds:reverse');

  return (
    <div className="space-y-5">
      <div className="no-print">
        <Button variant="ghost" size="sm" onClick={() => navigate('/refunds')}>
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Refund Records
        </Button>
      </div>

      <PageHeader
        title={`${ref.referenceId} — Simulated Credit Note`}
        subtitle={`${ref.paymentLabel} · Recorded ${formatDate(ref.recordedDate, settings.dateFormat)}`}
        badge={<Badge tone={statusTone(ref.status)}>{ref.status}</Badge>}
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print Note
            </Button>
            {canApprove && (ref.status === 'Draft' || ref.status === 'Pending Approval') && (
              <Button
                size="sm"
                variant="lilac"
                onClick={() => {
                  updateRefundStatus(ref.id, 'Approved');
                  addToast({ title: `${ref.referenceId} approved`, type: 'success' });
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Approve Refund
              </Button>
            )}
            {canApprove && ref.status === 'Approved' && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  updateRefundStatus(ref.id, 'Posted');
                  addToast({ title: `${ref.referenceId} posted (Simulated)`, message: 'Linked RMA marked Completed.', type: 'success' });
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Post Simulated Refund
              </Button>
            )}
          </>
        }
      />

      <Card className="p-6 space-y-5">
        {/* Printable Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E5E3EE] pb-4 dark:border-[#2C2F3D]">
          <BrandLogo darkBg={false} />
          <div className="text-right text-xs text-charcoal-500">
            <div className="font-bold text-charcoal-900 dark:text-white">{settings.legalEntity}</div>
            <div>{settings.address}, {settings.cityState}</div>
            <div>{settings.gstPlaceholder}</div>
          </div>
        </div>

        <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          SIMULATION NOTICE: This is a local demonstration refund record only. No payment gateway, bank transfer, or real tax credit note was issued.
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div><div className="text-[11px] uppercase text-charcoal-400">RMA</div><Link to={`/rmas/${ref.rmaId}`} className="font-mono font-bold text-coral-600 hover:underline">{rma?.rmaNumber ?? '—'}</Link></div>
          <div><div className="text-[11px] uppercase text-charcoal-400">Order / SKU</div><div className="font-mono font-semibold">{ord?.orderId} · {ord?.sku}</div></div>
          <div><div className="text-[11px] uppercase text-charcoal-400">Customer Alias</div><div className="font-medium">{ord?.customerAlias ?? '—'}</div></div>
          <div><div className="text-[11px] uppercase text-charcoal-400">Root Cause</div><div className="font-medium">{ref.rootCause}</div></div>
        </div>

        <div className="overflow-hidden rounded-lg border border-[#E5E3EE] dark:border-[#2C2F3D]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9FD] dark:bg-[#151720]">
              <tr>
                <th className="px-4 py-2.5">Line Description</th>
                <th className="px-4 py-2.5">Rule / Basis</th>
                <th className="px-4 py-2.5 text-right">Amount ({settings.currency})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEBF9] dark:divide-[#262836]">
              <tr>
                <td className="px-4 py-2.5 font-medium">Gross refundable ({ref.qty}× {ord?.productName ?? 'Item'}, incl. tax)</td>
                <td className="px-4 py-2.5 text-charcoal-500">Order price snapshot</td>
                <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{formatCurrency(ref.grossRefundable, settings.currency)}</td>
              </tr>
              {ref.deductions.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-2.5 text-rose-700 dark:text-rose-300">{d.label}</td>
                  <td className="px-4 py-2.5 text-charcoal-500">{d.ruleBasis}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-rose-700 dark:text-rose-300">-{formatCurrency(d.amount, settings.currency)}</td>
                </tr>
              ))}
              <tr className="bg-lilac-50/70 font-bold dark:bg-lilac-500/10">
                <td className="px-4 py-3" colSpan={2}>Net Simulated Refund Amount ({ref.paymentLabel})</td>
                <td className="px-4 py-3 text-right text-sm tabular-nums text-coral-600 dark:text-coral-400">{formatCurrency(ref.netRefundAmount, settings.currency)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="text-xs text-charcoal-500 space-y-1">
          <div><strong>Reference Note:</strong> {ref.simulatedRefNote}</div>
          {ref.approvalBy && <div><strong>Approved By:</strong> {ref.approvalBy} · {formatDateTime(ref.approvedAt)}</div>}
          {ref.reversalReason && <div className="text-rose-600"><strong>Reversal Reason:</strong> {ref.reversalReason}</div>}
          <div className="pt-2 text-[10px] text-charcoal-400">Powered by Legendary One · {settings.printFooterNote}</div>
        </div>

        {canReverse && (ref.status === 'Posted' || ref.status === 'Approved') && (
          <div className="no-print rounded-xl border border-rose-200 bg-rose-50/50 p-4 dark:border-rose-500/30 dark:bg-rose-500/10">
            <div className="mb-2 text-xs font-bold">Reverse / Void Record</div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={reverseNote}
                onChange={(e) => setReverseNote(e.target.value)}
                placeholder="Reason for reversal or void…"
                className="h-9 flex-1 rounded-lg border border-[#E5E3EE] bg-white px-3 text-xs dark:border-[#2C2F3D] dark:bg-[#14151C]"
              />
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  if (!reverseNote.trim()) return addToast({ title: 'Enter reversal reason', type: 'warning' });
                  updateRefundStatus(ref.id, 'Reversed', reverseNote.trim());
                  setReverseNote('');
                  addToast({ title: `${ref.referenceId} reversed`, type: 'warning' });
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reverse Refund
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
