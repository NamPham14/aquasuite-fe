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

// ── FE-11: Báo cáo Phân tích Doanh thu (/api/v1/dashboard/reports/revenue) ──

export type ReportGranularity = 'DAY' | 'WEEK' | 'MONTH'
export type ReportRevenueBasis = 'ORDER' | 'INVOICE'
export type ReportExportFormat = 'xlsx' | 'pdf'
export type ReportChannelFilter = '' | 'COUNTER' | 'ONLINE' | 'DIRECT_SALES'
export type ReportOrderTypeFilter = '' | 'RETAIL' | 'PROJECT'

export interface RevenueReportPeriod {
  from: string
  to: string
  previousFrom: string
  previousTo: string
  granularity: ReportGranularity
  basis: ReportRevenueBasis
}

export interface RevenueReportFilters {
  channel: string | null
  orderType: string | null
  topLimit: number
}

export interface RevenueReportSummary {
  documentCount: number
  previousDocumentCount: number
  documentCountGrowthPercent: number | null
  primaryRevenue: number
  previousPrimaryRevenue: number
  revenueGrowthPercent: number | null
  averageDocumentValue: number
  previousAverageDocumentValue: number
  confirmedOrderCount: number
  grossOrderSales: number
  orderDiscountAmount: number
  confirmedOrderRevenue: number
  issuedInvoiceCount: number
  invoicedSubtotal: number
  invoicedTaxAmount: number
  invoicedRevenue: number
  collectedCash: number
  refundedCash: number
  netCash: number
  previousNetCash: number
}

export interface RevenueTrendPoint {
  bucketStart: string
  bucketEnd: string
  label: string
  documentCount: number
  revenue: number
  invoicedRevenue: number
  collectedCash: number
  refundedCash: number
}

export interface RevenueChannelBreakdown {
  channel: string
  documentCount: number
  revenue: number
  sharePercent: number
  averageDocumentValue: number
}

export interface RevenueOrderTypeBreakdown {
  orderType: string
  documentCount: number
  revenue: number
  sharePercent: number
  averageDocumentValue: number
}

export interface RevenueCategoryBreakdown {
  categoryId: string
  categoryCode: string
  categoryName: string
  documentCount: number
  quantitySold: number
  revenue: number
  sharePercent: number
}

export interface RevenueBrandBreakdown {
  brandId: string | null
  brandCode: string
  brandName: string
  documentCount: number
  quantitySold: number
  revenue: number
  sharePercent: number
}

export interface RevenueTopProductItem {
  variantId: string
  productId: string
  sku: string
  productName: string
  variantName: string
  color: string | null
  size: string | null
  categoryName: string
  brandName: string
  quantitySold: number
  documentCount: number
  revenue: number
  sharePercent: number
}

export interface RevenueReport {
  period: RevenueReportPeriod
  filters: RevenueReportFilters
  summary: RevenueReportSummary
  trend: RevenueTrendPoint[]
  byChannel: RevenueChannelBreakdown[]
  byOrderType: RevenueOrderTypeBreakdown[]
  byCategory: RevenueCategoryBreakdown[]
  byBrand: RevenueBrandBreakdown[]
  topProducts: RevenueTopProductItem[]
}

export interface RevenueReportParams {
  from?: string
  to?: string
  granularity?: ReportGranularity
  basis?: ReportRevenueBasis
  channel?: string
  orderType?: string
  topLimit?: number
}

export interface RevenueExportParams extends RevenueReportParams {
  format: ReportExportFormat
}

// ── FE-11: Báo cáo Định giá Tồn kho (/api/v1/dashboard/reports/inventory-valuation) ──

export type InventoryCostBasis = 'CATALOG_COST' | 'WEIGHTED_RECEIPT_COST'
export type InventoryReportStockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'
export type InventoryValuationSortBy =
  | 'onHandCostValue'
  | 'retailValue'
  | 'onHandQty'
  | 'daysSinceLastOutbound'
  | 'sku'

export interface InventoryValuationFilters {
  warehouseCode: string | null
  categoryId: string | null
  brandId: string | null
  stockStatus: InventoryReportStockStatus | null
  costBasis: InventoryCostBasis
  slowMovingDays: number
  onlyInStock: boolean
  keyword: string | null
  sortBy: InventoryValuationSortBy
  direction: 'ASC' | 'DESC'
}

export interface InventoryValuationSummary {
  totalSkuCount: number
  inStockSkuCount: number
  lowStockSkuCount: number
  outOfStockSkuCount: number
  totalOnHandQty: number
  totalReservedQty: number
  totalAvailableQty: number
  totalOnHandCostValue: number
  totalReservedCostValue: number
  totalAvailableCostValue: number
  totalRetailValue: number
  potentialGrossProfit: number
  potentialGrossMarginPercent: number
  unvaluedSkuCount: number
  missingSellingPriceSkuCount: number
  inactiveVariantCostValue: number
  slowMovingSkuCount: number
  slowMovingCostValue: number
}

export interface WarehouseValuationItem {
  warehouseCode: string
  skuCount: number
  onHandQty: number
  onHandCostValue: number
  retailValue: number
  sharePercent: number
}

export interface CategoryValuationItem {
  categoryId: string
  categoryCode: string
  categoryName: string
  skuCount: number
  onHandQty: number
  onHandCostValue: number
  retailValue: number
  sharePercent: number
}

export interface BrandValuationItem {
  brandId: string | null
  brandCode: string
  brandName: string
  skuCount: number
  onHandQty: number
  onHandCostValue: number
  retailValue: number
  sharePercent: number
}

export interface InventoryValuationItem {
  inventoryId: string
  variantId: string
  productId: string
  sku: string
  productName: string
  variantName: string
  color: string | null
  size: string | null
  unit: string
  categoryName: string
  brandName: string
  warehouseCode: string
  variantStatus: string
  stockStatus: InventoryReportStockStatus
  onHandQty: number
  reservedQty: number
  availableQty: number
  minimumQty: number
  unitCost: number
  sellingPrice: number | null
  onHandCostValue: number
  reservedCostValue: number
  availableCostValue: number
  retailValue: number
  potentialGrossProfit: number
  lastOutboundAt: string | null
  daysSinceLastOutbound: number
  slowMoving: boolean
}

export interface InventoryValuationItemPage {
  content: InventoryValuationItem[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface InventoryValuationReport {
  generatedAt: string
  filters: InventoryValuationFilters
  summary: InventoryValuationSummary
  byWarehouse: WarehouseValuationItem[]
  byCategory: CategoryValuationItem[]
  byBrand: BrandValuationItem[]
  items: InventoryValuationItemPage
}

export interface InventoryValuationParams {
  warehouseCode?: string
  categoryId?: string
  brandId?: string
  stockStatus?: InventoryReportStockStatus
  costBasis?: InventoryCostBasis
  slowMovingDays?: number
  onlyInStock?: boolean
  keyword?: string
  sortBy?: InventoryValuationSortBy
  direction?: 'asc' | 'desc'
  page?: number
  size?: number
}

export interface InventoryValuationExportParams
  extends Omit<InventoryValuationParams, 'page' | 'size'> {
  format: ReportExportFormat
}

export interface DownloadedReportFile {
  blob: Blob
  fileName: string
}
