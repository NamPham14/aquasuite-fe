import type { PageParams } from '../../../shared/api/types'

export type PurchaseOrderStatus =
  | 'DRAFT'
  | 'CONFIRMED'
  | 'PARTIALLY_RECEIVED'
  | 'COMPLETED'
  | 'CANCELLED'

export interface CreatePurchaseOrderItemRequest {
  unitCost?: number | null
  variantId: string
  quantity: number
}

export interface CreatePurchaseOrderRequest {
  supplierId: string
  warehouseId?: string
  warehouseCode?: string
  expectedDate?: string
  note?: string
  items: CreatePurchaseOrderItemRequest[]
}

export interface UpdatePurchaseOrderItemRequest {
  variantId: string
  quantity: number
  unitCost?: number | null
}

export interface UpdatePurchaseOrderRequest {
  expectedDate?: string
  note?: string
  version: number
  items: UpdatePurchaseOrderItemRequest[]
}

export interface CancelPurchaseOrderRequest {
  cancelReason: string
}

export interface ClosePurchaseOrderRequest {
  closeReason: string
}

export interface PurchaseOrderItemResponse {
  productId?: string
  linkedToSupplier?: boolean
  poItemId: string
  variantId: string
  sku: string
  productName: string
  unit: string
  quantity: number
  receivedQty: number
  remainingQty: number
  unitCost?: number | null
  lineTotal?: number | null
  sortOrder: number
  lastSupplyPrice?: number | null
}

export interface PurchaseOrderReceiptItemResponse {
  goodsReceiptId: string
  receiptCode: string
  status: string
  receiptDate: string
  supplierInvoiceNo?: string
  totalAmount: number
  confirmedAt?: string
}

export interface PurchaseOrderResponse {
  purchaseOrderId: string
  poCode: string
  supplierId: string
  supplierName?: string
  supplierCode?: string
  supplierPhone?: string
  warehouseId?: string
  warehouseCode?: string
  status: PurchaseOrderStatus
  orderDate: string
  expectedDate?: string
  totalAmount: number
  note?: string
  createdBy: string
  createdByName?: string
  confirmedBy?: string
  confirmedByName?: string
  confirmedAt?: string
  cancelledBy?: string
  cancelledByName?: string
  cancelledAt?: string
  cancelReason?: string
  closedBy?: string
  closedByName?: string
  closedAt?: string
  closeReason?: string
  version: number
  createdAt: string
  updatedAt: string
  items: PurchaseOrderItemResponse[]
  receipts: PurchaseOrderReceiptItemResponse[]
}

export interface PurchaseOrderListItemResponse {
  purchaseOrderId: string
  poCode: string
  supplierId: string
  supplierName?: string
  supplierCode?: string
  warehouseCode?: string
  status: PurchaseOrderStatus
  orderDate: string
  expectedDate?: string
  totalAmount: number
  totalItems: number
  createdByName?: string
  createdAt: string
}

export interface PurchaseOrderFilterParams extends PageParams {
  search?: string
  supplierId?: string
  status?: PurchaseOrderStatus | ''
  fromDate?: string
  toDate?: string
}

export interface LowStockSuggestionResponse {
  variantId: string
  sku: string
  productName: string
  unit: string
  onHandQty: number
  availableQty: number
  minimumQty: number
  maximumQty?: number
  incomingQty: number
  suggestedQty?: number
  lastSupplyPrice?: number
}

export interface SupplierItemOptionResponse {
  variantId: string
  sku: string
  productName: string
  unit: string
  lastSupplyPrice?: number
  suppliedBySupplier: boolean
}

export interface SupplierOptionResponse {
  supplierId: string
  supplierCode: string
  supplierName: string
  contactName?: string
  phone?: string
  email?: string
  address?: string
}

export interface RestockPrefillCandidateSupplier {
  supplierId: string
  supplierCode: string
  supplierName: string
  matchedSkuCount: number
  suppliesAllSelected: boolean
}

export interface RestockPrefillItemSupplierOption {
  priceSource?: 'PURCHASE_ORDER' | 'SUPPLIER' | null
  supplierId: string
  supplierCode: string
  supplierName: string
  lastSupplyPrice?: number | null
}

export interface RestockPrefillItem {
  referenceCost?: number | null
  variantId: string
  sku: string
  productName: string
  unit: string
  active: boolean
  onHandQty: number
  reservedQty: number
  availableQty: number
  minimumQty: number
  maximumQty?: number | null
  incomingQty: number
  suggestedQty: number
  alreadyCoveredByIncoming: boolean
  lastSupplyPrice?: number | null
  supplierOptions: RestockPrefillItemSupplierOption[]
}

export interface PurchaseOrderRestockPrefillResponse {
  preferredSupplierId?: string | null
  candidateSuppliers: RestockPrefillCandidateSupplier[]
  items: RestockPrefillItem[]
}

export type StockConditionFilter = 'LOW_STOCK' | 'OUT_OF_STOCK' | 'BELOW_QTY' | 'ABOVE_QTY' | 'ALL'

export interface ReplenishmentCategoryOption {
  categoryId: string
  categoryCode: string
  categoryName: string
  status: string
}

export interface ReplenishmentCandidateFilterParams {
  supplierId?: string
  categoryId?: string
  stockCondition?: StockConditionFilter
  thresholdQty?: number
  keyword?: string
  includeUnlinkedSkus?: boolean
  page?: number
  size?: number
}

export interface ReplenishmentCandidate {
  variantId: string
  productId: string
  sku: string
  variantName: string
  productName: string
  categoryId?: string | null
  categoryName?: string | null
  unit: string
  onHandQty: number
  reservedQty: number
  availableQty: number
  minimumQty: number
  maximumQty?: number | null
  incomingQty: number
  suggestedQty: number
  linkedToSupplier: boolean
  coveredByIncoming: boolean
}

export interface RestockLine {
  sku: RestockPrefillItem
  quantity: number
}

export interface RestockPreview {
  groups: { supplierId: string; supplierName: string; items: RestockLine[] }[]
  unassignedItems: RestockLine[]
}
