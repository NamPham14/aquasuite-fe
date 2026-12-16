import type {
  InventoryReportStockStatus, InventoryValuationFilters, InventoryValuationItem,
  InventoryValuationReport, InventoryValuationSummary, ReportExportFormat,
} from '../types/dashboard.types.ts'

export const numberLabel = (value: number) => value.toLocaleString('vi-VN')

export const INVENTORY_TABS = [
  ['all', 'Tất cả'], ['slow', 'Chậm bán'], ['low', 'Sắp hết'], ['out', 'Hết hàng'],
] as const
export type InventoryTab = (typeof INVENTORY_TABS)[number][0]

export const COST_BASIS_OPTIONS = [
  ['CATALOG_COST', 'Theo sản phẩm'], ['WEIGHTED_RECEIPT_COST', 'Theo giá nhập'],
] as const

export const STOCK_STATUS = {
  IN_STOCK: { tone: 'positive', label: 'Còn hàng' },
  LOW_STOCK: { tone: 'warning', label: 'Sắp hết' },
  OUT_OF_STOCK: { tone: 'danger', label: 'Hết hàng' },
} as const

export function inventoryStatus(row: Pick<InventoryValuationItem, 'onHandQty' | 'availableQty' | 'stockStatus'>) {
  if (row.onHandQty > 0 && row.availableQty <= 0) return { tone: 'warning', label: 'Đã giữ hết' } as const
  return STOCK_STATUS[row.stockStatus]
}

export function inventoryTabParams(tab: InventoryTab, status?: InventoryReportStockStatus) {
  return {
    stockStatus: tab === 'low' ? 'LOW_STOCK' : tab === 'out' ? 'OUT_OF_STOCK' : status,
    onlyInStock: tab !== 'out',
    sortBy: tab === 'slow' ? 'daysSinceLastOutbound' : 'onHandCostValue',
    direction: 'desc',
  } as const
}

export function inventoryExportParams(filters: InventoryValuationFilters, format: ReportExportFormat) {
  return {
    ...filters,
    warehouseCode: filters.warehouseCode ?? undefined,
    categoryId: filters.categoryId ?? undefined,
    brandId: filters.brandId ?? undefined,
    stockStatus: filters.stockStatus ?? undefined,
    keyword: filters.keyword ?? undefined,
    sortBy: format === 'pdf' ? 'onHandCostValue' : filters.sortBy,
    direction: format === 'pdf' || filters.direction === 'DESC' ? 'desc' : 'asc',
    format,
  } as const
}

export function profitWarning({ missingSellingPriceSkuCount, unvaluedSkuCount }: Pick<
  InventoryValuationSummary, 'missingSellingPriceSkuCount' | 'unvaluedSkuCount'
>) {
  const missing = [
    missingSellingPriceSkuCount > 0 && `${numberLabel(missingSellingPriceSkuCount)} mã thiếu giá bán`,
    unvaluedSkuCount > 0 && `${numberLabel(unvaluedSkuCount)} mã thiếu giá vốn`,
  ].filter(Boolean)
  return missing.length > 0 ? 'Chưa chính xác: ' + missing.join(' · ') : null
}

export function showInventoryWarehouses(data?: Pick<InventoryValuationReport, 'byWarehouse'>) {
  return (data?.byWarehouse.length ?? 0) > 1
}

