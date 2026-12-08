import type { ReplenishmentCandidate } from '../types/rfq.types.ts'

export interface SelectedRfqLine {
  variantId: string
  sku: string
  productName: string
  unit: string
  quantity: number
  openRfqCount: number
  rfqState: 'NONE' | 'WAITING_QUOTE' | 'QUOTED'
}

/**
 * Mặc định tự chọn các ứng viên chưa có RFQ đang mở (`openRfqCount === 0`),
 * còn SKU đã có RFQ mở mặc định KHÔNG tick để tránh hỏi trùng NCC trong ngày.
 */
export function buildInitialRfqSelection(
  candidates: readonly ReplenishmentCandidate[],
  existingSelection: Record<string, SelectedRfqLine> = {},
): Record<string, SelectedRfqLine> {
  const next: Record<string, SelectedRfqLine> = { ...existingSelection }
  for (const c of candidates) {
    if (c.openRfqCount === 0 && !next[c.variantId]) {
      next[c.variantId] = {
        variantId: c.variantId,
        sku: c.sku,
        productName: c.productName || c.variantName,
        unit: c.unit || 'cái',
        quantity: c.suggestedQty > 0 ? c.suggestedQty : 1,
        openRfqCount: c.openRfqCount,
        rfqState: c.rfqState,
      }
    }
  }
  return next
}

export function toggleRfqCandidateSelection(
  current: Record<string, SelectedRfqLine>,
  candidate: ReplenishmentCandidate,
  qtyOverride?: number,
): Record<string, SelectedRfqLine> {
  const next = { ...current }
  if (next[candidate.variantId]) {
    delete next[candidate.variantId]
  } else {
    next[candidate.variantId] = {
      variantId: candidate.variantId,
      sku: candidate.sku,
      productName: candidate.productName || candidate.variantName,
      unit: candidate.unit || 'cái',
      quantity: qtyOverride && qtyOverride > 0 ? qtyOverride : candidate.suggestedQty > 0 ? candidate.suggestedQty : 1,
      openRfqCount: candidate.openRfqCount,
      rfqState: candidate.rfqState,
    }
  }
  return next
}

export function formatZaloRfqMessage(lines: readonly SelectedRfqLine[], rfqCode?: string): string {
  const header = rfqCode
    ? `Xin chào anh/chị!\nThám Vân Home (Mã YC: ${rfqCode}) đang có nhu cầu nhập các sản phẩm sau:`
    : 'Xin chào anh/chị!\nThám Vân Home đang có nhu cầu nhập các sản phẩm sau:'
  const body = lines
    .map((line) => `- ${line.productName} (SKU: ${line.sku}): ${line.quantity}${line.unit ? ` ${line.unit}` : ''}`)
    .join('\n')
  return `${header}\n${body}\nAnh/chị hỗ trợ báo giá giúp em nhé ạ!`
}
