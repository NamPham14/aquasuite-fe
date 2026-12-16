import { useState } from 'react'
import { Printer } from 'lucide-react'
import { ManagementDialog } from '../../../shared/ui/ManagementDialog'
import { Button } from '../../../shared/ui/Button'
import { STORE_DOCUMENT_PROFILE } from '../../../shared/lib/storeProfile'
import { formatVietnameseAmountWords } from '../../finance/components/OfficialVoucherPrintModal'

export type StoreInvoiceDocumentKind = 'SALES_INVOICE' | 'PROVISIONAL_INVOICE'

export interface StoreInvoicePrintLine {
  name: string
  unit?: string | null
  quantity: number
  unitPrice: number
  discountAmount?: number | null
  lineTotal: number
}

export interface StoreInvoicePrintData {
  invoiceCode: string
  invoiceDate?: string | null
  status?: string | null
  customerName?: string | null
  customerPhone?: string | null
  customerAddress?: string | null
  subtotal: number
  discountAmount?: number | null
  taxAmount?: number | null
  totalAmount: number
  previousDebt?: number | null
  remainingDebt?: number | null
  note?: string | null
  items: StoreInvoicePrintLine[]
}

function formatPlainNumber(value: number): string {
  const safe = Number.isFinite(value) ? value : 0
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2,
  }).format(safe)
}

function formatInvoiceDateTime(iso?: string | null): string {
  const parsed = iso ? new Date(iso) : new Date()
  if (Number.isNaN(parsed.getTime())) return '—'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `Ngày ${pad(parsed.getDate())}/${pad(parsed.getMonth() + 1)}/${parsed.getFullYear()} ${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`
}

function formatAmountInWordsChan(amount: number): string {
  const base = formatVietnameseAmountWords(amount)
  if (base.endsWith('đồng')) {
    return `${base} chẵn.`
  }
  return `${base}.`
}

