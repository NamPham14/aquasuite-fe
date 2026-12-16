import type {
  LowStockSuggestionResponse,
  PurchaseOrderRestockPrefillResponse,
  RestockPrefillItemSupplierOption,
} from '../types/purchaseOrder.types.ts'

export interface AutoFillRowDraft {
  variantId: string
  sku: string
  productName: string
  unit: string
  quantity: number
  unitCost: number | null
  lastSupplyPrice?: number
}

export interface RestockPrefillRowDraft extends AutoFillRowDraft {
  active: boolean
  availableQty: number
  minimumQty: number
  maximumQty?: number | null
  incomingQty: number
  alreadyCoveredByIncoming: boolean
  supplierOptions: RestockPrefillItemSupplierOption[]
  fromInventoryPrefill: true
}

export interface AutoFillMergeResult {
  newRows: AutoFillRowDraft[]
  alreadyInListCount: number
}

/**
 * Đọc danh sách variantId truyền qua URL khi điều hướng từ Tồn kho sang Tạo PO.
 * Hỗ trợ ?variantIds=a&variantIds=b, ?variantIds=a,b và ?variantId=a; tự khử trùng lặp và giữ thứ tự.
 */
export function parsePrefillVariantIds(searchParams: URLSearchParams): string[] {
  const rawValues = [
    ...searchParams.getAll('variantIds'),
    ...searchParams.getAll('variantId'),
  ]
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of rawValues) {
    for (const part of raw.split(',')) {
      const trimmed = part.trim()
      if (!trimmed || seen.has(trimmed)) continue
      seen.add(trimmed)
      result.push(trimmed)
    }
  }
  return result
}

/**
 * Chuyển phản hồi GET /restock-prefill thành các dòng sản phẩm điền sẵn trên form Tạo PO.
 */
export function buildRestockPrefillRows(
  prefill: PurchaseOrderRestockPrefillResponse | undefined | null
): RestockPrefillRowDraft[] {
  if (!prefill?.items || prefill.items.length === 0) {
    return []
  }

  return prefill.items.map((item) => {
    const qty = Number(item.suggestedQty)
    const safeQty = Number.isFinite(qty) && qty > 0 ? qty : 1
    return {
      variantId: item.variantId,
      sku: item.sku,
      productName: item.productName,
      unit: item.unit || 'cái',
      quantity: safeQty,
      unitCost: item.lastSupplyPrice ?? null,
      lastSupplyPrice: item.lastSupplyPrice ?? undefined,
      active: item.active,
      availableQty: Number(item.availableQty ?? 0),
      minimumQty: Number(item.minimumQty ?? 0),
      maximumQty: item.maximumQty ?? null,
      incomingQty: Number(item.incomingQty ?? 0),
      alreadyCoveredByIncoming: Boolean(item.alreadyCoveredByIncoming),
      supplierOptions: item.supplierOptions ?? [],
      fromInventoryPrefill: true,
    }
  })
}

/**
 * Tra giá nhập gần nhất của một dòng hàng khi người dùng đổi Nhà cung cấp trên form Tạo PO.
 */
export function resolveLastSupplyPriceForSupplier(
  supplierOptions: RestockPrefillItemSupplierOption[] | undefined,
  supplierId: string
): number | null {
  if (!supplierOptions?.length || !supplierId) {
    return null
  }
  const matched = supplierOptions.find((opt) => opt.supplierId === supplierId)
  return matched?.lastSupplyPrice ?? null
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
