import type {
  ApplicableContractItemRow,
  SupplierContractUsageResponse,
} from '../types/supplierContract.types.ts'

export interface ContractPoModalLineDraft {
  variantId: string
  sku: string
  productName: string
  unit: string
  unitCost: number
  contractQty?: number | null
  remainingQty?: number | null
  quantity: string
}

export function buildContractPoDraftLines(
  usage: SupplierContractUsageResponse | undefined,
  prefillQtyByVariant?: Record<string, number>,
): ContractPoModalLineDraft[] {
  if (!usage) return []
  return usage.skuProgress.map((row) => {
    const prefill = prefillQtyByVariant?.[row.variantId]
    const initialQty =
      prefill !== undefined && prefill > 0
        ? String(prefill)
        : row.remainingQty != null && row.remainingQty > 0
        ? ''
        : ''
    return {
      variantId: row.variantId,
      sku: row.internalSku || '—',
      productName: row.internalProductName || row.internalSku || '—',
      unit: row.internalUnit || 'cái',
      unitCost: row.convertedPreVatUnitCost,
      contractQty: row.contractQty ?? null,
      remainingQty: row.remainingQty ?? null,
      quantity: initialQty,
    }
  })
}

export function buildContractPoDraftLinesFromApplicable(
  items: ApplicableContractItemRow[],
  prefillQtyByVariant?: Record<string, number>,
): ContractPoModalLineDraft[] {
  return items.map((row) => {
    const prefill = prefillQtyByVariant?.[row.variantId]
    return {
      variantId: row.variantId,
      sku: row.internalSku || '—',
      productName: row.internalProductName || row.internalSku || '—',
      unit: row.internalUnit || 'cái',
      unitCost: row.convertedPreVatUnitCost,
      contractQty: row.contractQty ?? null,
      remainingQty: row.remainingQty ?? null,
      quantity: prefill !== undefined && prefill > 0 ? String(prefill) : '',
    }
  })
}

export interface ContractDraftPreviewSummary {
  selectedLines: Array<{ variantId: string; quantity: number; lineTotal: number }>
  estimatedTotal: number
  warnings: string[]
}

export function evaluateContractPoDraft(
  lines: ContractPoModalLineDraft[],
  remainingAmount?: number | null,
): ContractDraftPreviewSummary {
  const selectedLines: Array<{ variantId: string; quantity: number; lineTotal: number }> = []
  const warnings: string[] = []
  let estimatedTotal = 0

  for (const line of lines) {
    const qty = parseFloat(line.quantity)
    if (!Number.isFinite(qty) || qty <= 0) continue
    const lineTotal = Math.round(qty * line.unitCost * 100) / 100
    estimatedTotal += lineTotal
    selectedLines.push({ variantId: line.variantId, quantity: qty, lineTotal })

    if (line.remainingQty != null && qty > line.remainingQty) {
      warnings.push(
        `SKU ${line.sku}: đang đặt ${qty} vượt SL còn lại trên hợp đồng (${line.remainingQty})`,
      )
    }
  }

  estimatedTotal = Math.round(estimatedTotal * 100) / 100
  if (remainingAmount != null && estimatedTotal > remainingAmount) {
    warnings.push(
      `Tổng tiền ước tính (${new Intl.NumberFormat('vi-VN').format(estimatedTotal)} đ) vượt hạn mức tiền còn lại (${new Intl.NumberFormat('vi-VN').format(remainingAmount)} đ)`,
    )
  }

  return { selectedLines, estimatedTotal, warnings }
}
