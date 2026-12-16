import { useState } from 'react'
import { Printer } from 'lucide-react'
import { ManagementDialog } from '../../../shared/ui/ManagementDialog.tsx'
import { Button } from '../../../shared/ui/Button.tsx'
import { formatVnd } from '../../../shared/lib/money.ts'
import { STORE_DOCUMENT_PROFILE } from '../../../shared/lib/storeProfile.ts'
import type { PaymentVoucherDetailResponse } from '../types/paymentVoucher.types.ts'

export type OfficialVoucherFormType = '01-TT' | '02-TT' | '05-TT' | 'UNC'
export type AccountingCircular = 'TT99_2025' | 'TT133_2016'

export interface OfficialVoucherPrintData {
  voucherCode: string
  voucherBook?: string | null
  voucherDate?: string | null
  amount: number
  amountInWords?: string | null
  debitAccount?: string | null
  creditAccount?: string | null
  counterpartyName: string
  counterpartyAddress?: string | null
  reason: string
  attachedDocCount?: number | null
  attachedDocRefs?: string | null
  payerCompanyName?: string | null
  payerCompanyAddress?: string | null
  payerBankName?: string | null
  payerBankAccount?: string | null
  payerAccountHolder?: string | null
  recipientBankName?: string | null
  recipientBankAccount?: string | null
  bankReferenceNo?: string | null
  createdByName?: string | null
  approvedByName?: string | null
  paidByName?: string | null
  footerNote?: string | null
}

const VN_ONES = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín']

function readThreeDigits(num: number, isFirstGroup: boolean): string {
  const hundreds = Math.floor(num / 100)
  const rest = num % 100
  const tens = Math.floor(rest / 10)
  const units = rest % 10
  const parts: string[] = []
  if (hundreds > 0) {
    parts.push(`${VN_ONES[hundreds]} trăm`)
  } else if (!isFirstGroup) {
    parts.push('không trăm')
  }
  if (tens === 0) {
    if (units > 0) {
      if (parts.length > 0) parts.push('linh')
      parts.push(VN_ONES[units])
    }
  } else if (tens === 1) {
    parts.push('mười')
    if (units === 5) parts.push('lăm')
    else if (units > 0) parts.push(VN_ONES[units])
  } else {
    parts.push(`${VN_ONES[tens]} mươi`)
    if (units === 1) parts.push('mốt')
    else if (units === 5) parts.push('lăm')
    else if (units > 0) parts.push(VN_ONES[units])
  }
  return parts.join(' ')
}

export function formatVietnameseAmountWords(amount: number): string {
  const rounded = Math.round(Math.max(0, Number.isFinite(amount) ? amount : 0))
  if (rounded === 0) return 'Không đồng'
  const scales = ['', ' nghìn', ' triệu', ' tỷ', ' nghìn tỷ']
  const groups: number[] = []
  let current = rounded
  while (current > 0) {
    groups.push(current % 1000)
    current = Math.floor(current / 1000)
  }
  const out: string[] = []
  for (let i = groups.length - 1; i >= 0; i--) {
    if (groups[i] === 0) continue
    out.push(`${readThreeDigits(groups[i], i === groups.length - 1)}${scales[i] ?? ''}`)
  }
  const text = out.join(' ').replace(/\s+/g, ' ').trim()
  return `${text.charAt(0).toUpperCase()}${text.slice(1)} đồng`
}

function formatVietnameseDateLine(iso?: string | null): string {
  if (!iso) return 'Ngày ..... tháng ..... năm .....'
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return 'Ngày ..... tháng ..... năm .....'
  const day = String(parsed.getDate()).padStart(2, '0')
  const month = String(parsed.getMonth() + 1).padStart(2, '0')
  const year = parsed.getFullYear()
  return `Ngày ${day} tháng ${month} năm ${year}`
}

