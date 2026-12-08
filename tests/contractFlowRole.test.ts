import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  canOrderFromContract,
  findContractForVariant,
  findContractsMatchingVariants,
  formatContractAlertLabel,
} from '../src/features/purchasing/lib/contractFlowRole.ts'
import type { ApplicableContractResponse } from '../src/features/purchasing/types/supplierContract.types.ts'

describe('contractFlowRole (PR 8 FE)', () => {
  const sampleContracts: ApplicableContractResponse[] = [
    {
      supplierContractId: 'c-1',
      contractCode: 'HD-202612-0001',
      contractNo: '01/HD',
      supplierId: 'sup-1',
      supplierName: 'Inax',
      commitmentType: 'COMMITTED',
      paymentType: 'NET_DAYS',
      paymentDays: 30,
      paymentDueDate: null,
      effectiveFrom: '2026-12-01',
      effectiveTo: '2027-11-30',
      maxTotalAmount: 10_000_000,
      remainingAmount: 6_000_000,
      items: [
        {
          supplierContractItemId: 'ci-1',
          variantId: 'var-1',
          internalSku: 'SKU-1',
          internalProductName: 'Sen 1',
          internalUnit: 'cái',
          uom: 'cái',
          conversionFactor: 1,
          convertedPreVatUnitCost: 500_000,
          contractQty: 10,
          remainingQty: 7,
        },
      ],
    },
  ]

  it('allows ordering from contract only for SHOP_OWNER and ACCOUNTANT, never SALES_STAFF', () => {
    assert.equal(canOrderFromContract(['SHOP_OWNER']), true)
    assert.equal(canOrderFromContract(['ROLE_ACCOUNTANT']), true)
    assert.equal(canOrderFromContract(['SALES_STAFF']), false)
    assert.equal(canOrderFromContract(['ROLE_SALES_STAFF']), false)
    assert.equal(canOrderFromContract([]), false)
  })

  it('finds matching effective contracts for candidate or PO variants', () => {
    assert.equal(findContractForVariant(sampleContracts, 'var-1')?.contractCode, 'HD-202612-0001')
    assert.equal(findContractForVariant(sampleContracts, 'var-missing'), undefined)
    assert.equal(findContractsMatchingVariants(sampleContracts, ['var-missing', 'var-1']).length, 1)
    assert.equal(findContractsMatchingVariants(sampleContracts, ['var-missing']).length, 0)
  })

  it('formats Vietnamese labels for all contract alert types', () => {
    assert.equal(formatContractAlertLabel('EXPIRING_SOON'), 'Sắp hết hạn')
    assert.equal(formatContractAlertLabel('COMMITTED_BEHIND'), 'Chậm tiến độ cam kết')
    assert.equal(formatContractAlertLabel('CAP_NEAR_LIMIT'), 'Gần chạm hạn mức')
  })
})
