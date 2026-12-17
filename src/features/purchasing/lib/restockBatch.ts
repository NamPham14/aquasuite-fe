import type { RestockLine, RestockPreview } from '../types/purchaseOrder.types.ts'
import { resolveLastSupplyPriceForSupplier } from './poAutoFill.ts'

export interface DraftLine extends RestockLine {
  supplierId: string
  unitCost: number | null
}

export function assignSupplier(line: RestockLine, supplierId: string): DraftLine {
  return {
    ...line,
    supplierId,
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