export function mapVoucherDetailToPrintData(voucher: PaymentVoucherDetailResponse): OfficialVoucherPrintData {
  return {
    voucherCode: voucher.voucherCode,
    voucherBook: voucher.voucherBook,
    voucherDate: voucher.voucherDate ?? voucher.createdAt,
    amount: voucher.amount,
    amountInWords: voucher.amountInWords ?? voucher.officialForm?.amountInWords,
    debitAccount: voucher.debitAccount,
    creditAccount: voucher.creditAccount,
    counterpartyName: voucher.recipientName,
    counterpartyAddress: voucher.recipientAddress,
    reason: voucher.reason,
    attachedDocCount: voucher.attachedDocCount,
    attachedDocRefs: voucher.attachedDocRefs
      ? voucher.attachedDocRefs
          .split(/\s*;\s*/)
          .map((part) => {
            const trimmed = part.trim()
            if (!trimmed.startsWith('file:')) return trimmed
            const rest = trimmed.slice(5)
            const sep = rest.indexOf('|')
            return sep > 0 ? rest.slice(sep + 1).trim() : rest.trim()
          })
          .filter(Boolean)
          .join(', ')
      : voucher.attachedDocRefs,
    payerCompanyName: voucher.officialForm?.payerCompanyName ?? STORE_DOCUMENT_PROFILE.name,
    payerCompanyAddress: STORE_DOCUMENT_PROFILE.address,
    payerBankName: voucher.officialForm?.payerBankName ?? voucher.cashAccountBankName,
    payerBankAccount: voucher.officialForm?.payerBankAccount ?? voucher.cashAccountBankNo,
    payerAccountHolder: voucher.officialForm?.payerAccountHolder ?? voucher.cashAccountHolder,
    recipientBankName: voucher.recipientBankName,
    recipientBankAccount: voucher.recipientBankAccount,
    bankReferenceNo: voucher.bankReferenceNo,
    createdByName: voucher.createdByName,
    approvedByName: voucher.approvedByName,
    paidByName: voucher.paidByName,
  }
}

const CIRCULAR_META: Record<
  AccountingCircular,
  { label: string; line1: string; line2: string }
> = {
  TT99_2025: {
    label: 'Thông tư 99/2025/TT-BTC (Mặc định)',
    line1: 'Thông tư số 99/2025/TT-BTC',
    line2: 'ngày 27/10/2025 của Bộ Tài chính',
  },
  TT133_2016: {
    label: 'Thông tư 133/2016/TT-BTC',
    line1: 'Thông tư số 133/2016/TT-BTC',
    line2: 'ngày 26/08/2016 của Bộ Tài chính',
  },
}

const FORM_HEADER: Record<
  OfficialVoucherFormType,
  { badgeCode: string; title: string; subtitle?: string }
> = {
  '01-TT': { badgeCode: 'Mẫu số 01 - TT', title: 'PHIẾU THU' },
  '02-TT': { badgeCode: 'Mẫu số 02 - TT', title: 'PHIẾU CHI' },
  '05-TT': { badgeCode: 'Mẫu số 05 - TT', title: 'GIẤY ĐỀ NGHỊ THANH TOÁN' },
  UNC: {
    badgeCode: 'ỦY NHIỆM CHI (LỆNH CHI)',
    title: 'ỦY NHIỆM CHI',
    subtitle: 'CHUYỂN KHOẢN / THANH TOÁN QUA NGÂN HÀNG',
  },
}

