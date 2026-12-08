import type { PageParams } from '../../../shared/api/types.ts'

export type SupplierContractStatus = 'DRAFT' | 'ACTIVE' | 'TERMINATED' | 'ARCHIVED'

export type SupplierContractEffectiveStatus =
  | 'DRAFT'
  | 'NOT_YET_EFFECTIVE'
  | 'EFFECTIVE'
  | 'EXPIRED'
  | 'TERMINATED'
  | 'ARCHIVED'

export type ContractCommitmentType = 'NONE' | 'COMMITTED'

export type ContractPaymentType = 'ON_DELIVERY' | 'NET_DAYS' | 'SETTLE_BY_DATE'

export type ContractAmendmentField = 'EFFECTIVE_TO' | 'MAX_TOTAL_AMOUNT' | 'ITEM_CONTRACT_QTY'

export type ContractAttachmentKind = 'CONTRACT' | 'AMENDMENT'

export type ContractAlertType = 'EXPIRING_SOON' | 'COMMITTED_BEHIND' | 'CAP_NEAR_LIMIT'

export interface ContractItemInput {
  variantId: string
  supplierItemCode?: string
  supplierItemName?: string
  uom: string
  conversionFactor: number
  unitPrice: number
  contractQty?: number | null
  note?: string
}

export interface CreateSupplierContractRequest {
  supplierId: string
  contractNo?: string
  signedDate?: string
  effectiveFrom: string
  effectiveTo: string
  commitmentType: ContractCommitmentType
  paymentType: ContractPaymentType
  paymentDays?: number | null
  paymentDueDate?: string | null
  paymentNote?: string
  currency?: string
  priceIncludesVat: boolean
  vatRate?: number | null
  maxTotalAmount?: number | null
  deliveryTerms?: string
  note?: string
  items: ContractItemInput[]
}

export interface UpdateSupplierContractRequest {
  version: number
  contractNo?: string
  signedDate?: string
  effectiveFrom: string
  effectiveTo: string
  commitmentType: ContractCommitmentType
  paymentType: ContractPaymentType
  paymentDays?: number | null
  paymentDueDate?: string | null
  paymentNote?: string
  currency?: string
  priceIncludesVat: boolean
  vatRate?: number | null
  maxTotalAmount?: number | null
  deliveryTerms?: string
  note?: string
  items: ContractItemInput[]
}

export interface CreateContractAmendmentRequest {
  version: number
  fieldName: ContractAmendmentField
  supplierContractItemId?: string
  newEffectiveTo?: string
  newMaxTotalAmount?: number
  newContractQty?: number
  reason: string
}

export interface SupplierContractFilterParams extends PageParams {
  search?: string
  supplierId?: string
  effectiveStatus?: SupplierContractEffectiveStatus
  commitmentType?: ContractCommitmentType
  alertType?: ContractAlertType
  expiringWithinDays?: number
}

export interface ContractItemResponse {
  supplierContractItemId: string
  variantId: string
  internalSku?: string | null
  internalProductName?: string | null
  internalUnit?: string | null
  supplierItemCode?: string | null
  supplierItemName?: string | null
  uom: string
  conversionFactor: number
  unitPrice: number
  convertedPreVatUnitCost: number
  contractQty?: number | null
  note?: string | null
  sortOrder: number
}

export interface ContractAttachmentResponse {
  attachmentId: string
  amendmentId?: string | null
  kind: ContractAttachmentKind
  fileName: string
  mimeType: string
  fileSize: number
  uploadedBy: string
  uploadedByName?: string | null
  uploadedAt: string
}

export interface SupplierContractResponse {
  supplierContractId: string
  contractCode: string
  contractNo?: string | null
  supplierId: string
  supplierCode?: string | null
  supplierName?: string | null
  status: SupplierContractStatus
  effectiveStatus: SupplierContractEffectiveStatus
  signedDate?: string | null
  effectiveFrom: string
  effectiveTo: string
  commitmentType: ContractCommitmentType
  paymentType: ContractPaymentType
  paymentDays?: number | null
  paymentDueDate?: string | null
  paymentNote?: string | null
  currency: string
  priceIncludesVat: boolean
  vatRate?: number | null
  maxTotalAmount?: number | null
  deliveryTerms?: string | null
  note?: string | null
  sourceQuotationId?: string | null
  sourceQuotationCode?: string | null
  previousContractId?: string | null
  createdBy: string
  createdByName?: string | null
  verifiedBy?: string | null
  verifiedByName?: string | null
  verifiedAt?: string | null
  terminatedBy?: string | null
  terminatedByName?: string | null
  terminatedAt?: string | null
  terminateReason?: string | null
  archivedBy?: string | null
  archivedAt?: string | null
  archiveReason?: string | null
  version: number
  createdAt: string
  updatedAt: string
  items: ContractItemResponse[]
  attachments: ContractAttachmentResponse[]
  affectedDraftPoCodes: string[]
  skippedMessages: string[]
}

