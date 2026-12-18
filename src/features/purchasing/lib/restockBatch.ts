import type { RestockLine, RestockPreview } from '../types/purchaseOrder.types.ts'
import { resolveLastSupplyPriceForSupplier } from './poAutoFill.ts'

export interface DraftLine extends RestockLine {
  supplierId: string
  unitCost: number | null
  priceLabel: string
  priceError?: boolean
}

export function assignSupplier(line: RestockLine, supplierId: string): DraftLine {
  const source = line.sku.supplierOptions.find(o => o.supplierId === supplierId)?.priceSource
  return {
    ...line,
    priceLabel: source === 'SUPPLIER' ? 'Giá NCC' : 'PO gần nhất',
    supplierId,
    priceError: false,
    unitCost: resolveLastSupplyPriceForSupplier(line.sku.supplierOptions, supplierId),
  }
}

export function draftLines(preview: RestockPreview) {
  return [
    ...preview.unassignedItems.map(line => assignSupplier(line, '')),
    ...preview.groups.flatMap(group => group.items.map(line => assignSupplier(line, group.supplierId))),
  ]
}

export function groupLines(lines: DraftLine[]) {
  const groups = new Map<string, DraftLine[]>()
  for (const line of lines) {
    const rows = groups.get(line.supplierId)
    if (rows) rows.push(line)
    else groups.set(line.supplierId, [line])
  }
  return groups
}

export function formatPrice(value: number | null) {
  return value == null ? '' : value.toLocaleString('vi-VN', { maximumFractionDigits: 2 })
}

export function parsePrice(raw: string) {
  const text = raw.trim()
  if (!text) return null
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(text)) return NaN
  const value = Number(text.replaceAll('.', '').replace(',', '.'))
  return value < 1e13 ? value : NaN
}
