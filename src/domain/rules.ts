import { differenceInCalendarDays, parseISO } from 'date-fns';
import type {
  DispositionDecision,
  InboundReceiptRecord,
  InspectionGrade,
  InspectionRecord,
  OrderLineRecord,
  PolicyOutcome,
  RefundDeductionItem,
  RefundRecord,
  RestockRecord,
  RmaRecord,
  StockBucket,
  StockMovement,
} from './types';

export function roundINR(value: number): number {
  return Math.round((Number.isFinite(value) ? value : 0) * 100) / 100;
}

export function getActiveReturnedQtyForOrderLine(
  orderLineId: string,
  rmas: RmaRecord[],
  excludeRmaId?: string
): number {
  return rmas
    .filter(
      (r) =>
        r.orderLineId === orderLineId &&
        r.id !== excludeRmaId &&
        !r.archived &&
        r.status !== 'Rejected' &&
        r.status !== 'Cancelled'
    )
    .reduce((sum, r) => sum + r.requestedQty, 0);
}

export function getRemainingEligibleQty(
  orderLine: OrderLineRecord,
  rmas: RmaRecord[],
  excludeRmaId?: string
): number {
  const claimed = getActiveReturnedQtyForOrderLine(orderLine.id, rmas, excludeRmaId);
  return Math.max(0, orderLine.lineQty - claimed);
}

export interface PolicyEvaluationResult {
  outcome: PolicyOutcome;
  explanation: string;
  daysSinceFulfilment: number;
  windowDays: number;
  remainingQty: number;
  estimatedRestockingFeePct: number;
  eligible: boolean;
}

export function evaluateReturnPolicy(
  orderLine: OrderLineRecord,
  requestedQty: number,
  requestDate: string,
  rmas: RmaRecord[],
  excludeRmaId?: string
): PolicyEvaluationResult {
  const remainingQty = getRemainingEligibleQty(orderLine, rmas, excludeRmaId);
  const windowDays = orderLine.policySnapshot.returnWindowDays;
  const daysSinceFulfilment = Math.max(
    0,
    differenceInCalendarDays(parseISO(requestDate), parseISO(orderLine.fulfilmentDate))
  );
  const restockingFeePct = orderLine.policySnapshot.restockingFeePct;

  if (requestedQty <= 0) {
    return {
      outcome: 'Qty Exceeded',
      explanation: 'Requested quantity must be greater than zero.',
      daysSinceFulfilment,
      windowDays,
      remainingQty,
      estimatedRestockingFeePct: restockingFeePct,
      eligible: false,
    };
  }

  if (requestedQty > remainingQty) {
    return {
      outcome: 'Qty Exceeded',
      explanation: `Requested ${requestedQty} unit(s), but only ${remainingQty} of ${orderLine.lineQty} unit(s) remain eligible on ${orderLine.orderId}.`,
      daysSinceFulfilment,
      windowDays,
      remainingQty,
      estimatedRestockingFeePct: restockingFeePct,
      eligible: false,
    };
  }

  if (daysSinceFulfilment > windowDays) {
    return {
      outcome: 'Window Expired',
      explanation: `Request is ${daysSinceFulfilment} days after fulfilment, exceeding the ${windowDays}-day policy window (${orderLine.policySnapshot.name}). Requires manual exception review.`,
      daysSinceFulfilment,
      windowDays,
      remainingQty,
      estimatedRestockingFeePct: restockingFeePct,
      eligible: false,
    };
  }

  if (restockingFeePct > 0) {
    return {
      outcome: 'Fee Applicable',
      explanation: `Within ${windowDays}-day window (${daysSinceFulfilment}d elapsed) with ${remainingQty} unit(s) eligible. Demo policy notes a ${restockingFeePct}% restocking fee.`,
      daysSinceFulfilment,
      windowDays,
      remainingQty,
      estimatedRestockingFeePct: restockingFeePct,
      eligible: true,
    };
  }

  return {
    outcome: 'Eligible',
    explanation: `Within ${windowDays}-day window (${daysSinceFulfilment}d elapsed) and ${remainingQty} unit(s) eligible under ${orderLine.policySnapshot.name}.`,
    daysSinceFulfilment,
    windowDays,
    remainingQty,
    estimatedRestockingFeePct: 0,
    eligible: true,
  };
}

export function getTotalReceivedQtyForRma(
  rmaId: string,
  inboundReceipts: InboundReceiptRecord[],
  excludeInboundId?: string
): number {
  return inboundReceipts
    .filter((i) => i.rmaId === rmaId && i.id !== excludeInboundId && !i.archived && i.status !== 'Archived')
    .reduce((sum, i) => sum + i.actualQty, 0);
}

