export type SupplierQuotationStatus = 'DRAFT' | 'ACTIVE' | 'ACCEPTED' | 'ARCHIVED'

export interface SupplierQuotationItem {
  supplierQuotationItemId: string
  rfqItemId?: string | null
  variantId?: string | null
  internalSku?: string | null
  internalProductName?: string | null
  internalUnit?: string | null
  supplierItemCode?: string | null
  supplierItemName: string
  uom: string
  conversionFactor: number
  minQty: number
  unitPrice: number
  convertedPreVatUnitCost: number
  leadTimeDays?: number | null
  note?: string | null
  sortOrder: number
}

export interface SupplierQuotationAttachment {
  attachmentId: string
  fileName: string
  mimeType: string
  fileSize: number
  uploadedBy: string
  uploadedByName?: string | null
  uploadedAt: string
}

export interface ExcelSheetPreview {
  name: string
  rows: string[][]
  totalRows: number
  totalColumns: number
  truncated: boolean
}

export interface SupplierQuotationExcelPreview {
  attachmentId: string
  fileName: string
  sheets: ExcelSheetPreview[]
}

export interface SupplierQuotationResponse {
  supplierQuotationId: string
  quotationCode: string
  supplierId: string
  supplierCode?: string | null
  supplierName?: string | null
  rfqId?: string | null
  rfqCode?: string | null
  supplierQuoteNo?: string | null
  status: SupplierQuotationStatus
  expired: boolean
  lockedByPo: boolean
  quotationDate: string
  validUntil?: string | null
  currency: string
  priceIncludesVat: boolean
  vatRate?: number | null
  paymentTerms?: string | null
  leadTimeDays?: number | null
  deliveryTerms?: string | null
  note?: string | null
  createdBy: string
  createdByName?: string | null
  verifiedBy?: string | null
  verifiedByName?: string | null
  verifiedAt?: string | null
  acceptedBy?: string | null
  acceptedByName?: string | null
  acceptedAt?: string | null
  archivedBy?: string | null
  archivedAt?: string | null
  archiveReason?: string | null
  clonedFromId?: string | null
  linkedContractId?: string | null
  linkedContractCode?: string | null
  version: number
  createdAt: string
  updatedAt: string
  items: SupplierQuotationItem[]
  attachments: SupplierQuotationAttachment[]
}

export interface SupplierQuotationListItem {
  supplierQuotationId: string
  quotationCode: string
  supplierId: string
  supplierCode?: string | null
  supplierName?: string | null
  rfqId?: string | null
  rfqCode?: string | null
  supplierQuoteNo?: string | null
  status: SupplierQuotationStatus
  expired: boolean
  lockedByPo: boolean
  quotationDate: string
  validUntil?: string | null
  itemCount: number
  attachmentCount: number
  priceIncludesVat: boolean
  createdAt: string
  updatedAt: string
}

export interface SupplierVariantMapping {
  mappingId: string
  supplierId: string
  variantId: string
  internalSku?: string | null
  internalProductName?: string | null
  internalUnit?: string | null
  supplierItemCode: string
  supplierItemName?: string | null
  supplierUom?: string | null
  conversionFactor: number
  updatedAt: string
}

export interface SupplierQuotationFilterParams {
  search?: string
  supplierId?: string
  rfqId?: string
  status?: SupplierQuotationStatus | ''
  expiredOnly?: boolean
  page?: number
  size?: number
}

export interface SupplierQuotationItemInput {
  rfqItemId?: string | null
  variantId?: string | null
  supplierItemCode?: string
  supplierItemName: string
  uom: string
  conversionFactor: number
  minQty: number
  unitPrice: number
  leadTimeDays?: number | null
  note?: string
}

export interface CreateSupplierQuotationRequest {
  supplierId: string
  rfqId?: string | null
  supplierQuoteNo?: string
  quotationDate: string
  validUntil?: string
  currency?: string
  priceIncludesVat: boolean
  vatRate?: number | null
  paymentTerms?: string
  leadTimeDays?: number | null
  deliveryTerms?: string
  note?: string
  items: SupplierQuotationItemInput[]
}

export interface UpdateSupplierQuotationRequest {
  version: number
  rfqId?: string | null
  supplierQuoteNo?: string
  quotationDate: string
  validUntil?: string
  currency?: string
  priceIncludesVat: boolean
  vatRate?: number | null
  paymentTerms?: string
  leadTimeDays?: number | null
  deliveryTerms?: string
  note?: string
  items: SupplierQuotationItemInput[]
}
