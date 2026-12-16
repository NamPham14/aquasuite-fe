import type { PaymentVoucherStatus, VoucherPaymentMethod } from './paymentVoucher.types.ts'

export type ThreeWayMatchStatus = 'PENDING_REVIEW' | 'MATCHED' | 'PARTIALLY_MATCHED' | 'MISMATCHED'
export type LineMatchStatus = 'MATCHED' | 'QTY_MISMATCH' | 'PRICE_MISMATCH'
export type SupplierInvoicePaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID'
export type SupplierInvoiceStatus = 'DRAFT' | 'CONFIRMED' | 'VOIDED'

export interface SupplierPayableSummaryResponse {
  supplierId: string
  supplierCode: string
  supplierName: string
  taxCode?: string | null
  phone?: string | null
  email?: string | null
  bankName?: string | null
  bankAccountNo?: string | null
  bankAccountHolder?: string | null
  defaultPaymentTermDays?: number | null
  totalInvoiced: number
  totalPaid: number
  totalRemaining: number
  overdueAmount: number
  dueSoonAmount: number
  openInvoiceCount: number
  mismatchedInvoiceCount: number
}

export interface UpdateSupplierFinanceProfileRequest {
  bankName?: string
  bankBranch?: string
  bankAccountNo?: string
  bankAccountHolder?: string
  defaultPaymentTermDays?: number
  creditLimit?: number
  note?: string
}

export interface SupplierFinanceProfileResponse {
  supplierId: string
  supplierCode: string
  supplierName: string
  bankName?: string | null
  bankBranch?: string | null
  bankAccountNo?: string | null
  bankAccountHolder?: string | null
  defaultPaymentTermDays?: number | null
  creditLimit?: number | null
  note?: string | null
  updatedBy?: string | null
  updatedAt?: string | null
}

export interface GrnCandidateSummaryResponse {
  goodsReceiptId: string
  receiptCode: string
  receiptDate?: string | null
  status: string
  totalAmount: number
  supplierInvoiceNo?: string | null
  alreadyLinkedToInvoice: boolean
}

export interface PoItemMatchingCandidateResponse {
  purchaseOrderItemId: string
  variantId: string
  sku: string
  productName: string
  unit?: string | null
  quantityOrdered: number
  quantityReceived: number
  quantityAlreadyInvoiced: number
  remainingToInvoiceQty: number
  unitCost: number
}

export interface PoMatchingCandidateResponse {
  purchaseOrderId: string
  poCode: string
  supplierId: string
  supplierCode?: string | null
  supplierName?: string | null
  status: string
  orderDate?: string | null
  expectedDate?: string | null
  totalAmount: number
  confirmedGrns: GrnCandidateSummaryResponse[]
  items: PoItemMatchingCandidateResponse[]
}

export interface SupplierInvoiceListItemResponse {
  supplierInvoiceId: string
  systemInvoiceCode: string
  supplierId: string
  supplierCode?: string | null
  supplierName?: string | null
  purchaseOrderId?: string | null
  poCode?: string | null
  supplierInvoiceNo: string
  invoiceSymbol?: string | null
  invoiceDate: string
  dueDate?: string | null
  goodsSubtotal: number
  discountAmount: number
  vatAmount: number
  landedCostAmount: number
  totalAmount: number
  paidAmount: number
  remainingAmount: number
  matchingStatus: ThreeWayMatchStatus
  discrepancyApproved?: boolean | null
  paymentStatus: SupplierInvoicePaymentStatus
  status: SupplierInvoiceStatus
  overdue: boolean
  createdAt?: string | null
}

export interface SupplierInvoiceLineMatchResponse {
  supplierInvoiceItemId: string
  purchaseOrderItemId?: string | null
  variantId: string
  sku?: string | null
  itemName: string
  unit?: string | null
  poQtySnapshot: number
  grnQtySnapshot: number
  invoicedQty: number
  poUnitCostSnapshot: number
  invoicedUnitCost: number
  discountAmount: number
  vatRate: number
  vatAmount: number
  allocatedLandedCost: number
  lineTotal: number
  lineMatchStatus: LineMatchStatus
  matchNote?: string | null
}

