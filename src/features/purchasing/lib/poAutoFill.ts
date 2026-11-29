import type { LowStockSuggestionResponse } from '../types/purchaseOrder.types.ts'

export interface AutoFillRowDraft {
  variantId: string
  sku: string
  productName: string
  unit: string
  quantity: number
  unitCost: number | null
  lastSupplyPrice?: number
}

export interface AutoFillMergeResult {
  newRows: AutoFillRowDraft[]
  alreadyInListCount: number
}

/**
 * Chuẩn hóa danh sách gợi ý từ API Auto-Fill thành các dòng hàng mới cần chèn vào PO,
 * lọc trùng với các SKU đã có và giữ fallback số lượng = 1 nếu backend trả null.
 */
export function buildAutoFillRows(
  suggestions: LowStockSuggestionResponse[] | undefined | null,
  existingVariantIds: Iterable<string>
): AutoFillMergeResult {
  if (!suggestions || suggestions.length === 0) {
    return { newRows: [], alreadyInListCount: 0 }
  }

  const seenIds = new Set(existingVariantIds)
  const newRows: AutoFillRowDraft[] = []
  let alreadyInListCount = 0

  for (const sug of suggestions) {
    const qty =
      sug.suggestedQty === null || sug.suggestedQty === undefined
        ? 1
        : Number(sug.suggestedQty)

    if (!Number.isFinite(qty) || qty <= 0) {
      continue
    }
    if (seenIds.has(sug.variantId)) {
      alreadyInListCount++
      continue
    }

    seenIds.add(sug.variantId)
    newRows.push({
      variantId: sug.variantId,
      sku: sug.sku,
      productName: sug.productName,
      unit: sug.unit,
      quantity: qty,
      unitCost: sug.lastSupplyPrice ?? null,
      lastSupplyPrice: sug.lastSupplyPrice,
    })
  }

  return { newRows, alreadyInListCount }
}
