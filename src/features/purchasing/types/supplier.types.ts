export type SupplierStatus = 'ACTIVE' | 'INACTIVE'

export interface SupplierListItemResponse {
  supplierId: string
  supplierCode: string
  supplierName: string
  contactName?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  taxCode?: string | null
  status: SupplierStatus
  suppliedProductCount: number
  activePoCount: number
  draftPoCount: number
  createdAt?: string
  updatedAt?: string
}

export interface SupplierProductResponse {
  productId: string
  productCode?: string | null
  productName?: string | null
  productStatus?: string | null
  supplierSku?: string | null
  lastSupplyPrice?: number | null
  createdAt?: string
}

export interface SupplierDetailResponse {
  supplierId: string
  supplierCode: string
  supplierName: string
  contactName?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  taxCode?: string | null
  status: SupplierStatus
  activePoCount: number
  draftPoCount: number
  totalPoCount: number
  createdAt?: string
  updatedAt?: string
  products: SupplierProductResponse[]
}

export interface SupplierPoBrief {
  purchaseOrderId: string
  poCode: string
  status: string
  orderDate?: string
}

export interface SupplierDeactivationCheckResponse {
  supplierId: string
  supplierCode: string
  supplierName: string
  canDeactivate: boolean
  requiresDraftConfirmation: boolean
  blockedReason?: string | null
  activePos: SupplierPoBrief[]
  draftPos: SupplierPoBrief[]
}

export interface SupplierProductOption {
  productId: string
  productCode: string
  productName: string
  productType?: string | null
  status?: string | null
}

export interface SupplierFilterParams {
  keyword?: string
  status?: SupplierStatus | ''
  page?: number
  size?: number
  sortBy?: string
  direction?: 'asc' | 'desc'
}

export interface CreateSupplierRequest {
  supplierCode: string
  supplierName: string
  contactName?: string
  phone?: string
  email?: string
  address?: string
  taxCode?: string
}

export interface UpdateSupplierRequest {
  supplierName: string
  contactName?: string
  phone?: string
  email?: string
  address?: string
  taxCode?: string
}

export interface UpdateSupplierStatusRequest {
  status: SupplierStatus
  confirmCancelDraftPos: boolean
}

export interface UpsertSupplierProductRequest {
  productId: string
  supplierSku?: string
  lastSupplyPrice?: number | null
}