export function SalesInvoicePrintModal({
  data,
  onClose,
}: {
  data: StoreInvoicePrintData
  onClose: () => void
}) {
  const defaultKind: StoreInvoiceDocumentKind =
    data.status?.toUpperCase() === 'DRAFT' ? 'PROVISIONAL_INVOICE' : 'SALES_INVOICE'
  const [docKind, setDocKind] = useState<StoreInvoiceDocumentKind>(defaultKind)

  const totalQty = data.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
  const subtotal = Number(data.subtotal || 0)
  const orderDiscount = Number(data.discountAmount || 0)
  const totalAmount = Number(data.totalAmount || 0)
  const previousDebt = Number(data.previousDebt || 0)
  const remainingDebt =
    data.remainingDebt != null ? Number(data.remainingDebt) : totalAmount + previousDebt

  const documentTitle =
    docKind === 'PROVISIONAL_INVOICE' ? 'HÓA ĐƠN TẠM TÍNH' : 'HÓA ĐƠN BÁN HÀNG'

  return (
    <ManagementDialog
      title={`In hóa đơn · ${data.invoiceCode}`}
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
            <span className="text-xs font-semibold text-aqs-ink-muted">Mẫu in cửa hàng:</span>
            <div className="inline-flex rounded-control border border-aqs-border-strong bg-aqs-surface p-0.5">
              {(
                [
                  { id: 'SALES_INVOICE', label: 'Hóa đơn bán hàng' },
                  { id: 'PROVISIONAL_INVOICE', label: 'Hóa đơn tạm tính' },
                ] as const
              ).map((opt) => {
                const active = docKind === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDocKind(opt.id)}
                    className={`cursor-pointer rounded-[4px] px-2.5 py-1 text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-aqs-accent text-white'
                        : 'text-aqs-ink-muted hover:text-aqs-ink'
                    }`}
                  >
                    {opt.label}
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
              In hóa đơn
            </Button>
          </div>
        </div>

        {/* Mẫu giấy in chuẩn thực tế NPP THÁM VÂN */}
        <article
          className="rounded border border-slate-400 bg-white p-6 text-[13.5px] leading-snug text-slate-950 print:border-0 print:p-2"
          style={{ fontFamily: '"Times New Roman", Times, serif' }}
        >
          {/* Đầu trang thông tin cửa hàng */}
          <div className="text-center">
            <div className="text-[17px] font-bold uppercase tracking-wide">
              {STORE_DOCUMENT_PROFILE.name}
            </div>
            <div className="mt-0.5 text-[12.5px] italic">
              {STORE_DOCUMENT_PROFILE.specialtyLine1}
            </div>
            <div className="text-[12.5px] italic">
              {STORE_DOCUMENT_PROFILE.specialtyLine2}
            </div>
            <div className="mt-0.5 text-[12.5px]">
              {STORE_DOCUMENT_PROFILE.address}
            </div>
            <div className="text-[12.5px]">
              Điện thoại: {STORE_DOCUMENT_PROFILE.phones}
            </div>
          </div>

          {/* Tiêu đề hóa đơn */}
          <div className="mt-3 text-center">
            <h3 className="text-[17px] font-bold uppercase tracking-wide">{documentTitle}</h3>
            <div className="text-[13px] font-semibold">Số: {data.invoiceCode}</div>
            <div className="text-[12.5px]">{formatInvoiceDateTime(data.invoiceDate)}</div>
          </div>

          {/* Thông tin khách hàng */}
          <div className="mt-3 space-y-1 text-[13px]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <span>Khách hàng: </span>
                <span className="font-semibold">{data.customerName?.trim() || 'Khách lẻ'}</span>
              </div>
              <div>
                <span>Số điện thoại: </span>
                <span className="font-semibold">{data.customerPhone?.trim() || '—'}</span>
              </div>
            </div>
            <div>
              <span>Địa chỉ: </span>
              <span>{data.customerAddress?.trim() || '- -'}</span>
            </div>
          </div>

          {/* Bảng chi tiết hàng hóa (8 cột theo mẫu thực tế NPP Thám Vân) */}
          <table className="mt-2.5 w-full border-collapse text-[12.5px]">
            <thead>
              <tr className="bg-slate-50 font-bold">
                <th className="w-9 border border-slate-800 px-1.5 py-1 text-center">STT</th>
                <th className="border border-slate-800 px-2 py-1 text-center">Tên Hàng</th>
                <th className="w-14 border border-slate-800 px-1.5 py-1 text-center">ĐVT</th>
                <th className="w-12 border border-slate-800 px-1.5 py-1 text-center">SL</th>
                <th className="w-24 border border-slate-800 px-1.5 py-1 text-center">Đơn giá</th>
                <th className="w-14 border border-slate-800 px-1.5 py-1 text-center">CK</th>
                <th className="w-24 border border-slate-800 px-1.5 py-1 text-center">ĐG sau CK</th>
                <th className="w-28 border border-slate-800 px-1.5 py-1 text-center">Thành tiền</th>
              </tr>
            </thead>
            <tbody>
              {data.items.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="border border-slate-800 px-2 py-3 text-center italic text-slate-600"
                  >
                    Chưa có chi tiết dòng hàng hóa
                  </td>
                </tr>
              ) : (
                data.items.map((item, idx) => {
                  const qty = Number(item.quantity || 0)
                  const unitPrice = Number(item.unitPrice || 0)
                  const lineGross = unitPrice * qty
                  const discountAmt = Math.max(0, Number(item.discountAmount || 0))
                  const discountPct =
                    lineGross > 0 && discountAmt > 0
                      ? Math.round((discountAmt / lineGross) * 100)
                      : 0
                  const unitAfterDiscount =
                    qty > 0 ? Math.max(0, (lineGross - discountAmt) / qty) : unitPrice

                  return (
                    <tr key={`${item.name}-${idx}`}>
                      <td className="border border-slate-800 px-1.5 py-1 text-center">{idx + 1}</td>
                      <td className="border border-slate-800 px-2 py-1 text-left">{item.name}</td>
                      <td className="border border-slate-800 px-1.5 py-1 text-center">
                        {item.unit?.trim() || 'Cái'}
                      </td>
                      <td className="border border-slate-800 px-1.5 py-1 text-right">
                        {formatPlainNumber(qty)}
                      </td>
                      <td className="border border-slate-800 px-1.5 py-1 text-right">
                        {formatPlainNumber(unitPrice)}
                      </td>
                      <td className="border border-slate-800 px-1.5 py-1 text-right">
                        {discountPct > 0 ? `${discountPct}%` : ''}
                      </td>
                      <td className="border border-slate-800 px-1.5 py-1 text-right">
                        {formatPlainNumber(unitAfterDiscount)}
                      </td>
                      <td className="border border-slate-800 px-1.5 py-1 text-right font-medium">
                        {formatPlainNumber(Number(item.lineTotal || 0))}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>

          {/* Khối tổng hợp cuối bảng giống hệt phiếu thực tế */}
          <div className="mt-1.5 space-y-0.5 text-[13px]">
            <div className="grid grid-cols-[1fr_70px_130px] items-baseline">
              <div className="pl-10 font-bold uppercase">TỔNG TIỀN HÀNG</div>
              <div />
              <div className="pr-1.5 text-right font-bold">{formatPlainNumber(subtotal)}</div>
            </div>
            <div className="grid grid-cols-[1fr_70px_130px] items-baseline">
              <div className="pl-10 uppercase">CHIẾT KHẤU</div>
              <div />
              <div className="pr-1.5 text-right">{formatPlainNumber(orderDiscount)}</div>
            </div>
            {Number(data.taxAmount || 0) > 0 && (
              <div className="grid grid-cols-[1fr_70px_130px] items-baseline">
                <div className="pl-10 uppercase">THUẾ GTGT</div>
                <div />
                <div className="pr-1.5 text-right">
                  {formatPlainNumber(Number(data.taxAmount || 0))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-[1fr_70px_130px] items-baseline">
              <div className="pl-10 font-bold uppercase">CỘNG</div>
              <div className="text-right font-bold">{formatPlainNumber(totalQty)}</div>
              <div className="pr-1.5 text-right font-bold">{formatPlainNumber(totalAmount)}</div>
            </div>
            <div className="grid grid-cols-[1fr_70px_130px] items-baseline">
              <div className="pl-10 uppercase">NỢ CŨ</div>
              <div />
              <div className="pr-1.5 text-right">{formatPlainNumber(previousDebt)}</div>
            </div>
            <div className="grid grid-cols-[1fr_70px_130px] items-baseline">
              <div className="pl-10 font-bold uppercase">NỢ CÒN LẠI</div>
              <div />
              <div className="pr-1.5 text-right font-bold">{formatPlainNumber(remainingDebt)}</div>
            </div>
          </div>

          {/* Bằng chữ & Lưu ý thanh toán */}
          <div className="mt-2 text-[13px]">
            <span>Bằng chữ: </span>
            <span className="italic">{formatAmountInWordsChan(remainingDebt)}</span>
          </div>

          <div className="mt-2 text-[13px] font-bold uppercase">
            {STORE_DOCUMENT_PROFILE.invoicePaymentNotice}
          </div>

          <div className="mt-2 text-[13px]">
            <span>Ghi chú: </span>
            <span>{data.note?.trim() || ''}</span>
          </div>

          {/* 3 cột ký tên chuẩn cửa hàng */}
          <div className="mt-5 grid grid-cols-3 gap-4 text-center text-[13px]">
            <div>
              <div className="font-bold uppercase">NGƯỜI MUA HÀNG</div>
              <div className="text-[12px] italic">(Ký, họ tên)</div>
              <div className="h-20" />
            </div>
            <div>
              <div className="font-bold uppercase">NGƯỜI GIAO HÀNG</div>
              <div className="text-[12px] italic">(Ký, họ tên)</div>
              <div className="h-20" />
            </div>
            <div>
              <div className="font-bold uppercase">NGƯỜI BÁN HÀNG</div>
              <div className="text-[12px] italic">(Ký, họ tên)</div>
              <div className="h-20" />
            </div>
          </div>
        </article>
      </div>
    </ManagementDialog>
  )
}
