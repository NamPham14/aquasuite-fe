export type RevenueGroupBy =
  | 'DAY'
  | 'WEEK'
  | 'MONTH'
  | 'QUARTER'
  | 'YEAR'
  | 'CATEGORY'
  | 'BRAND'
  | 'PRODUCT'
  | 'STAFF'
  | 'CHANNEL'

export interface RevenueDimensionRowResponse {
  dimensionKey: string
  dimensionLabel: string
  orderCount: number
  quantitySold: number
  grossRevenue: number
  discountAmount: number
  netRevenue: number
  cogs: number
  grossProfit: number
  grossMarginPercent: number
  revenueSharePercent: number
}

export interface RevenueReportResponse {
  fromDate: string
  toDate: string
  groupBy: RevenueGroupBy | string
  totalOrders: number
  grossRevenue: number
  discountAmount: number
  netRevenue: number
  cogs: number
  grossProfit: number
  grossMarginPercent: number
  rows: RevenueDimensionRowResponse[]
}

export interface PnlLineItemResponse {
  lineCode: string
  lineName: string
  formulaNote?: string | null
  currentPeriodAmount: number
  previousPeriodAmount: number
  changeAmount: number
  changePercent?: number | null
  revenueSharePercent?: number | null
  drilldownAvailable: boolean
  detailNote?: string | null
}

export interface PnlReportResponse {
  formCode: string
  reportTitle: string
  fromDate: string
  toDate: string
  previousFromDate: string
  previousToDate: string
  grossRevenue: number
  revenueDeductions: number
  netRevenue: number
  costOfGoodsSold: number
  grossProfit: number
  financialIncome: number
  operatingExpenses: number
  operatingProfit: number
  profitBeforeTax: number
  netProfitMarginPercent: number
  taxNote: string
  lines: PnlLineItemResponse[]
}

export interface PnlDrilldownItemResponse {
  lineCode: string
  documentType: string
  documentId?: string | null
  documentCode?: string | null
  documentDate?: string | null
  partnerName?: string | null
  categoryOrChannel?: string | null
  amount: number
  description?: string | null
}

export type DebtAgingType = 'AR' | 'AP'

export interface DebtAgingPartnerRowResponse {
  partnerId: string
  partnerCode?: string | null
  partnerName: string
  phone?: string | null
  openInvoiceCount: number
  earliestDueDate?: string | null
  maxOverdueDays: number
  currentAmount: number
  overdue1To30: number
  overdue31To60: number
  overdue61To90: number
  overdueOver90: number
  totalRemaining: number
}

export interface DebtAgingReportResponse {
  agingType: DebtAgingType | string
  asOfDate: string
  totalPartners: number
  totalOpenInvoices: number
  totalCurrentAmount: number
  totalOverdue1To30: number
  totalOverdue31To60: number
  totalOverdue61To90: number
  totalOverdueOver90: number
  grandTotalRemaining: number
  rows: DebtAgingPartnerRowResponse[]
}

export interface InventoryValuationRowResponse {
  variantId: string
  sku: string
  productId?: string | null
  productCode?: string | null
  productName: string
  variantName?: string | null
  unit?: string | null
  categoryId?: string | null
  categoryName?: string | null
  brandId?: string | null
  brandName?: string | null
  warehouseCode?: string | null
  onHandQty: number
  reservedQty: number
  availableQty: number
  unitCost: number
  totalStockValue: number
  valueSharePercent: number
}

export interface InventoryValuationReportResponse {
  asOfDate: string
  warehouseCode?: string | null
  categoryId?: string | null
  brandId?: string | null
  keyword?: string | null
  totalSkuRows: number
  totalOnHandQty: number
  totalReservedQty: number
  totalAvailableQty: number
  totalInventoryValue: number
  rows: InventoryValuationRowResponse[]
}

export interface RevenueReportQueryParams {
  from?: string
  to?: string
  groupBy?: RevenueGroupBy | string
}

export interface PnlReportQueryParams {
  from?: string
  to?: string
}

export interface PnlDrilldownQueryParams {
  lineCode: string
  from?: string
  to?: string
}

export interface DebtAgingReportQueryParams {
  type?: DebtAgingType
  asOfDate?: string
}

export interface InventoryValuationQueryParams {
  warehouseCode?: string
  categoryId?: string
  brandId?: string
  keyword?: string
}

export type FinancialReportExportType = 'REVENUE' | 'PNL' | 'AR_AGING' | 'AP_AGING' | 'INVENTORY'

export interface FinancialReportExportParams {
  type: FinancialReportExportType
  from?: string
  to?: string
  groupBy?: RevenueGroupBy | string
  asOfDate?: string
  warehouseCode?: string
  categoryId?: string
  brandId?: string
  keyword?: string
}