export function OfficialVoucherPrintModal({
  formType,
  data,
  defaultCircular = 'TT99_2025',
  onClose,
}: {
  formType: OfficialVoucherFormType
  data: OfficialVoucherPrintData
  defaultCircular?: AccountingCircular
  onClose: () => void
}) {
  const [circular, setCircular] = useState<AccountingCircular>(defaultCircular)

  const formInfo = FORM_HEADER[formType]
  const circularInfo = CIRCULAR_META[circular]
  const dateLine = formatVietnameseDateLine(data.voucherDate)
  const amountWords = data.amountInWords?.trim() || formatVietnameseAmountWords(data.amount)
  const companyName = data.payerCompanyName?.trim() || STORE_DOCUMENT_PROFILE.name
  const companyAddress = data.payerCompanyAddress?.trim() || STORE_DOCUMENT_PROFILE.address
  const attachedCount = data.attachedDocCount ?? 0

  const signatureColumns =
    formType === '01-TT'
      ? [
          { role: 'Giám đốc', note: '(Ký, họ tên, đóng dấu)', name: data.approvedByName ?? '' },
          { role: 'Kế toán trưởng', note: '(Ký, họ tên)', name: '' },
          { role: 'Người nộp tiền', note: '(Ký, họ tên)', name: data.counterpartyName },
          { role: 'Người lập phiếu', note: '(Ký, họ tên)', name: data.createdByName ?? 'Kế toán' },
          { role: 'Thủ quỹ', note: '(Ký, họ tên)', name: data.paidByName ?? '' },
        ]
      : formType === '02-TT'
        ? [
            { role: 'Giám đốc', note: '(Ký, họ tên, đóng dấu)', name: data.approvedByName ?? '' },
            { role: 'Kế toán trưởng', note: '(Ký, họ tên)', name: '' },
            { role: 'Người lập phiếu', note: '(Ký, họ tên)', name: data.createdByName ?? 'Kế toán' },
            { role: 'Người nhận tiền', note: '(Ký, họ tên)', name: data.counterpartyName },
            { role: 'Thủ quỹ', note: '(Ký, họ tên)', name: data.paidByName ?? '' },
          ]
        : formType === '05-TT'
          ? [
              { role: 'Người đề nghị', note: '(Ký, họ tên)', name: data.createdByName ?? '' },
              { role: 'Kế toán trưởng', note: '(Ký, họ tên)', name: '' },
              { role: 'Người phê duyệt', note: '(Ký, họ tên, đóng dấu)', name: data.approvedByName ?? '' },
            ]
          : [
              { role: 'Kế toán trưởng', note: '(Ký, họ tên)', name: data.createdByName ?? '' },
              { role: 'Chủ tài khoản', note: '(Ký, họ tên, đóng dấu)', name: data.approvedByName ?? '' },
            ]

  return (
    <ManagementDialog
      title={`In chứng từ · ${formInfo.badgeCode} (${data.voucherCode})`}
      onClose={onClose}
      size="wide"
      className="print:max-h-none print:w-full print:max-w-none print:overflow-visible print:border-0 print:shadow-none"
    >
      <style>{`
        @media print {
          body > *:not(dialog) { display: none !important; }
          dialog[open] {
            position: static !important;
            inset: auto !important;
            margin: 0 !important;
            width: 100% !important;
            max-width: none !important;
            max-height: none !important;
            overflow: visible !important;
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
          }
          dialog::backdrop { display: none !important; }
        }
      `}</style>

      <div className="space-y-4 p-5 sm:p-6 print:p-0">
        {/* Thanh điều khiển không in */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-aqs-border bg-aqs-surface-subtle px-4 py-3 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-aqs-ink-muted">Chuẩn thông tư:</span>
            <div className="inline-flex rounded-control border border-aqs-border-strong bg-aqs-surface p-0.5">
              {(['TT99_2025', 'TT133_2016'] as const).map((item) => {
                const active = circular === item
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCircular(item)}
                    className={`cursor-pointer rounded-[4px] px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-aqs-accent text-white'
                        : 'text-aqs-ink-muted hover:text-aqs-ink'
                    }`}
                  >
                    {CIRCULAR_META[item].label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Đóng
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              icon={<Printer />}
              onClick={() => window.print()}
            >
              In chứng từ ({formType})
            </Button>
          </div>
        </div>

        {/* Khổ giấy chứng từ chuẩn Việt Nam */}
        <article
          className="rounded border border-slate-400 bg-white p-6 text-[14.5px] leading-relaxed text-slate-950 print:border-0 print:p-2"
          style={{ fontFamily: '"Times New Roman", Times, serif' }}
        >
          {/* Đầu trang: Đơn vị & Mẫu số */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-[240px] flex-1 space-y-1.5">
              <div className="flex items-baseline gap-1.5">
                <span className="font-bold">Đơn vị:</span>
                <span className="flex-1 border-b border-dotted border-slate-600 px-1 font-bold uppercase">
                  {companyName}
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-bold">Địa chỉ:</span>
                <span className="flex-1 border-b border-dotted border-slate-600 px-1">
                  {companyAddress}
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-bold">Điện thoại:</span>
                <span className="flex-1 border-b border-dotted border-slate-600 px-1">
                  {STORE_DOCUMENT_PROFILE.phones}
                </span>
              </div>
            </div>

            <div className="min-w-[240px] text-center">
              <div className="text-[15px] font-bold">{formInfo.badgeCode}</div>
              <div className="text-[12.5px] italic">
                (Ban hành theo {circularInfo.line1}
                <br />
                {circularInfo.line2})
              </div>
            </div>
          </div>

          {/* Tiêu đề chứng từ + Số chứng từ & Định khoản */}
          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_2fr_1.3fr]">
            <div className="hidden sm:block" />
            <div className="text-center">
              <h3 className="text-xl font-bold tracking-wide uppercase">{formInfo.title}</h3>
              {formInfo.subtitle && (
                <div className="text-xs font-semibold tracking-wide uppercase">{formInfo.subtitle}</div>
              )}
              <div className="mt-0.5 italic">{dateLine}</div>
            </div>
            <div className="space-y-1 text-[13.5px]">
              {formType !== 'UNC' && (
                <div className="flex items-baseline gap-1.5">
                  <span>Quyển số:</span>
                  <span className="min-w-20 flex-1 border-b border-dotted border-slate-600 px-1">
                    {data.voucherBook || '—'}
                  </span>
                </div>
              )}
              <div className="flex items-baseline gap-1.5">
                <span>Số chứng từ:</span>
                <span className="min-w-20 flex-1 border-b border-dotted border-slate-600 px-1 font-bold">
                  {data.voucherCode}
                </span>
              </div>
              <div className="flex items-baseline gap-1.5">
                <span>Nợ TK:</span>
                <span className="min-w-12 flex-1 border-b border-dotted border-slate-600 px-1 font-semibold">
                  {data.debitAccount || '......'}
                </span>
                <span>Có TK:</span>
                <span className="min-w-12 flex-1 border-b border-dotted border-slate-600 px-1 font-semibold">
                  {data.creditAccount || '......'}
                </span>
              </div>
            </div>
          </div>

          {/* Thân chứng từ */}
          {formType === 'UNC' ? (
            <div className="mt-5 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5 rounded border border-slate-500 p-3">
                  <div className="border-b border-slate-300 pb-1 text-xs font-bold uppercase">
                    Đơn vị trả tiền (Payer)
                  </div>
                  <div className="text-[13.5px]">
                    <span className="font-bold">Tên đơn vị:</span> {companyName}
                  </div>
                  <div className="text-[13.5px]">
                    <span className="font-bold">Chủ tài khoản:</span>{' '}
                    {data.payerAccountHolder || companyName}
                  </div>
                  <div className="text-[13.5px]">
                    <span className="font-bold">Số tài khoản:</span>{' '}
                    <span className="font-bold">{data.payerBankAccount || '........................'}</span>
                  </div>
                  <div className="text-[13.5px]">
                    <span className="font-bold">Tại Ngân hàng:</span>{' '}
                    {data.payerBankName || '........................................'}
                  </div>
                </div>

                <div className="space-y-1.5 rounded border border-slate-500 p-3">
                  <div className="border-b border-slate-300 pb-1 text-xs font-bold uppercase">
                    Đơn vị thụ hưởng (Beneficiary)
                  </div>
                  <div className="text-[13.5px]">
                    <span className="font-bold">Tên người/đơn vị nhận:</span> {data.counterpartyName}
                  </div>
                  <div className="text-[13.5px]">
                    <span className="font-bold">Địa chỉ:</span> {data.counterpartyAddress || '—'}
                  </div>
                  <div className="text-[13.5px]">
                    <span className="font-bold">Số tài khoản:</span>{' '}
                    <span className="font-bold">
                      {data.recipientBankAccount || '........................'}
                    </span>
                  </div>
                  <div className="text-[13.5px]">
                    <span className="font-bold">Tại Ngân hàng:</span>{' '}
                    {data.recipientBankName || '........................................'}
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-bold">Số tiền bằng số:</span>
                  <span className="border-b border-dotted border-slate-600 px-2 text-base font-bold">
                    {formatVnd(data.amount)}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-bold">Số tiền bằng chữ:</span>
                  <span className="flex-1 border-b border-dotted border-slate-600 px-1.5 italic">
                    {amountWords}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-bold">Nội dung thanh toán:</span>
                  <span className="flex-1 border-b border-dotted border-slate-600 px-1.5">
                    {data.reason}
                  </span>
                </div>
                {data.bankReferenceNo && (
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-bold">Mã tham chiếu giao dịch ngân hàng:</span>
                    <span className="flex-1 border-b border-dotted border-slate-600 px-1.5 font-semibold">
                      {data.bankReferenceNo}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-2">
              <div className="flex items-baseline gap-1.5">
                <span>
                  {formType === '01-TT'
                    ? 'Họ và tên người nộp tiền:'
                    : formType === '05-TT'
                      ? 'Họ và tên người đề nghị / thụ hưởng:'
                      : 'Họ và tên người nhận tiền:'}
                </span>
                <span className="flex-1 border-b border-dotted border-slate-600 px-1.5 font-semibold">
                  {formType === '05-TT' && data.createdByName
                    ? `${data.createdByName} (Chi trả cho: ${data.counterpartyName})`
                    : data.counterpartyName}
                </span>
              </div>

              <div className="flex items-baseline gap-1.5">
                <span>Địa chỉ:</span>
                <span className="flex-1 border-b border-dotted border-slate-600 px-1.5">
                  {data.counterpartyAddress || '—'}
                </span>
              </div>

              <div className="flex items-baseline gap-1.5">
                <span>
                  {formType === '01-TT'
                    ? 'Lý do nộp:'
                    : formType === '05-TT'
                      ? 'Nội dung đề nghị thanh toán:'
                      : 'Lý do chi:'}
                </span>
                <span className="flex-1 border-b border-dotted border-slate-600 px-1.5">
                  {data.reason}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-2">
                <span>Số tiền:</span>
                <span className="border-b border-dotted border-slate-600 px-2 font-bold">
                  {formatVnd(data.amount)}
                </span>
                <span>(Viết bằng chữ):</span>
                <span className="flex-1 border-b border-dotted border-slate-600 px-1.5 italic">
                  {amountWords}
                </span>
              </div>

              <div className="flex flex-wrap items-baseline gap-1.5">
                <span>Kèm theo:</span>
                <span className="min-w-10 border-b border-dotted border-slate-600 px-2 text-center font-semibold">
                  {attachedCount}
                </span>
                <span>chứng từ gốc</span>
                {data.attachedDocRefs && (
                  <span className="flex-1 border-b border-dotted border-slate-600 px-1.5 text-[13px]">
                    ({data.attachedDocRefs})
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Ngày ký & Khối chữ ký */}
          <div className="mt-5 text-right italic">{dateLine}</div>
          <div
            className={`mt-2 grid gap-3 text-center text-[13px] ${
              signatureColumns.length === 5
                ? 'grid-cols-2 sm:grid-cols-5'
                : signatureColumns.length === 3
                  ? 'grid-cols-1 sm:grid-cols-3'
                  : 'grid-cols-1 sm:grid-cols-2'
            }`}
          >
            {signatureColumns.map((sig) => (
              <div key={sig.role}>
                <div className="font-bold">{sig.role}</div>
                <div className="text-[11.5px] italic">{sig.note}</div>
                <div className="mt-10 min-h-5 font-semibold">{sig.name}</div>
              </div>
            ))}
          </div>

          {(formType === '01-TT' || formType === '02-TT') && (
            <div className="mt-5 flex items-baseline gap-1.5 border-t border-dotted border-slate-300 pt-3">
              <span>Đã nhận đủ số tiền (viết bằng chữ):</span>
              <span className="flex-1 border-b border-dotted border-slate-600 px-1.5 italic">
                {amountWords}
              </span>
            </div>
          )}
        </article>

        {data.footerNote && (
          <p className="text-xs text-aqs-ink-faint print:hidden">{data.footerNote}</p>
        )}
      </div>
    </ManagementDialog>
  )
}
