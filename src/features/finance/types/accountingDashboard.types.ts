export type AlertSeverity = 'HIGH' | 'MEDIUM' | 'INFO'

export type CashflowGranularity = 'DAY' | 'WEEK' | 'MONTH' | 'QUARTER' | 'YEAR'

export type TaskPriority = 'HIGH' | 'MEDIUM' | 'LOW'

export type AccountingBucketCode =
  | 'PENDING_VOUCHER_APPROVAL'
  | 'APPROVED_VOUCHER_AWAITING_PAY'
  | 'CUSTOMER_REFUND_PENDING'
  | 'THREE_WAY_MISMATCH'
  | 'AP_DUE_OR_OVERDUE'
  | 'BANK_TRANSFER_VERIFICATION'
  | 'UNALLOCATED_RECEIPTS_AND_EINVOICE'

export interface SmartAccountingAlertItem {
  alertCode: string
  severity: AlertSeverity
  title: string
  description: string
  count: number
  amount: number
  targetRoute: string
}

export interface AccountingDashboardOverviewResponse {
  fromDate: string
  toDate: string
  totalCashBalance: number
  totalBankBalance: number
  totalLiquidAssets: number
  lowBalanceAccountCount: number
  totalReceivablesAr: number
  overdueReceivablesAr: number
  totalPayablesAp: number
  overduePayablesAp: number
  dueSoonPayablesAp: number
  periodGrossRevenue: number
  periodNetRevenue: number
  periodOperatingExpense: number
  periodProvisionalProfit: number
  todayCashIn: number
  todayCashOut: number
  todayNetCashflow: number
  unreconciledBankTransferCount: number
  unallocatedReceiptCount: number
  pendingVoucherApprovalCount: number
  mismatchedSupplierInvoiceCount: number
  pendingRefundCount: number
  alerts: SmartAccountingAlertItem[]
}

export interface AccountingDashboardOverviewParams {
  from?: string
  to?: string
  cashAccountId?: string
  supplierId?: string
}

export interface AccountingCashflowPointResponse {
  periodKey: string
  periodLabel: string
  inflow: number
  outflow: number
  netFlow: number
}

export interface AccountingCashflowResponse {
  granularity: CashflowGranularity
  fromDate: string
  toDate: string
  cashAccountId?: string | null
  totalInflow: number
  totalOutflow: number
  netCashflow: number
  points: AccountingCashflowPointResponse[]
}

export interface AccountingCashflowParams {
  granularity?: CashflowGranularity
  from?: string
  to?: string
  cashAccountId?: string
}

export interface AccountingTaskItemResponse {
  bucketCode: AccountingBucketCode
  itemId: string
  documentCode: string
  title: string
  subtitle: string
  counterpartyName: string
  amount: number
  dueDate?: string | null
  createdAt?: string | null
  priority: TaskPriority
  statusLabel: string
  requiresOwnerAction: boolean
  targetRoute: string
}

export interface AccountingTaskBucketResponse {
  bucketCode: AccountingBucketCode
  bucketTitle: string
  description: string
  totalCount: number
  totalAmount: number
  priority: TaskPriority
  targetRoute: string
  items: AccountingTaskItemResponse[]
}

export interface AccountingTaskCenterResponse {
  generatedAt: string
  totalPendingTasks: number
  highPriorityCount: number
  totalActionableAmount: number
  buckets: AccountingTaskBucketResponse[]
}

export interface DashboardCashAccountOption {
  cashAccountId: string
  accountCode: string
  accountName: string
  accountType: 'CASH' | 'BANK'
  currentBalance: number
  minAlertBalance: number
  lowBalanceAlert?: boolean
  status: 'ACTIVE' | 'INACTIVE'
}