export interface SupplierPaymentHistoryItemResponse {
  allocationId: string
  voucherId: string
  voucherCode?: string | null
  voucherStatus?: PaymentVoucherStatus | null
  voucherDate?: string | null
  paymentMethod?: VoucherPaymentMethod | null
  allocatedAmount: number
  discountAmount: number
  allocationStatus: 'ACTIVE' | 'REVERSED' | string
  paidAt?: string | null
}

export interface SupplierInvoiceDetailResponse {
  supplierInvoiceId: string
  systemInvoiceCode: string
  supplierId: string
  supplierCode?: string | null
  supplierName?: string | null
  supplierTaxCode?: string | null
  purchaseOrderId?: string | null
  poCode?: string | null
  linkedGrnIds?: string[]
  linkedGrnCodes?: string[]
  supplierInvoiceNo: string
  invoiceSymbol?: string | null
  invoiceDate: string
  dueDate?: string | null
  goodsSubtotal: number
  discountAmount: number
  vatAmount: number
  landedCostAmount: number
  totalAmount: number
  paidAmount: number
  remainingAmount: number
  matchingStatus: ThreeWayMatchStatus
  matchingSummary?: Record<string, unknown> | null
  discrepancyApproved?: boolean | null
  discrepancyApprovalNote?: string | null
  discrepancyApprovedBy?: string | null
  discrepancyApprovedAt?: string | null
  paymentStatus: SupplierInvoicePaymentStatus
  status: SupplierInvoiceStatus
  attachmentUrl?: string | null
  note?: string | null
  createdBy?: string | null
  createdAt?: string | null
  updatedAt?: string | null
  items: SupplierInvoiceLineMatchResponse[]
  paymentHistory: SupplierPaymentHistoryItemResponse[]
}

export interface SupplierInvoiceItemRequest {
  purchaseOrderItemId?: string
  variantId: string
  invoicedQty: number
  invoicedUnitCost: number
  discountAmount?: number
  vatRate?: number
}

export interface CreateSupplierInvoiceRequest {
  supplierId: string
  purchaseOrderId?: string
  goodsReceiptIds?: string[]
  supplierInvoiceNo: string
  invoiceSymbol?: string
  invoiceDate: string
  dueDate?: string
  discountAmount?: number
  landedCostAmount?: number
  attachmentUrl?: string
  note?: string
  items: SupplierInvoiceItemRequest[]
}

export interface ApproveSupplierDiscrepancyRequest {
  approvalNote: string
}

export interface ProposedInvoicePaymentLineRequest {
  supplierInvoiceId: string
  allocatedAmount: number
  discountAmount?: number
}

export interface ProposeSupplierPaymentVoucherRequest {
  supplierId: string
  cashAccountId: string
  paymentMethod: VoucherPaymentMethod
  allocationMode?: 'FIFO' | 'SPECIFIC' | string
  totalPayAmount?: number
  totalDiscountAmount?: number
  specificLines?: ProposedInvoicePaymentLineRequest[]
  reason?: string
  submitImmediately?: boolean
}

export interface ProposedPaymentVoucherResponse {
  voucherId: string
  voucherCode: string
  status: PaymentVoucherStatus
  amount: number
  discountAmount: number
  requiresOwnerApproval: boolean
  allocatedInvoiceCount: number
}

export interface SupplierPayableListParams {
  keyword?: string
  hasDebtOnly?: boolean
  page?: number
  size?: number
  sortBy?: string
  direction?: 'asc' | 'desc'
}

export interface SupplierInvoiceListParams {
  supplierId?: string
  matchingStatus?: ThreeWayMatchStatus
  paymentStatus?: SupplierInvoicePaymentStatus
  overdueOnly?: boolean
  keyword?: string
  page?: number
  size?: number
  sortBy?: string
  direction?: 'asc' | 'desc'
}
