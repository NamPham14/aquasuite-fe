import type { ReplenishmentCandidate } from '../types/purchaseOrder.types.ts'

export interface SelectedReplenishmentLine {
  variantId: string
  sku: string
  productName: string
  unit: string
  quantity: number
  coveredByIncoming: boolean
}

export interface BulkPoNavigationTarget {
  search: string
  state: {
    supplierId?: string
    quantityOverrides: Record<string, number>
  }
}

/**
 * Tự động tick chọn các SKU chưa có PO đang về đủ định mức (`!coveredByIncoming`),
 * giữ nguyên các dòng đã chọn hoặc đã chỉnh số lượng trước đó.
 */
export function buildAutoReplenishmentSelection(
  candidates: readonly ReplenishmentCandidate[],
  existingSelection: Record<string, SelectedReplenishmentLine> = {},
): Record<string, SelectedReplenishmentLine> {
  const next: Record<string, SelectedReplenishmentLine> = { ...existingSelection }
  for (const c of candidates) {
    if (!c.coveredByIncoming && !next[c.variantId]) {
      next[c.variantId] = {
        variantId: c.variantId,
        sku: c.sku,
        productName: c.productName || c.variantName,
        unit: c.unit || 'cái',
        quantity: c.suggestedQty > 0 ? c.suggestedQty : 1,
        coveredByIncoming: c.coveredByIncoming,
      }
    }
  }
  return next
}

export function toggleReplenishmentSelection(
  current: Record<string, SelectedReplenishmentLine>,
  candidate: ReplenishmentCandidate,
  qtyOverride?: number,
): Record<string, SelectedReplenishmentLine> {
  const next = { ...current }
  if (next[candidate.variantId]) {
    delete next[candidate.variantId]
  } else {
    next[candidate.variantId] = {
      variantId: candidate.variantId,
      sku: candidate.sku,
      productName: candidate.productName || candidate.variantName,
      unit: candidate.unit || 'cái',
      quantity:
        qtyOverride && qtyOverride > 0
          ? qtyOverride
          : candidate.suggestedQty > 0
            ? candidate.suggestedQty
            : 1,
      coveredByIncoming: candidate.coveredByIncoming,
    }
  }
  return next
}

export function formatZaloInquiryMessage(
  lines: readonly SelectedReplenishmentLine[],
  supplierName?: string,
): string {
  const greeting = supplierName
    ? `Xin chào ${supplierName}!\nCửa hàng đang có nhu cầu hỏi giá & đặt nhập các sản phẩm sau:`
    : 'Xin chào anh/chị!\nCửa hàng đang có nhu cầu hỏi giá & đặt nhập các sản phẩm sau:'
  const body = lines
    .map(
      (line) =>
        `- ${line.productName} (SKU: ${line.sku}): ${line.quantity}${line.unit ? ` ${line.unit}` : ''}`,
    )
    .join('\n')
  return `${greeting}\n${body}\nAnh/chị hỗ trợ báo giá giúp em nhé ạ!`
}

export function buildBulkPoNavigationTarget(
  lines: readonly SelectedReplenishmentLine[],
  supplierId?: string,
): BulkPoNavigationTarget {
  const params = new URLSearchParams()
  const quantityOverrides: Record<string, number> = {}
  for (const line of lines) {
    if (!line.variantId) continue
    params.append('variantIds', line.variantId)
    if (Number.isFinite(line.quantity) && line.quantity > 0) {
      quantityOverrides[line.variantId] = line.quantity
    }
  }
  if (supplierId) {
    params.set('supplierId', supplierId)
  }
  return {
    search: `?${params.toString()}`,
    state: {
      supplierId: supplierId || undefined,
      quantityOverrides,
    },
  }
}
