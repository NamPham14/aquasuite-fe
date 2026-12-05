export type CashAccountType = 'CASH' | 'BANK'
export type CashAccountStatus = 'ACTIVE' | 'INACTIVE'

export type PaymentVoucherCategory =
  | 'SUPPLIER_PAYMENT'
  | 'CUSTOMER_REFUND'
  | 'OPERATING_EXPENSE'
  | 'FREIGHT_LANDED_COST'
  | 'PETTY_CASH'
  | 'INTERNAL_TRANSFER'

export type PayeeType = 'SUPPLIER' | 'CUSTOMER' | 'STAFF' | 'OTHER'
export type VoucherPaymentMethod = 'CASH' | 'BANK_TRANSFER'
export type PaymentVoucherStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'PAID'
  | 'REJECTED'
  | 'CANCELLED'
  | 'VOIDED'

export type SupplierAllocationStatus = 'ACTIVE' | 'REVERSED'

export interface CashAccountResponse {
  cashAccountId: string
  accountCode: string
  accountName: string
  accountType: CashAccountType
  bankName?: string | null
  bankBranch?: string | null
  bankAccountNo?: string | null
  accountHolder?: string | null
  openingBalance: number
  currentBalance: number
  minAlertBalance: number
  lowBalanceAlert: boolean
  isDefault?: boolean | null
  status: CashAccountStatus
  note?: string | null
  createdAt?: string | null
  updatedAt?: string | null
}

export interface CreateCashAccountRequest {
  accountCode: string
  accountName: string
  accountType: CashAccountType
  bankName?: string
  bankBranch?: string
  bankAccountNo?: string
  accountHolder?: string
  openingBalance?: number
  minAlertBalance?: number
  isDefault?: boolean
  note?: string
}

export interface UpdateCashAccountRequest {
  accountName?: string
  bankName?: string
  bankBranch?: string
  bankAccountNo?: string
  accountHolder?: string
  minAlertBalance?: number
  isDefault?: boolean
  status?: CashAccountStatus
  note?: string
}

export interface CashLedgerEntryResponse {
  entryId: string
  entryDate: string
  postedAt?: string | null
  direction: 'INFLOW' | 'OUTFLOW' | string
  sourceType: string
  documentCode: string
  category?: string | null
  counterpartyName?: string | null
  description?: string | null
  debitAccount?: string | null
  creditAccount?: string | null
  inflowAmount: number
  outflowAmount: number
  runningBalance: number
  bankReferenceNo?: string | null
}

export interface CashAccountLedgerResponse {
  account: CashAccountResponse
  ledgerBookCode: string
  fromDate: string
  toDate: string
  openingBalance: number
  totalInflow: number
  totalOutflow: number
  closingBalance: number
  entries: CashLedgerEntryResponse[]
}

export interface VoucherSupplierAllocationItemRequest {
  supplierInvoiceId: string
  allocatedAmount: number
  discountAmount?: number
}

export interface VoucherAllocationLineResponse {
  allocationId: string
  supplierInvoiceId: string
  systemInvoiceCode?: string | null
  supplierInvoiceNo?: string | null
  invoiceDate?: string | null
  dueDate?: string | null
  invoiceTotalAmount?: number | null
  allocatedAmount: number
  discountAmount: number
  status: SupplierAllocationStatus
  createdAt?: string | null
  reversedAt?: string | null
}

export interface OfficialFormMetadata {
  primaryFormCode: string
  primaryFormTitle: string
  availableForms: string[]
  circularReference?: string | null
  accountingEntry?: string | null
  amountInWords?: string | null
  receivedConfirmationText?: string | null
  payerCompanyName?: string | null
  payerBankName?: string | null
  payerBankAccount?: string | null
  payerAccountHolder?: string | null
}

export interface PaymentVoucherListItemResponse {
  voucherId: string
  voucherCode: string
  voucherBook?: string | null
  voucherCategory: PaymentVoucherCategory
  payeeType: PayeeType
  supplierId?: string | null
  supplierName?: string | null
  customerId?: string | null
  customerName?: string | null
  orderId?: string | null
  orderCode?: string | null
  linkedRefundTransactionId?: string | null
  cashAccountId: string
  cashAccountCode?: string | null
  cashAccountName?: string | null
  targetCashAccountId?: string | null
  targetCashAccountName?: string | null
  paymentMethod: VoucherPaymentMethod
  debitAccount?: string | null
  creditAccount?: string | null
  isPnlCounted?: boolean | null
  voucherDate: string
  amount: number
  paymentDiscountAmount?: number | null
  recipientName: string
  reason: string
  status: PaymentVoucherStatus
  requiresOwnerApproval?: boolean | null
  officialFormType?: string | null
  createdBy?: string | null
  createdByName?: string | null
  approvedBy?: string | null
  approvedByName?: string | null
  approvedAt?: string | null
  paidBy?: string | null
  paidByName?: string | null
  paidAt?: string | null
  createdAt?: string | null
}