export interface SupplierContractListItem {
  supplierContractId: string
  contractCode: string
  contractNo?: string | null
  supplierId: string
  supplierCode?: string | null
  supplierName?: string | null
  status: SupplierContractStatus
  effectiveStatus: SupplierContractEffectiveStatus
  commitmentType: ContractCommitmentType
  paymentType: ContractPaymentType
  paymentDays?: number | null
  paymentDueDate?: string | null
  effectiveFrom: string
  effectiveTo: string
  maxTotalAmount?: number | null
  itemCount: number
  attachmentCount: number
  valueProgressPercent?: number | null
  alertTypes?: ContractAlertType[] | null
  createdAt: string
}

export interface SupplierContractAlertResponse {
  supplierContractId: string
  contractCode: string
  contractNo?: string | null
  supplierId: string
  supplierName?: string | null
  commitmentType: ContractCommitmentType
  effectiveFrom: string
  effectiveTo: string
  daysRemaining: number
  valueProgressPercent?: number | null
  maxSkuProgressPercent?: number | null
  alertTypes: ContractAlertType[]
  messages: string[]
}

export interface SupplierContractAmendmentResponse {
  amendmentId: string
  supplierContractId: string
  supplierContractItemId?: string | null
  fieldName: ContractAmendmentField
  oldValue?: string | null
  newValue?: string | null
  reason: string
  createdBy: string
  createdByName?: string | null
  createdAt: string
}

export interface ContractSkuUsageRow {
  supplierContractItemId: string
  variantId: string
  internalSku?: string | null
  internalProductName?: string | null
  internalUnit?: string | null
  convertedPreVatUnitCost: number
  contractQty?: number | null
  consumedQty: number
  remainingQty?: number | null
  progressPercent?: number | null
}

export interface ContractPoRow {
  purchaseOrderId: string
  poCode: string
  status: string
  countedAmount: number
}

export interface SupplierContractUsageResponse {
  supplierContractId: string
  contractCode: string
  commitmentType: ContractCommitmentType
  effectiveStatus: SupplierContractEffectiveStatus
  maxTotalAmount?: number | null
  contractValue?: number | null
  consumedAmount: number
  remainingAmount?: number | null
  valueProgressPercent?: number | null
  skuProgress: ContractSkuUsageRow[]
  purchaseOrders: ContractPoRow[]
}

export interface ApplicableContractItemRow {
  supplierContractItemId: string
  variantId: string
  internalSku?: string | null
  internalProductName?: string | null
  internalUnit?: string | null
  uom: string
  conversionFactor: number
  convertedPreVatUnitCost: number
  contractQty?: number | null
  remainingQty?: number | null
}

export interface ApplicableContractResponse {
  supplierContractId: string
  contractCode: string
  contractNo?: string | null
  supplierId: string
  supplierName?: string | null
  commitmentType: ContractCommitmentType
  paymentType: ContractPaymentType
  paymentDays?: number | null
  paymentDueDate?: string | null
  effectiveFrom: string
  effectiveTo: string
  maxTotalAmount?: number | null
  remainingAmount?: number | null
  items: ApplicableContractItemRow[]
}

export function formatContractPaymentSummary(
  paymentType?: ContractPaymentType | null,
  paymentDays?: number | null,
  paymentDueDate?: string | null,
): string {
  if (!paymentType) return '—'
  switch (paymentType) {
    case 'ON_DELIVERY':
      return 'Trả ngay khi giao hàng'
    case 'NET_DAYS':
      return `Trả sau ${paymentDays ?? 0} ngày từ ngày nhập`
    case 'SETTLE_BY_DATE':
      return `Chốt thanh toán đến ${paymentDueDate || '—'}`
    default:
      return String(paymentType)
  }
}
