import { create } from 'zustand';
import { z } from 'zod';
import { createSeedDatabase, SCHEMA_VERSION } from '../domain/seed';
import { getRoleMeta } from '../domain/permissions';
import {
  calculateRefundBreakdown,
  evaluateReturnPolicy,
  getRemainingEligibleQty,
  getTotalReceivedQtyForRma,
  isDuplicateOrderLine,
  roundINR,
} from '../domain/rules';
import { formatSeqRef, makeId, todayISO } from '../utils/format';
import type {
  ActivityEvent,
  BusinessSettings,
  DispositionDecision,
  InboundReceiptRecord,
  InspectionGrade,
  InspectionRecord,
  OrderLineRecord,
  PersistedDatabase,
  ReceivedCondition,
  RefundDeductionItem,
  RefundPaymentLabel,
  RefundRecord,
  RestockRecord,
  RmaRecord,
  RmaStatus,
  UserRole,
} from '../domain/types';

const STORAGE_KEY = 'leo-recommerce-db-v1';

const backupSchema = z.object({
  schemaVersion: z.number().int().min(1),
  orders: z.array(z.any()),
  rmas: z.array(z.any()),
  inboundReceipts: z.array(z.any()),
  inspections: z.array(z.any()),
  restocks: z.array(z.any()),
  stockMovements: z.array(z.any()),
  refunds: z.array(z.any()),
  branches: z.array(z.any()),
  policies: z.array(z.any()),
  settings: z.object({
    companyName: z.string(),
    currency: z.string(),
  }).passthrough(),
}).passthrough();

function loadDatabase(): PersistedDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedDatabase();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as PersistedDatabase;
    if (!parsed || typeof parsed !== 'object' || parsed.schemaVersion !== SCHEMA_VERSION) {
      const seed = createSeedDatabase();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    return parsed;
  } catch {
    return createSeedDatabase();
  }
}

