export type UserRole =
  | 'operations_manager'
  | 'support_agent'
  | 'returns_clerk'
  | 'quality_inspector'
  | 'finance_reviewer';

export type PermissionKey =
  | 'orders:read'
  | 'orders:write'
  | 'orders:import'
  | 'rmas:read'
  | 'rmas:write'
  | 'rmas:approve'
  | 'inbound:read'
  | 'inbound:write'
  | 'inbound:exception'
  | 'inspections:read'
  | 'inspections:write'
  | 'inspections:approve'
  | 'restock:read'
  | 'restock:write'
  | 'refunds:read'
  | 'refunds:write'
  | 'refunds:approve'
  | 'refunds:reverse'
  | 'reports:read'
  | 'reports:export'
  | 'settings:manage'
  | 'data:backup'
  | 'data:reset'
  | 'records:archive';

export interface BranchSite {
  id: string;
  code: string;
  name: string;
  city: string;
  state: string;
  address: string;
  contactAlias: string;
  active: boolean;
}

export interface ReturnPolicySnapshot {
  id: string;
  code: string;
  name: string;
  returnWindowDays: number;
  restockingFeePct: number;
  allowExchange: boolean;
  damageDeductionPct: number;
  missingItemFeeInr: number;
  eligibleCategories: string[];
  description: string;
  active: boolean;
}

