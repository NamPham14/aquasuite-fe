import type { DebtStatus } from '../../finance'

/** Khoảng ngày và kỳ liền trước cùng độ dài, định dạng yyyy-MM-dd (giờ Việt Nam). */
export interface DashboardPeriod { from: string; to: string; previousFrom: string; previousTo: string }
export interface DashboardOrderKpi { count: number; value: number; previousCount: number; previousValue: number }
export interface DashboardCashKpi {
  collected: number; refunded: number; net: number
  previousCollected: number; previousRefunded: number; previousNet: number
}
export interface DashboardAmountKpi { value: number; previousValue: number }
export interface DashboardDebtStats { totalOutstanding: number; overdueCustomerCount: number; creditBlockedCustomerCount: number }
export interface DashboardInventoryKpi { lowStockCount: number; outOfStockCount: number }
export interface DashboardDailyPoint { date: string; orderCount: number; orderValue: number; collected: number }
export interface DashboardPendingWork {
  ordersPendingConfirmation: number
  paymentsPendingVerification: number
  quotationsPendingApproval: number
  orderModificationRequestsPending: number
  creditProfileRequestsPending: number
  warrantyTicketsOpen: number
  deliveriesWithIssues: number
  purchaseOrdersAwaitingReceipt: number
  receiptsUnallocated: number
}
export interface DashboardOverdueCustomer {
  customerId: string; customerCode: string; customerName: string; customerType?: string
  outstandingBalance: number; overdueBalance: number; nearestDueDate?: string; debtStatus: DebtStatus
}
export type DashboardStockStatus = 'OUT_OF_STOCK' | 'LOW_STOCK'
export interface DashboardLowStockItem {
  variantId: string; sku: string; productName: string; variantName: string; warehouseCode: string
  availableQty: number; minimumQty: number; stockStatus: DashboardStockStatus
}

/** Phản hồi của GET /api/v1/dashboard/overview (chỉ SHOP_OWNER). */
export interface DashboardOverview {
  period: DashboardPeriod
  orders: DashboardOrderKpi
  cash: DashboardCashKpi
  invoicedRevenue: DashboardAmountKpi
  debt: DashboardDebtStats
  inventory: DashboardInventoryKpi
  dailyTrend: DashboardDailyPoint[]
  pendingWork: DashboardPendingWork
  topOverdueCustomers: DashboardOverdueCustomer[]
  lowStockItems: DashboardLowStockItem[]
}

export interface DashboardOverviewParams { from: string; to: string }
