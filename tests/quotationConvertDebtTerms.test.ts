import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { resolveQuotationDebtContext } from '../src/features/sales/lib/quotationDebt.ts'

test('resolveQuotationDebtContext treats deposit-only quotation (no creditTermDays) as non-debt', () => {
  const ctx = resolveQuotationDebtContext({
    depositPercent: 30,
    depositAmount: 3_000_000,
    creditTermDays: undefined,
    remainingDebtAmount: undefined,
    summary: { grandTotal: 10_000_000, netAmount: 9_000_000 },
  })

  assert.equal(ctx.hasDebtTerms, false)
  assert.equal(ctx.remainingDebtAmount, 0)
  assert.equal(ctx.depositAmount, 3_000_000)
  assert.equal(ctx.totalAmount, 10_000_000)
})

test('resolveQuotationDebtContext treats zero creditTermDays or 100% covered quotation as non-debt', () => {
  const zeroTerm = resolveQuotationDebtContext({
    depositPercent: 20,
    creditTermDays: 0,
    remainingDebtAmount: null,
    summary: { grandTotal: 5_000_000 },
  })
  assert.equal(zeroTerm.hasDebtTerms, false)
  assert.equal(zeroTerm.remainingDebtAmount, 0)

  const fullyCovered = resolveQuotationDebtContext({
    depositPercent: 100,
    creditTermDays: 30,
    remainingDebtAmount: 0,
    summary: { grandTotal: 5_000_000 },
  })
  assert.equal(fullyCovered.hasDebtTerms, false)
  assert.equal(fullyCovered.remainingDebtAmount, 0)
})

test('resolveQuotationDebtContext activates debt check only when creditTermDays > 0 and remainingDebtAmount > 0', () => {
  const withDepositAndDebt = resolveQuotationDebtContext({
    depositPercent: 30,
    creditTermDays: 30,
    remainingDebtAmount: undefined,
    summary: { grandTotal: 10_000_000, netAmount: 9_000_000 },
  })

  assert.equal(withDepositAndDebt.hasDebtTerms, true)
  assert.equal(withDepositAndDebt.depositAmount, 3_000_000)
  assert.equal(withDepositAndDebt.remainingDebtAmount, 7_000_000)

  const explicitDebt = resolveQuotationDebtContext({
    depositPercent: 20,
    depositAmount: 2_000_000,
    creditTermDays: 15,
    remainingDebtAmount: 6_500_000,
    summary: { grandTotal: 10_000_000 },
  })

  assert.equal(explicitDebt.hasDebtTerms, true)
  assert.equal(explicitDebt.remainingDebtAmount, 6_500_000)
})

test('QuotationDetailPage gates credit check and requestCreditIncrease on resolveQuotationDebtContext().hasDebtTerms', () => {
  const source = readFileSync(
    new URL('../src/pages/management/QuotationDetailPage.tsx', import.meta.url),
    'utf8',
  )

  assert.ok(source.includes('resolveQuotationDebtContext'))
  assert.ok(source.includes('if (quotation.customerId && debtContext.hasDebtTerms)'))
  assert.ok(source.includes('debtContext.hasDebtTerms && creditCheckResult && !creditCheckResult.approved'))
  assert.ok(source.includes('convertDebtContext.hasDebtTerms && isCheckingCredit'))
  assert.equal(source.includes('100 - quotation.depositPercent'), false)
})