export function suggestRecoveryEstimate(
  orderLine: OrderLineRecord,
  qty: number,
  grade: InspectionGrade
): number {
  const baseValue = orderLine.salePrice * qty;
  const multipliers: Record<InspectionGrade, number> = {
    'A - Like New': 1.0,
    'B - Minor Wear': 0.85,
    'C - Refurbishable': 0.62,
    'D - Damaged': 0.28,
    'F - Unusable': 0.0,
  };
  return roundINR(baseValue * (multipliers[grade] ?? 0));
}

export function suggestDisposition(grade: InspectionGrade): DispositionDecision {
  switch (grade) {
    case 'A - Like New':
      return 'Sellable';
    case 'B - Minor Wear':
      return 'Sellable';
    case 'C - Refurbishable':
      return 'Refurbish';
    case 'D - Damaged':
      return 'Quarantine';
    case 'F - Unusable':
      return 'Recycle';
  }
}

export function calculateRefundBreakdown(
  orderLine: OrderLineRecord,
  qty: number,
  inspection?: InspectionRecord,
  hasMissingItems?: boolean,
  customDeductions?: RefundDeductionItem[]
): {
  grossRefundable: number;
  deductions: RefundDeductionItem[];
  totalDeductions: number;
  netRefundAmount: number;
} {
  const perUnitTax = orderLine.lineQty > 0 ? orderLine.taxAmount / orderLine.lineQty : 0;
  const grossRefundable = roundINR((orderLine.salePrice + perUnitTax) * qty);

  const deductions: RefundDeductionItem[] = customDeductions ? [...customDeductions] : [];

  if (!customDeductions) {
    const baseSubtotal = roundINR(orderLine.salePrice * qty);
    if (orderLine.policySnapshot.restockingFeePct > 0) {
      deductions.push({
        id: 'ded-restock',
        label: `Restocking fee (${orderLine.policySnapshot.restockingFeePct}%)`,
        amount: roundINR((baseSubtotal * orderLine.policySnapshot.restockingFeePct) / 100),
        ruleBasis: orderLine.policySnapshot.name,
      });
    }
    if (
      inspection &&
      (inspection.grade === 'D - Damaged' || inspection.grade === 'F - Unusable') &&
      orderLine.policySnapshot.damageDeductionPct > 0
    ) {
      deductions.push({
        id: 'ded-damage',
        label: `Damage deduction (${orderLine.policySnapshot.damageDeductionPct}%)`,
        amount: roundINR((baseSubtotal * orderLine.policySnapshot.damageDeductionPct) / 100),
        ruleBasis: `Grade: ${inspection.grade}`,
      });
    }
    if (hasMissingItems && orderLine.policySnapshot.missingItemFeeInr > 0) {
      deductions.push({
        id: 'ded-missing',
        label: 'Missing accessories / packaging fee',
        amount: roundINR(orderLine.policySnapshot.missingItemFeeInr),
        ruleBasis: 'Inbound discrepancy policy',
      });
    }
  }

  const totalDeductions = roundINR(deductions.reduce((sum, d) => sum + d.amount, 0));
  const netRefundAmount = roundINR(Math.max(0, grossRefundable - totalDeductions));

  return { grossRefundable, deductions, totalDeductions, netRefundAmount };
}

export function isDuplicateOrderLine(
  orders: OrderLineRecord[],
  orderId: string,
  sku: string,
  excludeId?: string
): boolean {
  const normOrder = orderId.trim().toLowerCase();
  const normSku = sku.trim().toLowerCase();
  return orders.some(
    (o) =>
      o.id !== excludeId &&
      !o.archived &&
      o.orderId.trim().toLowerCase() === normOrder &&
      o.sku.trim().toLowerCase() === normSku
  );
}

export function computeStockBalances(movements: StockMovement[]) {
  const buckets: Record<StockBucket, number> = {
    Recorded: 0,
    Held: 0,
    Available: 0,
    Reserved: 0,
    Dispatched: 0,
    Returned: 0,
    Damaged: 0,
  };
  for (const m of movements) {
    buckets[m.bucket] = (buckets[m.bucket] ?? 0) + m.qtyDelta;
  }
  return buckets;
}

export interface SkuStockSummary {
  sku: string;
  productName: string;
  buckets: Record<StockBucket, number>;
  netSellable: number;
}

export function computeStockBySku(movements: StockMovement[]): SkuStockSummary[] {
  const map = new Map<string, SkuStockSummary>();
  for (const m of movements) {
    if (!map.has(m.sku)) {
      map.set(m.sku, {
        sku: m.sku,
        productName: m.productName,
        buckets: {
          Recorded: 0,
          Held: 0,
          Available: 0,
          Reserved: 0,
          Dispatched: 0,
          Returned: 0,
          Damaged: 0,
        },
        netSellable: 0,
      });
    }
    const entry = map.get(m.sku)!;
    entry.buckets[m.bucket] += m.qtyDelta;
    entry.netSellable =
      entry.buckets.Available + entry.buckets.Recorded - entry.buckets.Reserved;
  }
  return Array.from(map.values()).sort((a, b) => a.sku.localeCompare(b.sku));
}

