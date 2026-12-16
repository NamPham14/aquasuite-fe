export interface QuotationDebtSource {
  creditTermDays?: number | null
  remainingDebtAmount?: number | null
  depositPercent?: number | null
  depositAmount?: number | null
  summary?: { grandTotal?: number; netAmount?: number } | null
}

export interface QuotationDebtContext {
  totalAmount: number
  depositAmount: number
  creditTermDays: number
  remainingDebtAmount: number
  hasDebtTerms: boolean
}

/**
 * Xác định báo giá có thực sự phát sinh điều khoản công nợ hay không, khớp với quy tắc convert ở Backend:
 * chỉ tính là có công nợ khi kỳ hạn nợ > 0 và số tiền nợ còn lại > 0.
 */
export function resolveQuotationDebtContext(quotation: QuotationDebtSource): QuotationDebtContext {
  const totalAmount = quotation.summary?.grandTotal ?? quotation.summary?.netAmount ?? 0
  const depositAmount =
    quotation.depositAmount != null
      ? quotation.depositAmount
      : quotation.depositPercent && quotation.depositPercent > 0
        ? Math.round((totalAmount * quotation.depositPercent) / 100)
        : 0
  const creditTermDays = quotation.creditTermDays ?? 0
  const remainingDebt =
    quotation.remainingDebtAmount != null
      ? quotation.remainingDebtAmount
      : creditTermDays > 0
        ? Math.max(0, totalAmount - depositAmount)
        : 0
  const hasDebtTerms = creditTermDays > 0 && remainingDebt > 0

  return {
    totalAmount,
    depositAmount,
    creditTermDays,
    remainingDebtAmount: hasDebtTerms ? remainingDebt : 0,
    hasDebtTerms,
  }
}