function saveDatabase(db: PersistedDatabase) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export interface ActionResult<T = string> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface AppToast {
  id: string;
  title: string;
  message?: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

interface AppStoreState extends PersistedDatabase {
  toasts: AppToast[];
  addToast: (toast: Omit<AppToast, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Context controls
  setRole: (role: UserRole) => void;
  setBranchFilter: (branchId: string) => void;
  toggleTheme: () => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Orders
  createOrderLine: (
    input: Omit<OrderLineRecord, 'id' | 'referenceId' | 'status' | 'createdAt' | 'updatedAt' | 'policySnapshot'>
  ) => ActionResult<OrderLineRecord>;
  updateOrderLine: (id: string, patch: Partial<OrderLineRecord>) => ActionResult;
  archiveOrderLine: (id: string, archived: boolean) => ActionResult;
  importOrderLines: (
    rows: Omit<OrderLineRecord, 'id' | 'referenceId' | 'status' | 'createdAt' | 'updatedAt' | 'policySnapshot' | 'source'>[]
  ) => ActionResult<{ imported: number; skippedDuplicates: number; errors: string[] }>;

  // RMAs
  createRma: (input: {
    orderLineId: string;
    requestedQty: number;
    reason: string;
    reasonDetail: string;
    requestDate: string;
    supportingImageName?: string;
    supportingImageDataUrl?: string;
    supportingNote?: string;
    priority: 'Normal' | 'High' | 'Urgent';
    assignedTo: string;
    preferredResolution: 'Refund' | 'Exchange' | 'Store Credit';
    asDraft?: boolean;
  }) => ActionResult<RmaRecord>;
  updateRmaStatus: (
    id: string,
    status: RmaStatus,
    decisionReason: string
  ) => ActionResult;
  archiveRma: (id: string, archived: boolean) => ActionResult;

  // Inbound
  createInboundReceipt: (input: {
    rmaId: string;
    packageRef: string;
    carrierLabel: string;
    receivedDate: string;
    actualQty: number;
    receivedCondition: ReceivedCondition;
    intakeWorker: string;
    missingItems: string;
    discrepancyNote?: string;
    allowOverReceiptException?: boolean;
  }) => ActionResult<InboundReceiptRecord>;
  approveInboundException: (id: string) => ActionResult;

  // Inspections
  createInspection: (input: {
    rmaId: string;
    inboundId: string;
    inspectedQty: number;
    checklistName: string;
    checklistItems: InspectionRecord['checklistItems'];
    grade: InspectionGrade;
    defectNote: string;
    inspector: string;
    inspectedDate: string;
    recoveryEstimate: number;
    disposition: DispositionDecision;
    submitForApproval?: boolean;
  }) => ActionResult<InspectionRecord>;
  reviewInspection: (id: string, decision: 'Approved' | 'Rejected') => ActionResult;

  // Restock & Exchange
  createRestock: (input: {
    rmaId: string;
    inspectionId: string;
    destinationBin: string;
    replacementOrderRef?: string;
    actionType: RestockRecord['actionType'];
    qty: number;
    notes?: string;
  }) => ActionResult<RestockRecord>;
  postRestockCredit: (id: string) => ActionResult;
  reverseRestockCredit: (id: string, reason: string) => ActionResult;

  // Refunds
  createRefund: (input: {
    rmaId: string;
    qty: number;
    paymentLabel: RefundPaymentLabel;
    recordedDate: string;
    rootCause: string;
    simulatedRefNote: string;
    customDeductions?: RefundDeductionItem[];
    submitForApproval?: boolean;
  }) => ActionResult<RefundRecord>;
  updateRefundStatus: (
    id: string,
    status: RefundRecord['status'],
    note?: string
  ) => ActionResult;

  // Settings & Data
  updateSettings: (patch: Partial<BusinessSettings>) => ActionResult;
  addBranch: (branch: Omit<PersistedDatabase['branches'][number], 'id'>) => ActionResult;
  updatePolicy: (id: string, patch: Partial<PersistedDatabase['policies'][number]>) => ActionResult;
  addPolicy: (policy: Omit<PersistedDatabase['policies'][number], 'id'>) => ActionResult;
  validateAndRestoreBackup: (jsonText: string) => ActionResult<{ orders: number; rmas: number }>;
  resetDemoData: () => void;
}

const initialDb = loadDatabase();
if (initialDb.settings.theme === 'dark') {
  document.documentElement.classList.add('dark');
} else {
  document.documentElement.classList.remove('dark');
}

function makeActivity(
  state: PersistedDatabase,
  module: ActivityEvent['module'],
  action: string,
  entityType: string,
  entityId: string,
  entityRef: string,
  summary: string,
  severity: ActivityEvent['severity'] = 'info'
): ActivityEvent {
  return {
    id: makeId('act'),
    timestamp: new Date().toISOString(),
    actor: state.currentActorName,
    role: state.currentRole,
    module,
    action,
    entityType,
    entityId,
    entityRef,
    summary,
    severity,
  };
}

function persistState(set: (fn: (s: AppStoreState) => Partial<AppStoreState>) => void, updater: (s: AppStoreState) => Partial<AppStoreState>) {
  set((s) => {
    const patch = updater(s);
    const merged: PersistedDatabase = {
      schemaVersion: SCHEMA_VERSION,
      lastUpdated: new Date().toISOString(),
      currentRole: patch.currentRole ?? s.currentRole,
      currentActorName: patch.currentActorName ?? s.currentActorName,
      selectedBranchFilter: patch.selectedBranchFilter ?? s.selectedBranchFilter,
      branches: patch.branches ?? s.branches,
      policies: patch.policies ?? s.policies,
      orders: patch.orders ?? s.orders,
      rmas: patch.rmas ?? s.rmas,
      inboundReceipts: patch.inboundReceipts ?? s.inboundReceipts,
      inspections: patch.inspections ?? s.inspections,
      restocks: patch.restocks ?? s.restocks,
      stockMovements: patch.stockMovements ?? s.stockMovements,
      refunds: patch.refunds ?? s.refunds,
      activities: patch.activities ?? s.activities,
      notifications: patch.notifications ?? s.notifications,
      settings: patch.settings ?? s.settings,
    };
    saveDatabase(merged);
    return { ...patch, lastUpdated: merged.lastUpdated };
  });
}

export const useAppStore = create<AppStoreState>((set, get) => ({
  ...initialDb,
  toasts: [],

  addToast: (toast) => {
    const id = makeId('tst');
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4200);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  setRole: (role) => {
    const meta = getRoleMeta(role);
    persistState(set, (s) => ({
      currentRole: role,
      currentActorName: meta.actorName,
      activities: [
        makeActivity(
          { ...s, currentRole: role, currentActorName: meta.actorName },
          'Settings',
          'Switched demo role',
          'role',
          role,
          meta.shortLabel,
          `Switched simulated session role to ${meta.label} (${meta.actorName}).`,
          'info'
        ),
        ...s.activities,
      ].slice(0, 120),
    }));
    get().addToast({
      title: `Role: ${meta.label}`,
      message: `Simulated permissions updated for ${meta.actorName}.`,
      type: 'info',
    });
  },

  setBranchFilter: (branchId) => {
    persistState(set, () => ({ selectedBranchFilter: branchId }));
  },

  toggleTheme: () => {
    const nextTheme = get().settings.theme === 'dark' ? 'light' : 'dark';
    if (nextTheme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    persistState(set, (s) => ({
      settings: { ...s.settings, theme: nextTheme },
    }));
  },

  markNotificationRead: (id) => {
    persistState(set, (s) => ({
      notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  },

  markAllNotificationsRead: () => {
    persistState(set, (s) => ({
      notifications: s.notifications.map((n) => ({ ...n, read: true })),
    }));
  },

  createOrderLine: (input) => {
    const s = get();
    if (!input.orderId.trim() || !input.sku.trim() || !input.productName.trim()) {
      return { ok: false, error: 'Order ID, SKU, and product name are required.' };
    }
    if (input.lineQty <= 0 || input.salePrice < 0 || input.taxAmount < 0) {
      return { ok: false, error: 'Quantity must be > 0 and prices/tax cannot be negative.' };
    }
    if (isDuplicateOrderLine(s.orders, input.orderId, input.sku)) {
      return {
        ok: false,
        error: `Duplicate order line detected: ${input.orderId} / ${input.sku} already exists.`,
      };
    }
    const policy = s.policies.find((p) => p.id === input.policySnapshotId) ?? s.policies[0];
    const now = new Date().toISOString();
    const seq = s.settings.numbering.nextSeq.orderRef;
    const record: OrderLineRecord = {
      ...input,
      id: makeId('ord'),
      referenceId: formatSeqRef(s.settings.numbering.orderRefPrefix, seq),
      policySnapshot: {
        name: policy.name,
        returnWindowDays: policy.returnWindowDays,
        restockingFeePct: policy.restockingFeePct,
        damageDeductionPct: policy.damageDeductionPct,
        missingItemFeeInr: policy.missingItemFeeInr,
        allowExchange: policy.allowExchange,
      },
      status: 'Fulfilled',
      createdAt: now,
      updatedAt: now,
    };

    persistState(set, (st) => ({
      orders: [record, ...st.orders],
      settings: {
        ...st.settings,
        numbering: {
          ...st.settings.numbering,
          nextSeq: { ...st.settings.numbering.nextSeq, orderRef: seq + 1 },
        },
      },
      activities: [
        makeActivity(
          st,
          'Orders',
          'Created order line',
          'order',
          record.id,
          record.referenceId,
          `Added ${record.orderId} (${record.sku} × ${record.lineQty}) for ${record.customerAlias}.`,
          'success'
        ),
        ...st.activities,
      ].slice(0, 120),
    }));

    return { ok: true, data: record };
  },

  updateOrderLine: (id, patch) => {
    const s = get();
    const target = s.orders.find((o) => o.id === id);
    if (!target) return { ok: false, error: 'Order line not found.' };
    if (
      (patch.orderId || patch.sku) &&
      isDuplicateOrderLine(s.orders, patch.orderId ?? target.orderId, patch.sku ?? target.sku, id)
    ) {
      return { ok: false, error: 'Another order line already uses this Order ID and SKU.' };
    }
    persistState(set, (st) => ({
      orders: st.orders.map((o) =>
        o.id === id ? { ...o, ...patch, updatedAt: new Date().toISOString() } : o
      ),
      activities: [
        makeActivity(
          st,
          'Orders',
          'Updated order line',
          'order',
          id,
          target.referenceId,
          `Updated details on ${target.orderId} (${target.sku}).`
        ),
        ...st.activities,
      ].slice(0, 120),
    }));
    return { ok: true };
  },

  archiveOrderLine: (id, archived) => {
    const target = get().orders.find((o) => o.id === id);
    if (!target) return { ok: false, error: 'Order line not found.' };
    persistState(set, (st) => ({
      orders: st.orders.map((o) =>
        o.id === id
          ? { ...o, archived, status: archived ? 'Archived' : 'Fulfilled', updatedAt: new Date().toISOString() }
          : o
      ),
      activities: [
        makeActivity(
          st,
          'Orders',
          archived ? 'Archived order line' : 'Restored order line',
          'order',
          id,
          target.referenceId,
          `${archived ? 'Archived' : 'Restored'} ${target.orderId} / ${target.sku}.`,
          'warning'
        ),
        ...st.activities,
      ].slice(0, 120),
    }));
    return { ok: true };
  },

  importOrderLines: (rows) => {
    const s = get();
    let seq = s.settings.numbering.nextSeq.orderRef;
    const now = new Date().toISOString();
    const created: OrderLineRecord[] = [];
    const errors: string[] = [];
    let skippedDuplicates = 0;
    const seen = new Set<string>(
      s.orders.filter((o) => !o.archived).map((o) => `${o.orderId.toLowerCase()}::${o.sku.toLowerCase()}`)
    );

    rows.forEach((row, idx) => {
      const key = `${row.orderId.trim().toLowerCase()}::${row.sku.trim().toLowerCase()}`;
      if (!row.orderId.trim() || !row.sku.trim()) {
        errors.push(`Row ${idx + 1}: Missing Order ID or SKU.`);
        return;
      }
      if (row.lineQty <= 0 || row.salePrice < 0) {
        errors.push(`Row ${idx + 1}: Invalid quantity or price.`);
        return;
      }
      if (seen.has(key)) {
        skippedDuplicates += 1;
        return;
      }
      seen.add(key);
      const policy = s.policies.find((p) => p.id === row.policySnapshotId) ?? s.policies[0];
      created.push({
        ...row,
        id: makeId('ord'),
        referenceId: formatSeqRef(s.settings.numbering.orderRefPrefix, seq++),
        policySnapshot: {
          name: policy.name,
          returnWindowDays: policy.returnWindowDays,
          restockingFeePct: policy.restockingFeePct,
          damageDeductionPct: policy.damageDeductionPct,
          missingItemFeeInr: policy.missingItemFeeInr,
          allowExchange: policy.allowExchange,
        },
        status: 'Fulfilled',
        source: 'CSV Import',
        createdAt: now,
        updatedAt: now,
      });
    });

    if (created.length > 0) {
      persistState(set, (st) => ({
        orders: [...created, ...st.orders],
        settings: {
          ...st.settings,
          numbering: {
            ...st.settings.numbering,
            nextSeq: { ...st.settings.numbering.nextSeq, orderRef: seq },
          },
        },
        activities: [
          makeActivity(
            st,
            'Orders',
            'CSV Import completed',
            'import',
            makeId('imp'),
            `${created.length} lines`,
            `Imported ${created.length} order line(s); skipped ${skippedDuplicates} duplicate(s).`,
            'success'
          ),
          ...st.activities,
        ].slice(0, 120),
      }));
    }

    return { ok: true, data: { imported: created.length, skippedDuplicates, errors } };
  },

  createRma: (input) => {
    const s = get();
    const order = s.orders.find((o) => o.id === input.orderLineId);
    if (!order) return { ok: false, error: 'Linked order line not found.' };
    if (input.requestedQty <= 0) return { ok: false, error: 'Requested quantity must be positive.' };

    const remaining = getRemainingEligibleQty(order, s.rmas);
    if (input.requestedQty > remaining) {
      return {
        ok: false,
        error: `Requested qty (${input.requestedQty}) exceeds remaining eligible qty (${remaining}) for ${order.orderId}.`,
      };
    }

    const evaluation = evaluateReturnPolicy(order, input.requestedQty, input.requestDate, s.rmas);
    const seq = s.settings.numbering.nextSeq.rma;
    const now = new Date().toISOString();
    const status: RmaStatus = input.asDraft
      ? 'Draft'
      : evaluation.outcome === 'Window Expired'
        ? 'Exception'
        : 'Pending Review';

    const record: RmaRecord = {
      id: makeId('rma'),
      rmaNumber: formatSeqRef(s.settings.numbering.rmaPrefix, seq),
      orderLineId: order.id,
      branchId: order.branchId,
      requestedQty: input.requestedQty,
      reason: input.reason,
      reasonDetail: input.reasonDetail,
      requestDate: input.requestDate,
      policyOutcome: evaluation.outcome,
      policyExplanation: evaluation.explanation,
      supportingImageName: input.supportingImageName,
      supportingImageDataUrl: input.supportingImageDataUrl,
      supportingNote: input.supportingNote,
      status,
      priority:
        evaluation.outcome === 'Window Expired'
          ? 'Urgent'
          : order.salePrice * input.requestedQty >= s.settings.rules.autoFlagUrgentAboveInr
            ? 'High'
            : input.priority,
      assignedTo: input.assignedTo,
      preferredResolution: input.preferredResolution,
      revisions: [
        {
          version: 1,
          status,
          requestedQty: input.requestedQty,
          reason: input.reason,
          note: evaluation.explanation,
          changedBy: s.currentActorName,
          changedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    const newRemaining = Math.max(0, remaining - input.requestedQty);
    const newOrderStatus: OrderLineRecord['status'] =
      status === 'Draft'
        ? order.status
        : newRemaining === 0
          ? 'Fully Returned'
          : 'Partially Returned';

    const newNotif =
      status === 'Exception'
        ? [
            {
              id: makeId('not'),
              title: 'Window expired RMA flagged',
              message: `${record.rmaNumber} exceeded policy window (${evaluation.daysSinceFulfilment}d vs ${evaluation.windowDays}d).`,
              timestamp: now,
              read: false,
              type: 'exception' as const,
              link: `/rmas/${record.id}`,
            },
          ]
        : [];

    persistState(set, (st) => ({
      rmas: [record, ...st.rmas],
      orders: st.orders.map((o) => (o.id === order.id ? { ...o, status: newOrderStatus, updatedAt: now } : o)),
      notifications: [...newNotif, ...st.notifications].slice(0, 40),
      settings: {
        ...st.settings,
        numbering: {
          ...st.settings.numbering,
          nextSeq: { ...st.settings.numbering.nextSeq, rma: seq + 1 },
        },
      },
      activities: [
        makeActivity(
          st,
          'RMA',
          'Created RMA request',
          'rma',
          record.id,
          record.rmaNumber,
          `Created ${record.rmaNumber} for ${order.orderId} (${record.requestedQty} unit) — ${evaluation.outcome}.`,
          status === 'Exception' ? 'warning' : 'success'
        ),
        ...st.activities,
      ].slice(0, 120),
    }));

    return { ok: true, data: record };
  },

  updateRmaStatus: (id, status, decisionReason) => {
    const s = get();
    const rma = s.rmas.find((r) => r.id === id);
    if (!rma) return { ok: false, error: 'RMA record not found.' };
    const now = new Date().toISOString();

    persistState(set, (st) => {
      const updatedRmas = st.rmas.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              decisionReason: decisionReason || r.decisionReason,
              reviewedBy: st.currentActorName,
              reviewedAt: now,
              updatedAt: now,
              revisions: [
                ...r.revisions,
                {
                  version: r.revisions.length + 1,
                  status,
                  requestedQty: r.requestedQty,
                  reason: r.reason,
                  note: decisionReason || `Transitioned to ${status}`,
                  changedBy: st.currentActorName,
                  changedAt: now,
                },
              ],
            }
          : r
      );

      // Recompute linked order line status
      const order = st.orders.find((o) => o.id === rma.orderLineId);
      const updatedOrders = order
        ? st.orders.map((o) => {
            if (o.id !== order.id) return o;
            const rem = getRemainingEligibleQty(o, updatedRmas);
            const nextStatus: OrderLineRecord['status'] =
              o.archived ? 'Archived' : rem === 0 ? 'Fully Returned' : rem < o.lineQty ? 'Partially Returned' : 'Fulfilled';
            return { ...o, status: nextStatus, updatedAt: now };
          })
        : st.orders;

      return {
        rmas: updatedRmas,
        orders: updatedOrders,
        activities: [
          makeActivity(
            st,
            'RMA',
            `RMA ${status}`,
            'rma',
            id,
            rma.rmaNumber,
            `${rma.rmaNumber} moved to ${status}. ${decisionReason || ''}`,
            status === 'Rejected' || status === 'Cancelled' ? 'warning' : 'success'
          ),
          ...st.activities,
        ].slice(0, 120),
      };
    });

    return { ok: true };
  },

  archiveRma: (id, archived) => {
    const rma = get().rmas.find((r) => r.id === id);
    if (!rma) return { ok: false, error: 'RMA not found.' };
    persistState(set, (st) => ({
      rmas: st.rmas.map((r) => (r.id === id ? { ...r, archived, updatedAt: new Date().toISOString() } : r)),
      activities: [
        makeActivity(st, 'RMA', archived ? 'Archived RMA' : 'Restored RMA', 'rma', id, rma.rmaNumber, `${archived ? 'Archived' : 'Restored'} ${rma.rmaNumber}.`, 'warning'),
        ...st.activities,
      ].slice(0, 120),
    }));
    return { ok: true };
  },

  createInboundReceipt: (input) => {
    const s = get();
    const rma = s.rmas.find((r) => r.id === input.rmaId);
    if (!rma) return { ok: false, error: 'Linked RMA not found.' };
    if (input.actualQty <= 0) return { ok: false, error: 'Actual received quantity must be > 0.' };
    if (rma.status === 'Rejected' || rma.status === 'Cancelled') {
      return { ok: false, error: `Cannot receive items on a ${rma.status} RMA.` };
    }

    const prevReceived = getTotalReceivedQtyForRma(rma.id, s.inboundReceipts);
    const remainingExpected = Math.max(0, rma.requestedQty - prevReceived);
    const isOver = input.actualQty > remainingExpected;

    if (isOver && !input.allowOverReceiptException) {
      return {
        ok: false,
        error: `Receipt quantity (${input.actualQty}) exceeds remaining approved quantity (${remainingExpected}). Enable "Log as Over-Receipt Exception" to hold for supervisor review.`,
      };
    }

    const seq = s.settings.numbering.nextSeq.inbound;
    const now = new Date().toISOString();
    const hasDiscrepancy =
      isOver ||
      input.receivedCondition === 'Visible Damage' ||
      input.receivedCondition === 'Missing Accessories' ||
      input.receivedCondition === 'Wrong Item';

    const status: InboundReceiptRecord['status'] = hasDiscrepancy
      ? 'Discrepancy Hold'
      : prevReceived + input.actualQty < rma.requestedQty
        ? 'Partial Receipt'
        : 'Received';

    const record: InboundReceiptRecord = {
      id: makeId('inb'),
      referenceId: formatSeqRef(s.settings.numbering.inboundPrefix, seq),
      rmaId: rma.id,
      branchId: rma.branchId,
      packageRef: input.packageRef.trim(),
      carrierLabel: input.carrierLabel,
      receivedDate: input.receivedDate,
      actualQty: input.actualQty,
      expectedQty: remainingExpected,
      receivedCondition: input.receivedCondition,
      intakeWorker: input.intakeWorker,
      missingItems: input.missingItems || 'None',
      discrepancyNote: input.discrepancyNote,
      isOverReceiptException: isOver,
      status,
      createdAt: now,
      updatedAt: now,
    };

    const order = s.orders.find((o) => o.id === rma.orderLineId);
    const movement = order
      ? {
          id: makeId('mov'),
          movementRef: `MOV-${todayISO().slice(0, 4)}-${Math.floor(1000 + Math.random() * 8999)}`,
          branchId: rma.branchId,
          sku: order.sku,
          productName: order.productName,
          rmaId: rma.id,
          bucket: (isOver || input.receivedCondition === 'Visible Damage' ? 'Held' : 'Returned') as 'Held' | 'Returned',
          qtyDelta: input.actualQty,
          binCode: s.settings.dictionaries.bins[2] ?? 'INT-01',
          reason: `Inbound receipt ${record.referenceId} (${rma.rmaNumber})`,
          recordedBy: s.currentActorName,
          recordedAt: now,
        }
      : null;

    const nextRmaStatus: RmaStatus =
      isOver
        ? 'Exception'
        : prevReceived + input.actualQty < rma.requestedQty
          ? 'Partially Received'
          : 'Received';

    persistState(set, (st) => ({
      inboundReceipts: [record, ...st.inboundReceipts],
      stockMovements: movement ? [movement, ...st.stockMovements] : st.stockMovements,
      rmas: st.rmas.map((r) =>
        r.id === rma.id
          ? {
              ...r,
              status: nextRmaStatus,
              updatedAt: now,
              revisions: [
                ...r.revisions,
                {
                  version: r.revisions.length + 1,
                  status: nextRmaStatus,
                  requestedQty: r.requestedQty,
                  reason: r.reason,
                  note: `Inbound ${record.referenceId}: received ${record.actualQty} unit(s) (${record.receivedCondition})`,
                  changedBy: st.currentActorName,
                  changedAt: now,
                },
              ],
            }
          : r
      ),
      notifications: isOver
        ? [
            {
              id: makeId('not'),
              title: 'Over-receipt exception',
              message: `${record.referenceId} logged ${record.actualQty} vs ${remainingExpected} expected on ${rma.rmaNumber}.`,
              timestamp: now,
              read: false,
              type: 'exception',
              link: `/inbound/${record.id}`,
            },
            ...st.notifications,
          ]
        : st.notifications,
      settings: {
        ...st.settings,
        numbering: {
          ...st.settings.numbering,
          nextSeq: { ...st.settings.numbering.nextSeq, inbound: seq + 1 },
        },
      },
      activities: [
        makeActivity(
          st,
          'Inbound',
          isOver ? 'Logged over-receipt exception' : 'Recorded inbound receipt',
          'inbound',
          record.id,
          record.referenceId,
          `Received ${record.actualQty} unit(s) on ${rma.rmaNumber} (${record.receivedCondition}).`,
          isOver ? 'danger' : 'success'
        ),
        ...st.activities,
      ].slice(0, 120),
    }));

    return { ok: true, data: record };
  },

  approveInboundException: (id) => {
    const target = get().inboundReceipts.find((i) => i.id === id);
    if (!target) return { ok: false, error: 'Inbound record not found.' };
    const now = new Date().toISOString();
    persistState(set, (st) => ({
      inboundReceipts: st.inboundReceipts.map((i) =>
        i.id === id
          ? { ...i, status: 'Exception Approved', exceptionApprovedBy: st.currentActorName, updatedAt: now }
          : i
      ),
      activities: [
        makeActivity(
          st,
          'Inbound',
          'Approved discrepancy exception',
          'inbound',
          id,
          target.referenceId,
          `Supervisor approved exception on ${target.referenceId}.`,
          'success'
        ),
        ...st.activities,
      ].slice(0, 120),
    }));
    return { ok: true };
  },

  createInspection: (input) => {
    const s = get();
    const rma = s.rmas.find((r) => r.id === input.rmaId);
    const inbound = s.inboundReceipts.find((i) => i.id === input.inboundId);
    if (!rma || !inbound) return { ok: false, error: 'Linked RMA or Inbound receipt not found.' };
    const order = s.orders.find((o) => o.id === rma.orderLineId);
    if (!order) return { ok: false, error: 'Linked order line not found.' };

    const seq = s.settings.numbering.nextSeq.inspection;
    const now = new Date().toISOString();
    const record: InspectionRecord = {
      id: makeId('ins'),
      referenceId: formatSeqRef(s.settings.numbering.inspectionPrefix, seq),
      rmaId: rma.id,
      inboundId: inbound.id,
      branchId: rma.branchId,
      sku: order.sku,
      productName: order.productName,
      inspectedQty: input.inspectedQty,
      checklistName: input.checklistName,
      checklistItems: input.checklistItems,
      grade: input.grade,
      defectNote: input.defectNote,
      inspector: input.inspector,
      inspectedDate: input.inspectedDate,
      recoveryEstimate: roundINR(input.recoveryEstimate),
      disposition: input.disposition,
      status: input.submitForApproval ? 'Pending Approval' : 'Draft',
      createdAt: now,
      updatedAt: now,
    };

    persistState(set, (st) => ({
      inspections: [record, ...st.inspections],
      rmas: st.rmas.map((r) =>
        r.id === rma.id
          ? {
              ...r,
              status: 'Inspected',
              updatedAt: now,
              revisions: [
                ...r.revisions,
                {
                  version: r.revisions.length + 1,
                  status: 'Inspected',
                  requestedQty: r.requestedQty,
                  reason: r.reason,
                  note: `Inspection ${record.referenceId}: Grade ${record.grade} -> ${record.disposition}`,
                  changedBy: st.currentActorName,
                  changedAt: now,
                },
              ],
            }
          : r
      ),
      settings: {
        ...st.settings,
        numbering: {
          ...st.settings.numbering,
          nextSeq: { ...st.settings.numbering.nextSeq, inspection: seq + 1 },
        },
      },
      activities: [
        makeActivity(
          st,
          'Inspection',
          'Recorded inspection',
          'inspection',
          record.id,
          record.referenceId,
          `Graded ${record.sku} as ${record.grade} (${record.disposition}) — manual review required.`,
          record.grade.startsWith('D') || record.grade.startsWith('F') ? 'warning' : 'info'
        ),
        ...st.activities,
      ].slice(0, 120),
    }));

    return { ok: true, data: record };
  },

  reviewInspection: (id, decision) => {
    const s = get();
    const ins = s.inspections.find((i) => i.id === id);
    if (!ins) return { ok: false, error: 'Inspection not found.' };
    const now = new Date().toISOString();

    const movement =
      decision === 'Approved' && (ins.disposition === 'Quarantine' || ins.disposition === 'Recycle' || ins.disposition === 'Reject')
        ? {
            id: makeId('mov'),
            movementRef: `MOV-${todayISO().slice(0, 4)}-${Math.floor(1000 + Math.random() * 8999)}`,
            branchId: ins.branchId,
            sku: ins.sku,
            productName: ins.productName,
            rmaId: ins.rmaId,
            bucket: 'Damaged' as const,
            qtyDelta: ins.inspectedQty,
            binCode: s.settings.dictionaries.bins.find((b) => b.includes('QRN')) ?? 'QRN-01',
            reason: `Inspection ${ins.referenceId} approved as ${ins.disposition}`,
            recordedBy: s.currentActorName,
            recordedAt: now,
          }
        : null;

    persistState(set, (st) => ({
      inspections: st.inspections.map((i) =>
        i.id === id
          ? { ...i, status: decision, approvedBy: st.currentActorName, approvedAt: now, updatedAt: now }
          : i
      ),
      stockMovements: movement ? [movement, ...st.stockMovements] : st.stockMovements,
      activities: [
        makeActivity(
          st,
          'Inspection',
          `Inspection ${decision}`,
          'inspection',
          id,
          ins.referenceId,
          `${decision} ${ins.referenceId} (${ins.grade} / ${ins.disposition}).`,
          decision === 'Approved' ? 'success' : 'warning'
        ),
        ...st.activities,
      ].slice(0, 120),
    }));

    return { ok: true };
  },

  createRestock: (input) => {
    const s = get();
    const ins = s.inspections.find((i) => i.id === input.inspectionId);
    if (!ins) return { ok: false, error: 'Linked inspection not found.' };
    if (ins.status !== 'Approved') {
      return { ok: false, error: 'Inspection must be approved before creating a restock or disposition move.' };
    }
    if (input.actionType === 'Restock' && ins.disposition !== 'Sellable') {
      return {
        ok: false,
        error: `Blocked: Only Sellable-graded items can be restocked. This item is marked "${ins.disposition}".`,
      };
    }
    const existingDuplicate = s.restocks.find(
      (r) => r.inspectionId === ins.id && r.status === 'Posted' && r.creditPosted && !r.archived
    );
    if (existingDuplicate && input.actionType === 'Restock') {
      return {
        ok: false,
        error: `Duplicate stock credit prevented: ${existingDuplicate.referenceId} has already posted stock for this inspection.`,
      };
    }

    const seq = s.settings.numbering.nextSeq.restock;
    const now = new Date().toISOString();
    const record: RestockRecord = {
      id: makeId('rst'),
      referenceId: formatSeqRef(s.settings.numbering.restockPrefix, seq),
      rmaId: input.rmaId,
      inspectionId: ins.id,
      branchId: ins.branchId,
      sku: ins.sku,
      productName: ins.productName,
      disposition: ins.disposition,
      stockMovementRef: `MOV-${todayISO().slice(0, 4)}-${Math.floor(500 + Math.random() * 499)}`,
      destinationBin: input.destinationBin,
      replacementOrderRef: input.replacementOrderRef,
      actionType: input.actionType,
      qty: input.qty,
      status: ins.disposition === 'Sellable' || input.actionType !== 'Restock' ? 'Pending Review' : 'Blocked (Non-Sellable)',
      creditPosted: false,
      notes: input.notes,
      createdAt: now,
      updatedAt: now,
    };

    persistState(set, (st) => ({
      restocks: [record, ...st.restocks],
      settings: {
        ...st.settings,
        numbering: {
          ...st.settings.numbering,
          nextSeq: { ...st.settings.numbering.nextSeq, restock: seq + 1 },
        },
      },
      activities: [
        makeActivity(
          st,
          'Restock',
          'Created restock/move record',
          'restock',
          record.id,
          record.referenceId,
          `Prepared ${record.actionType} (${record.qty}× ${record.sku}) to ${record.destinationBin}.`,
          'info'
        ),
        ...st.activities,
      ].slice(0, 120),
    }));

    return { ok: true, data: record };
  },

  postRestockCredit: (id) => {
    const s = get();
    const rec = s.restocks.find((r) => r.id === id);
    if (!rec) return { ok: false, error: 'Restock record not found.' };
    if (rec.creditPosted) {
      return { ok: false, error: 'Duplicate stock credit blocked: stock has already been posted.' };
    }
    if (rec.actionType === 'Restock' && rec.disposition !== 'Sellable') {
      return { ok: false, error: 'Cannot post sellable stock for a non-sellable disposition.' };
    }

    const now = new Date().toISOString();
    const bucket = rec.actionType === 'Restock' ? 'Available' : rec.actionType === 'Quarantine Move' ? 'Held' : 'Damaged';
    const movement = {
      id: makeId('mov'),
      movementRef: rec.stockMovementRef,
      branchId: rec.branchId,
      sku: rec.sku,
      productName: rec.productName,
      rmaId: rec.rmaId,
      restockId: rec.id,
      bucket: bucket as 'Available' | 'Held' | 'Damaged',
      qtyDelta: rec.qty,
      binCode: rec.destinationBin,
      reason: `Posted ${rec.actionType} (${rec.referenceId})`,
      recordedBy: s.currentActorName,
      recordedAt: now,
    };

    persistState(set, (st) => ({
      restocks: st.restocks.map((r) =>
        r.id === id
          ? { ...r, status: 'Posted', creditPosted: true, reviewedBy: st.currentActorName, postedAt: now, updatedAt: now }
          : r
      ),
      stockMovements: [movement, ...st.stockMovements],
      activities: [
        makeActivity(
          st,
          'Restock',
          'Posted stock credit',
          'restock',
          id,
          rec.referenceId,
          `Posted ${rec.qty}× ${rec.sku} to ${bucket} (${rec.destinationBin}).`,
          'success'
        ),
        ...st.activities,
      ].slice(0, 120),
    }));

    return { ok: true };
  },

  reverseRestockCredit: (id, reason) => {
    const s = get();
    const rec = s.restocks.find((r) => r.id === id);
    if (!rec || !rec.creditPosted) return { ok: false, error: 'Only posted stock credits can be reversed.' };
    const now = new Date().toISOString();
    const bucket = rec.actionType === 'Restock' ? 'Available' : rec.actionType === 'Quarantine Move' ? 'Held' : 'Damaged';

    const reversalMov = {
      id: makeId('mov'),
      movementRef: `${rec.stockMovementRef}-REV`,
      branchId: rec.branchId,
      sku: rec.sku,
      productName: rec.productName,
      rmaId: rec.rmaId,
      restockId: rec.id,
      bucket: bucket as 'Available' | 'Held' | 'Damaged',
      qtyDelta: -rec.qty,
      binCode: rec.destinationBin,
      reason: `REVERSAL of ${rec.referenceId}: ${reason}`,
      recordedBy: s.currentActorName,
      recordedAt: now,
    };

    persistState(set, (st) => ({
      restocks: st.restocks.map((r) =>
        r.id === id
          ? { ...r, status: 'Reversed', creditPosted: false, notes: `${r.notes ?? ''} [Reversed: ${reason}]`, updatedAt: now }
          : r
      ),
      stockMovements: [reversalMov, ...st.stockMovements],
      activities: [
        makeActivity(
          st,
          'Restock',
          'Reversed stock credit',
          'restock',
          id,
          rec.referenceId,
          `Reversed ${rec.qty}× ${rec.sku} from ${bucket}. Reason: ${reason}`,
          'warning'
        ),
        ...st.activities,
      ].slice(0, 120),
    }));

    return { ok: true };
  },

  createRefund: (input) => {
    const s = get();
    const rma = s.rmas.find((r) => r.id === input.rmaId);
    if (!rma) return { ok: false, error: 'Linked RMA not found.' };
    const order = s.orders.find((o) => o.id === rma.orderLineId);
    if (!order) return { ok: false, error: 'Linked order line not found.' };
    if (input.qty <= 0 || input.qty > rma.requestedQty) {
      return { ok: false, error: `Refund qty must be between 1 and ${rma.requestedQty}.` };
    }

    const latestInspection = s.inspections.find((i) => i.rmaId === rma.id);
    const hasMissing = s.inboundReceipts.some(
      (i) => i.rmaId === rma.id && i.missingItems && i.missingItems.toLowerCase() !== 'none'
    );
    const calc = calculateRefundBreakdown(order, input.qty, latestInspection, hasMissing, input.customDeductions);
    const seq = s.settings.numbering.nextSeq.refund;
    const now = new Date().toISOString();
    const status: RefundRecord['status'] = input.submitForApproval ? 'Pending Approval' : 'Draft';

    const record: RefundRecord = {
      id: makeId('ref'),
      referenceId: formatSeqRef(s.settings.numbering.refundPrefix, seq),
      rmaId: rma.id,
      orderLineId: order.id,
      branchId: rma.branchId,
      qty: input.qty,
      grossRefundable: calc.grossRefundable,
      deductions: calc.deductions,
      totalDeductions: calc.totalDeductions,
      netRefundAmount: calc.netRefundAmount,
      paymentLabel: input.paymentLabel,
      status,
      recordedDate: input.recordedDate,
      rootCause: input.rootCause,
      simulatedRefNote: input.simulatedRefNote || 'Simulated local record only — no real payment executed.',
      createdAt: now,
      updatedAt: now,
    };

    persistState(set, (st) => ({
      refunds: [record, ...st.refunds],
      settings: {
        ...st.settings,
        numbering: {
          ...st.settings.numbering,
          nextSeq: { ...st.settings.numbering.nextSeq, refund: seq + 1 },
        },
      },
      activities: [
        makeActivity(
          st,
          'Refunds',
          'Created refund record',
          'refund',
          record.id,
          record.referenceId,
          `Recorded simulated refund of ₹${record.netRefundAmount.toFixed(2)} for ${rma.rmaNumber}.`,
          'info'
        ),
        ...st.activities,
      ].slice(0, 120),
    }));

    return { ok: true, data: record };
  },

  updateRefundStatus: (id, status, note) => {
    const s = get();
    const ref = s.refunds.find((r) => r.id === id);
    if (!ref) return { ok: false, error: 'Refund record not found.' };
    const now = new Date().toISOString();

    persistState(set, (st) => ({
      refunds: st.refunds.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              approvalBy: status === 'Approved' || status === 'Posted' ? st.currentActorName : r.approvalBy,
              approvedAt: status === 'Approved' ? now : r.approvedAt,
              postedAt: status === 'Posted' ? now : r.postedAt,
              reversalReason: status === 'Reversed' || status === 'Voided' ? note : r.reversalReason,
              updatedAt: now,
            }
          : r
      ),
      rmas:
        status === 'Posted'
          ? st.rmas.map((m) =>
              m.id === ref.rmaId
                ? {
                    ...m,
                    status: 'Completed',
                    updatedAt: now,
                    revisions: [
                      ...m.revisions,
                      {
                        version: m.revisions.length + 1,
                        status: 'Completed',
                        requestedQty: m.requestedQty,
                        reason: m.reason,
                        note: `Simulated refund ${ref.referenceId} posted.`,
                        changedBy: st.currentActorName,
                        changedAt: now,
                      },
                    ],
                  }
                : m
            )
          : st.rmas,
      activities: [
        makeActivity(
          st,
          'Refunds',
          `Refund ${status}`,
          'refund',
          id,
          ref.referenceId,
          `${ref.referenceId} marked as ${status} (Simulated local accounting). ${note || ''}`,
          status === 'Reversed' || status === 'Voided' ? 'warning' : 'success'
        ),
        ...st.activities,
      ].slice(0, 120),
    }));

    return { ok: true };
  },

  updateSettings: (patch) => {
    persistState(set, (st) => ({
      settings: { ...st.settings, ...patch },
      activities: [
        makeActivity(st, 'Settings', 'Updated settings', 'settings', 'settings', 'Config', 'Updated business profile or configuration preferences.', 'info'),
        ...st.activities,
      ].slice(0, 120),
    }));
    return { ok: true };
  },

  addBranch: (branch) => {
    const newBranch = { ...branch, id: makeId('br') };
    persistState(set, (st) => ({
      branches: [...st.branches, newBranch],
      activities: [
        makeActivity(st, 'Settings', 'Added branch', 'branch', newBranch.id, newBranch.code, `Added hub ${newBranch.name}.`, 'success'),
        ...st.activities,
      ].slice(0, 120),
    }));
    return { ok: true };
  },

  updatePolicy: (id, patch) => {
    persistState(set, (st) => ({
      policies: st.policies.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      activities: [
        makeActivity(st, 'Settings', 'Updated policy', 'policy', id, patch.code ?? id, 'Updated return policy configuration.', 'info'),
        ...st.activities,
      ].slice(0, 120),
    }));
    return { ok: true };
  },

  addPolicy: (policy) => {
    const newPol = { ...policy, id: makeId('pol') };
    persistState(set, (st) => ({
      policies: [...st.policies, newPol],
      activities: [
        makeActivity(st, 'Settings', 'Added policy', 'policy', newPol.id, newPol.code, `Created return policy ${newPol.name}.`, 'success'),
        ...st.activities,
      ].slice(0, 120),
    }));
    return { ok: true };
  },

  validateAndRestoreBackup: (jsonText) => {
    try {
      const parsed = JSON.parse(jsonText);
      const check = backupSchema.safeParse(parsed);
      if (!check.success) {
        return {
          ok: false,
          error: `Backup schema invalid: ${check.error.issues[0]?.message ?? 'Required collections missing.'}`,
        };
      }
      const nextDb = parsed as PersistedDatabase;
      saveDatabase(nextDb);
      set({
        ...nextDb,
        toasts: get().toasts,
      });
      if (nextDb.settings?.theme === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
      return {
        ok: true,
        data: { orders: nextDb.orders.length, rmas: nextDb.rmas.length },
      };
    } catch {
      return { ok: false, error: 'Invalid JSON file. Existing demo data was NOT modified.' };
    }
  },

  resetDemoData: () => {
    const seed = createSeedDatabase();
    saveDatabase(seed);
    document.documentElement.classList.remove('dark');
    set({ ...seed, toasts: get().toasts });
    get().addToast({
      title: 'Demo data reset',
      message: 'Restored initial synthetic Tamil Nadu demo dataset.',
      type: 'info',
    });
  },
}));
