import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  buildContractPoDraftLines,
  evaluateContractPoDraft,
} from '../src/features/purchasing/lib/contractPoHelpers.ts'
import type { SupplierContractUsageResponse } from '../src/features/purchasing/types/supplierContract.types.ts'

describe('contractPoHelpers (PR 7 FE)', () => {
  const sampleUsage: SupplierContractUsageResponse = {
    supplierContractId: 'c-1',
    contractCode: 'HD-202612-0001',
    commitmentType: 'COMMITTED',
    effectiveStatus: 'EFFECTIVE',
    maxTotalAmount: 10_000_000,
    contractValue: 10_000_000,
    consumedAmount: 4_000_000,
    remainingAmount: 6_000_000,
    valueProgressPercent: 40,
    skuProgress: [
      {
        supplierContractItemId: 'ci-1',
        variantId: 'v-1',
        internalSku: 'SKU-1',
        internalProductName: 'Vòi sen 1',
        internalUnit: 'cái',
        convertedPreVatUnitCost: 1_000_000,
        contractQty: 10,
        consumedQty: 4,
        remainingQty: 6,
        progressPercent: 40,
      },
      {
        supplierContractItemId: 'ci-2',
        variantId: 'v-2',
        internalSku: 'SKU-2',
        internalProductName: 'Chậu rửa 2',
        internalUnit: 'cái',
        convertedPreVatUnitCost: 2_000_000,
        contractQty: null,
        consumedQty: 0,
        remainingQty: null,
        progressPercent: null,
      },
    ],
    purchaseOrders: [],
  }

  it('builds modal lines with optional prefill quantities', () => {
    const lines = buildContractPoDraftLines(sampleUsage, { 'v-1': 3 })
    assert.equal(lines.length, 2)
    assert.equal(lines[0].quantity, '3')
    assert.equal(lines[1].quantity, '')
    assert.equal(lines[0].unitCost, 1_000_000)
  })

  it('computes estimated total and flags remaining qty and amount cap warnings', () => {
    const lines = buildContractPoDraftLines(sampleUsage, { 'v-1': 7, 'v-2': 1 })
    const summary = evaluateContractPoDraft(lines, sampleUsage.remainingAmount)
    assert.equal(summary.selectedLines.length, 2)
    assert.equal(summary.estimatedTotal, 9_000_000)
    assert.equal(summary.warnings.length, 2)
    assert.match(summary.warnings[0], /SKU-1/)
    assert.match(summary.warnings[1], /9\.000\.000/)
  })
})