export function computeDashboardMetrics(data: {
  orders: OrderLineRecord[];
  rmas: RmaRecord[];
  inboundReceipts: InboundReceiptRecord[];
  inspections: InspectionRecord[];
  restocks: RestockRecord[];
  refunds: RefundRecord[];
  branchFilter: string;
}) {
  const inBranch = (branchId: string) =>
    data.branchFilter === 'ALL' || branchId === data.branchFilter;

  const orders = data.orders.filter((o) => !o.archived && inBranch(o.branchId));
  const rmas = data.rmas.filter((r) => !r.archived && inBranch(r.branchId));
  const inbound = data.inboundReceipts.filter((i) => !i.archived && inBranch(i.branchId));
  const inspections = data.inspections.filter((i) => !i.archived && inBranch(i.branchId));
  const restocks = data.restocks.filter((r) => !r.archived && inBranch(r.branchId));
  const refunds = data.refunds.filter((r) => !r.archived && inBranch(r.branchId));

  const closedStatuses = new Set(['Completed', 'Rejected', 'Cancelled']);
  const openRmas = rmas.filter((r) => !closedStatuses.has(r.status));
  const exceptionRmas = rmas.filter(
    (r) =>
      r.status === 'Exception' ||
      r.policyOutcome === 'Window Expired' ||
      r.policyOutcome === 'Qty Exceeded'
  );
  const pendingApprovals =
    rmas.filter((r) => r.status === 'Pending Review').length +
    inspections.filter((i) => i.status === 'Pending Approval').length +
    refunds.filter((r) => r.status === 'Pending Approval').length;

  const restockedUnits = restocks
    .filter((r) => r.status === 'Posted' && r.actionType === 'Restock')
    .reduce((sum, r) => sum + r.qty, 0);

  const recoveryValue = roundINR(
    inspections
      .filter((i) => i.status === 'Approved')
      .reduce((sum, i) => sum + i.recoveryEstimate, 0)
  );

  const postedRefundTotal = roundINR(
    refunds
      .filter((r) => r.status === 'Posted' || r.status === 'Approved')
      .reduce((sum, r) => sum + r.netRefundAmount, 0)
  );

  const pendingRefundTotal = roundINR(
    refunds
      .filter((r) => r.status === 'Pending Approval' || r.status === 'Draft')
      .reduce((sum, r) => sum + r.netRefundAmount, 0)
  );

  // Average turnaround in days from inbound received date to inspection date
  let totalDays = 0;
  let turnaroundCount = 0;
  for (const insp of inspections) {
    const rec = inbound.find((i) => i.id === insp.inboundId);
    if (rec) {
      const diff = Math.max(
        0,
        differenceInCalendarDays(parseISO(insp.inspectedDate), parseISO(rec.receivedDate))
      );
      totalDays += diff;
      turnaroundCount += 1;
    }
  }
  const avgInspectionTurnaroundDays =
    turnaroundCount > 0 ? Math.round((totalDays / turnaroundCount) * 10) / 10 : 0;

  // Root causes
  const reasonMap = new Map<string, number>();
  for (const r of rmas) {
    reasonMap.set(r.reason, (reasonMap.get(r.reason) ?? 0) + 1);
  }
  const rootCauses = Array.from(reasonMap.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count);

  const totalOrderUnits = orders.reduce((sum, o) => sum + o.lineQty, 0);
  const totalReturnedUnits = rmas
    .filter((r) => r.status !== 'Rejected' && r.status !== 'Cancelled')
    .reduce((sum, r) => sum + r.requestedQty, 0);
  const returnRatePct =
    totalOrderUnits > 0 ? Math.round((totalReturnedUnits / totalOrderUnits) * 1000) / 10 : 0;

  const overReceiptExceptions = inbound.filter((i) => i.isOverReceiptException && !i.exceptionApprovedBy);

  return {
    openReturns: openRmas.length,
    totalRmas: rmas.length,
    exceptionCount: exceptionRmas.length + overReceiptExceptions.length,
    pendingApprovals,
    restockedUnits,
    refundRecordsCount: refunds.length,
    postedRefundTotal,
    pendingRefundTotal,
    recoveryValue,
    avgInspectionTurnaroundDays,
    rootCauses,
    returnRatePct,
    totalOrderUnits,
    totalReturnedUnits,
  };
}