export interface OrderLineRecord {
  id: string;
  referenceId: string;
  orderId: string;
  channel: string;
  customerAlias: string;
  customerContact: string;
  sku: string;
  productName: string;
  category: string;
  branchId: string;
  lineQty: number;
  salePrice: number; // unit price in INR (excl. tax)
  taxAmount: number; // total line tax in INR
  fulfilmentDate: string; // YYYY-MM-DD
  policySnapshotId: string;
  policySnapshot: {
    name: string;
    returnWindowDays: number;
    restockingFeePct: number;
    damageDeductionPct: number;
    missingItemFeeInr: number;
    allowExchange: boolean;
  };
  status: 'Fulfilled' | 'Partially Returned' | 'Fully Returned' | 'Archived';
  source: 'Manual' | 'CSV Import';
  notes?: string;
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type RmaStatus =
  | 'Draft'
  | 'Pending Review'
  | 'Approved'
  | 'In Transit'
  | 'Partially Received'
  | 'Received'
  | 'Inspected'
  | 'Completed'
  | 'Rejected'
  | 'Cancelled'
  | 'Exception';

export type PolicyOutcome =
  | 'Eligible'
  | 'Window Expired'
  | 'Qty Exceeded'
  | 'Fee Applicable'
  | 'Manual Exception';

export interface RmaRevision {
  version: number;
  status: RmaStatus;
  requestedQty: number;
  reason: string;
  note: string;
  changedBy: string;
  changedAt: string;
}

export interface RmaRecord {
  id: string;
  rmaNumber: string;
  orderLineId: string;
  branchId: string;
  requestedQty: number;
  reason: string;
  reasonDetail: string;
  requestDate: string; // YYYY-MM-DD
  policyOutcome: PolicyOutcome;
  policyExplanation: string;
  supportingImageName?: string;
  supportingImageDataUrl?: string; // local preview only
  supportingNote?: string;
  status: RmaStatus;
  priority: 'Normal' | 'High' | 'Urgent';
  decisionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  assignedTo: string;
  preferredResolution: 'Refund' | 'Exchange' | 'Store Credit';
  revisions: RmaRevision[];
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ReceivedCondition =
  | 'Sealed / Unopened'
  | 'Opened - Intact'
  | 'Minor Packaging Wear'
  | 'Visible Damage'
  | 'Missing Accessories'
  | 'Wrong Item';

export type InboundStatus =
  | 'Expected'
  | 'Partial Receipt'
  | 'Received'
  | 'Discrepancy Hold'
  | 'Exception Approved'
  | 'Archived';

export interface InboundReceiptRecord {
  id: string;
  referenceId: string;
  rmaId: string;
  branchId: string;
  packageRef: string;
  carrierLabel: string; // simulated label only
  receivedDate: string;
  actualQty: number;
  expectedQty: number;
  receivedCondition: ReceivedCondition;
  intakeWorker: string;
  missingItems: string;
  discrepancyNote?: string;
  isOverReceiptException: boolean;
  exceptionApprovedBy?: string;
  status: InboundStatus;
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type InspectionGrade =
  | 'A - Like New'
  | 'B - Minor Wear'
  | 'C - Refurbishable'
  | 'D - Damaged'
  | 'F - Unusable';

export type DispositionDecision =
  | 'Sellable'
  | 'Refurbish'
  | 'Quarantine'
  | 'Recycle'
  | 'Reject';

export interface ChecklistItem {
  id: string;
  label: string;
  result: 'Pass' | 'Fail' | 'N/A';
  note?: string;
}

export interface InspectionRecord {
  id: string;
  referenceId: string;
  rmaId: string;
  inboundId: string;
  branchId: string;
  sku: string;
  productName: string;
  inspectedQty: number;
  checklistName: string;
  checklistItems: ChecklistItem[];
  grade: InspectionGrade;
  defectNote: string;
  inspector: string;
  inspectedDate: string;
  recoveryEstimate: number; // INR
  disposition: DispositionDecision;
  status: 'Draft' | 'Pending Approval' | 'Approved' | 'Rejected' | 'Archived';
  approvedBy?: string;
  approvedAt?: string;
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type StockBucket =
  | 'Recorded'
  | 'Held'
  | 'Available'
  | 'Reserved'
  | 'Dispatched'
  | 'Returned'
  | 'Damaged';

export interface StockMovement {
  id: string;
  movementRef: string;
  branchId: string;
  sku: string;
  productName: string;
  rmaId?: string;
  restockId?: string;
  bucket: StockBucket;
  qtyDelta: number; // positive or negative
  binCode: string;
  reason: string;
  recordedBy: string;
  recordedAt: string;
}

export type RestockStatus =
  | 'Pending Review'
  | 'Approved'
  | 'Posted'
  | 'Blocked (Non-Sellable)'
  | 'Reversed'
  | 'Archived';

export interface RestockRecord {
  id: string;
  referenceId: string;
  rmaId: string;
  inspectionId: string;
  branchId: string;
  sku: string;
  productName: string;
  disposition: DispositionDecision;
  stockMovementRef: string;
  destinationBin: string;
  replacementOrderRef?: string;
  actionType: 'Restock' | 'Exchange' | 'Quarantine Move' | 'Write-Off / Recycle';
  qty: number;
  status: RestockStatus;
  creditPosted: boolean; // prevents duplicate stock credit
  notes?: string;
  reviewedBy?: string;
  postedAt?: string;
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type RefundPaymentLabel =
  | 'Simulated Bank Transfer (IMPS/NEFT)'
  | 'Simulated UPI Refund'
  | 'Simulated Store Credit'
  | 'Simulated Card Reversal'
  | 'Exchange Value Offset';

export type RefundStatus =
  | 'Draft'
  | 'Pending Approval'
  | 'Approved'
  | 'Posted'
  | 'Voided'
  | 'Reversed';

export interface RefundDeductionItem {
  id: string;
  label: string;
  amount: number;
  ruleBasis: string;
}

export interface RefundRecord {
  id: string;
  referenceId: string;
  rmaId: string;
  orderLineId: string;
  branchId: string;
  qty: number;
  grossRefundable: number; // unit salePrice * qty + proportional tax
  deductions: RefundDeductionItem[];
  totalDeductions: number;
  netRefundAmount: number;
  paymentLabel: RefundPaymentLabel;
  status: RefundStatus;
  approvalBy?: string;
  approvedAt?: string;
  recordedDate: string;
  postedAt?: string;
  rootCause: string;
  simulatedRefNote: string;
  reversalReason?: string;
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  actor: string;
  role: UserRole;
  module:
    | 'Orders'
    | 'RMA'
    | 'Inbound'
    | 'Inspection'
    | 'Restock'
    | 'Refunds'
    | 'Settings'
    | 'System';
  action: string;
  entityType: string;
  entityId: string;
  entityRef: string;
  summary: string;
  severity: 'info' | 'success' | 'warning' | 'danger';
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: 'exception' | 'approval' | 'system' | 'reminder';
  link?: string;
}

export interface BusinessSettings {
  companyName: string;
  brandPrefix: string;
  tagline: string;
  legalEntity: string;
  gstPlaceholder: string;
  supportEmail: string;
  supportPhone: string;
  address: string;
  cityState: string;
  currency: string;
  dateFormat: 'dd MMM yyyy' | 'yyyy-MM-dd' | 'dd/MM/yyyy';
  defaultBranchId: string;
  printFooterNote: string;
  numbering: {
    orderRefPrefix: string;
    rmaPrefix: string;
    inboundPrefix: string;
    inspectionPrefix: string;
    restockPrefix: string;
    refundPrefix: string;
    nextSeq: {
      orderRef: number;
      rma: number;
      inbound: number;
      inspection: number;
      restock: number;
      refund: number;
    };
  };
  dictionaries: {
    channels: string[];
    categories: string[];
    returnReasons: string[];
    bins: string[];
    carriers: string[];
    inspectors: string[];
    intakeWorkers: string[];
  };
  rules: {
    defaultReturnWindowDays: number;
    defaultRestockingFeePct: number;
    autoFlagUrgentAboveInr: number;
    requireSupervisorForOverReceipt: boolean;
    requireApprovalForRefundAboveInr: number;
    allowManualConditionOverride: boolean;
  };
  notifications: {
    alertOnOverReceipt: boolean;
    alertOnWindowExpired: boolean;
    alertOnQuarantine: boolean;
    alertOnHighValueRefund: boolean;
  };
  workingHours: string;
  theme: 'light' | 'dark';
}

export interface PersistedDatabase {
  schemaVersion: number;
  lastUpdated: string;
  currentRole: UserRole;
  currentActorName: string;
  selectedBranchFilter: string; // 'ALL' or branchId
  branches: BranchSite[];
  policies: ReturnPolicySnapshot[];
  orders: OrderLineRecord[];
  rmas: RmaRecord[];
  inboundReceipts: InboundReceiptRecord[];
  inspections: InspectionRecord[];
  restocks: RestockRecord[];
  stockMovements: StockMovement[];
  refunds: RefundRecord[];
  activities: ActivityEvent[];
  notifications: AppNotification[];
  settings: BusinessSettings;
}

export type RolePermissionMatrix = Record<UserRole, PermissionKey[]>;