export interface PaymentVoucherDetailResponse {
  voucherId: string
  idempotencyKey?: string | null
  voucherCode: string
  voucherBook?: string | null
  voucherCategory: PaymentVoucherCategory
  payeeType: PayeeType
  supplierId?: string | null
  supplierCode?: string | null
  supplierName?: string | null
  customerId?: string | null
  customerCode?: string | null
  customerName?: string | null
  orderId?: string | null
  orderCode?: string | null
  linkedRefundTransactionId?: string | null
  cashAccountId: string
  cashAccountCode?: string | null
  cashAccountName?: string | null
  cashAccountBankName?: string | null
  cashAccountBankNo?: string | null
  cashAccountHolder?: string | null
  targetCashAccountId?: string | null
  targetCashAccountCode?: string | null
  targetCashAccountName?: string | null
  paymentMethod: VoucherPaymentMethod
  debitAccount?: string | null
  creditAccount?: string | null
  isPnlCounted?: boolean | null
  voucherDate: string
  amount: number
  paymentDiscountAmount?: number | null
  amountInWords?: string | null
  recipientName: string
  recipientAddress?: string | null
  recipientBankName?: string | null
  recipientBankAccount?: string | null
  reason: string
  attachedDocCount?: number | null
  attachedDocRefs?: string | null
  bankReferenceNo?: string | null
  status: PaymentVoucherStatus
  requiresOwnerApproval?: boolean | null
  rejectionReason?: string | null
  voidReason?: string | null
  createdBy?: string | null
  createdByName?: string | null
  submittedAt?: string | null
  approvedBy?: string | null
  approvedByName?: string | null
  approvedAt?: string | null
  rejectedBy?: string | null
  rejectedByName?: string | null
  rejectedAt?: string | null
  paidBy?: string | null
  paidByName?: string | null
  paidAt?: string | null
  voidedBy?: string | null
  voidedByName?: string | null
  voidedAt?: string | null
  createdAt?: string | null
  updatedAt?: string | null
  officialForm?: OfficialFormMetadata | null
  supplierAllocations?: VoucherAllocationLineResponse[]
}

export interface PaymentVoucherStatsResponse {
  draftCount: number
  pendingApprovalCount: number
  pendingApprovalAmount: number
  approvedAwaitPaymentCount: number
  approvedAwaitPaymentAmount: number
  paidInPeriodCount: number
  paidInPeriodAmount: number
  paidPnlExpenseAmount: number
  pendingRefundCandidatesCount: number
  pendingRefundCandidatesAmount: number
  lowBalanceAccountsCount: number
}

export interface RefundCandidateResponse {
  refundTransactionId: string
  transactionCode: string
  orderId?: string | null
  orderCode?: string | null
  customerId?: string | null
  customerCode?: string | null
  customerName?: string | null
  customerPhone?: string | null
  invoiceId?: string | null
  amount: number
  paymentMethod?: string | null
  status: string
  description?: string | null
  transactionDate?: string | null
  createdBy?: string | null
  createdByName?: string | null
  hasActiveVoucher: boolean
}

export interface CreatePaymentVoucherRequest {
  idempotencyKey: string
  voucherBook?: string
  voucherCategory: PaymentVoucherCategory
  payeeType: PayeeType
  supplierId?: string
  customerId?: string
  orderId?: string
  linkedRefundTransactionId?: string
  cashAccountId: string
  targetCashAccountId?: string
  paymentMethod: VoucherPaymentMethod
  isPnlCounted?: boolean
  voucherDate?: string
  amount: number
  paymentDiscountAmount?: number
  recipientName: string
  recipientAddress?: string
  recipientBankName?: string
  recipientBankAccount?: string
  reason: string
  attachedDocCount?: number
  attachedDocRefs?: string
  submitImmediately?: boolean
  supplierAllocations?: VoucherSupplierAllocationItemRequest[]
}

export interface UpdatePaymentVoucherRequest {
  voucherBook?: string
  voucherCategory: PaymentVoucherCategory
  payeeType: PayeeType
  supplierId?: string
  customerId?: string
  orderId?: string
  linkedRefundTransactionId?: string
  cashAccountId: string
  targetCashAccountId?: string
  paymentMethod: VoucherPaymentMethod
  isPnlCounted?: boolean
  voucherDate?: string
  amount: number
  paymentDiscountAmount?: number
  recipientName: string
  recipientAddress?: string
  recipientBankName?: string
  recipientBankAccount?: string
  reason: string
  attachedDocCount?: number
  attachedDocRefs?: string
  supplierAllocations?: VoucherSupplierAllocationItemRequest[]
}

export interface ConfirmVoucherPaidRequest {
  bankReferenceNo?: string
  paidDate?: string
}

export interface VoucherActionReasonRequest {
  reason: string
}

export interface PaymentVoucherListParams {
  status?: PaymentVoucherStatus
  voucherCategory?: PaymentVoucherCategory
  cashAccountId?: string
  isPnlCounted?: boolean
  keyword?: string
  from?: string
  to?: string
  page?: number
  size?: number
  sortBy?: string
  direction?: 'ASC' | 'DESC' | 'asc' | 'desc'
}
