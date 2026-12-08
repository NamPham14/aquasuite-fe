import type { SupplierOptionResponse } from './purchaseOrder.types'

export type RfqStatus = 'DRAFT' | 'SENT' | 'QUOTED' | 'CLOSED' | 'CANCELLED'

export type StockConditionFilter = 'LOW_STOCK' | 'OUT_OF_STOCK' | 'BELOW_QTY' | 'ABOVE_QTY' | 'ALL'

export interface CategoryOption {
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
  openRfqCount: number
  pendingRfqQty: number
  rfqState: 'NONE' | 'WAITING_QUOTE' | 'QUOTED'
  suggestedQty: number
  linkedToSupplier: boolean
  hasContract?: boolean
  contractRemainingQty?: number | null
}

export interface RfqItem {
  rfqItemId: string
  variantId: string
  sku: string
  productName: string
  unit: string
  quantity: number
  note?: string | null
  sortOrder: number
}

export interface RfqResponse {
  rfqId: string
  rfqCode: string
  supplierId: string
  supplierCode?: string | null
  supplierName?: string | null
  supplierPhone?: string | null
  status: RfqStatus
  messageText: string
  note?: string | null
  sentAt?: string | null
  createdBy: string
  createdByName?: string | null
  version: number
  createdAt: string
  updatedAt: string
  items: RfqItem[]
}

export interface RfqListItem {
  rfqId: string
  rfqCode: string
  supplierId: string
  supplierCode?: string | null
  supplierName?: string | null
  status: RfqStatus
  itemCount: number
  totalQuantity: number
  sentAt?: string | null
  createdBy: string
  createdByName?: string | null
  createdAt: string
  updatedAt: string
}

export interface RfqFilterParams {
  search?: string
  supplierId?: string
  status?: RfqStatus | ''
  page?: number
  size?: number
}

export interface RfqItemInput {
  variantId: string
  quantity: number
  note?: string
}

export interface CreateRfqRequest {
  supplierId: string
  note?: string
  messageText?: string
  markSent?: boolean
  items: RfqItemInput[]
}

export interface UpdateRfqRequest {
  version: number
  note?: string
  messageText?: string
  items: RfqItemInput[]
}

export type { SupplierOptionResponse }
