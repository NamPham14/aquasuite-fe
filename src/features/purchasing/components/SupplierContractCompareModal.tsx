import { useCallback, useState } from 'react'
import { Edit, FileCheck2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '../../../shared/ui/Button'
import { CodeChip } from '../../../shared/ui/Badge'
import { formatUnitCostVnd } from '../lib/quotationPricePreview'
import {
  formatContractPaymentSummary,
  type SupplierContractResponse,
} from '../types/supplierContract.types'
import { AttachmentPreviewPane } from './AttachmentPreviewPane'
import { SupplierContractStatusBadge } from './SupplierContractStatusBadge'

interface SupplierContractCompareModalProps {
  isOpen: boolean
  contract: SupplierContractResponse
  mode: 'verify' | 'preview'
  initialAttachmentId?: string | null
  canActivate: boolean
  isActivating: boolean
  onClose: () => void
  onEditDraft: () => void
  onDownloadAttachment: (attachmentId: string, fileName: string) => void
  onConfirmActivate: (payload: { contractNo: string; signedDate: string }) => void
}

export function SupplierContractCompareModal({
  isOpen,
  contract,
  mode,
  initialAttachmentId,
  canActivate,
  isActivating,
  onClose,
  onEditDraft,
  onDownloadAttachment,
  onConfirmActivate,
}: SupplierContractCompareModalProps) {
  const [defaultToday] = useState(() => new Date().toISOString().slice(0, 10))
  const [contractNoInput, setContractNoInput] = useState<string | null>(null)
  const [signedDateInput, setSignedDateInput] = useState<string | null>(null)

  const resolvedContractNo = contractNoInput ?? contract.contractNo ?? ''
  const resolvedSignedDate = signedDateInput ?? contract.signedDate ?? defaultToday

  const buildDownloadPath = useCallback(
    (attachmentId: string) =>
      `/purchasing/supplier-contracts/${contract.supplierContractId}/attachments/${attachmentId}/download`,
    [contract.supplierContractId],
  )
  const buildExcelPreviewPath = useCallback(
    (attachmentId: string) =>
      `/purchasing/supplier-contracts/${contract.supplierContractId}/attachments/${attachmentId}/excel-preview`,
    [contract.supplierContractId],
  )

  if (!isOpen) return null

  const formatCap = (val?: number | null) =>
    val == null ? 'Không giới hạn' : `${new Intl.NumberFormat('vi-VN').format(val)} đ`

  const handleConfirmClick = () => {
    const trimmedNo = resolvedContractNo.trim()
    if (!trimmedNo) {
      toast.error('Vui lòng nhập Số hợp đồng văn bản trước khi kích hoạt')
      return
    }
    if (!resolvedSignedDate) {
      toast.error('Vui lòng chọn Ngày ký hợp đồng trước khi kích hoạt')
      return
    }
    onConfirmActivate({ contractNo: trimmedNo, signedDate: resolvedSignedDate })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Đối chiếu hợp đồng ${contract.contractCode}`}
    >
      <div className="flex h-[92vh] w-full max-w-[1440px] flex-col overflow-hidden rounded-panel border border-aqs-border bg-aqs-surface shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-aqs-border bg-aqs-surface-subtle/60 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h2 className="text-base font-bold text-aqs-ink">
              Đối chiếu hợp đồng {contract.contractCode} với bản ký gốc NCC
            </h2>
            <SupplierContractStatusBadge effectiveStatus={contract.effectiveStatus} />
            <span className="text-xs text-aqs-ink-muted">
              NCC: <strong>{contract.supplierName || '—'}</strong>
              {contract.contractNo ? ` · Số HĐ: ${contract.contractNo}` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-control p-1.5 text-aqs-ink-muted hover:bg-aqs-surface hover:text-aqs-ink"
            aria-label="Đóng cửa sổ đối chiếu hợp đồng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-aqs-border lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          <div className="flex min-h-0 flex-col bg-aqs-surface">
            <div className="border-b border-aqs-border bg-sky-50/60 px-4 py-2.5">
              <p className="text-xs font-bold uppercase tracking-wide text-sky-900">
                1. Điều khoản &amp; Bảng giá nhập trên hệ thống ({contract.items.length} SKU)
              </p>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
              <div className="grid grid-cols-2 gap-2.5 rounded-card border border-aqs-border bg-aqs-surface-subtle/40 p-3 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-aqs-ink-faint">Ngày ký</span>
                  <p className="font-semibold text-aqs-ink tabular-nums">
                    {contract.signedDate || 'Chưa xác nhận'}
                  </p>
                </div>
                <div>
                  <span className="text-aqs-ink-faint">Kỳ hiệu lực</span>
                  <p className="font-semibold text-aqs-ink tabular-nums">
                    {contract.effectiveFrom} → {contract.effectiveTo}
                  </p>
                </div>
                <div>
                  <span className="text-aqs-ink-faint">Loại cam kết</span>
                  <p className="font-semibold text-aqs-ink">
                    {contract.commitmentType === 'COMMITTED'
                      ? 'Cam kết lấy đủ SL'
                      : 'Lấy linh hoạt'}
                  </p>
                </div>
                <div>
                  <span className="text-aqs-ink-faint">Thanh toán</span>
                  <p className="font-medium text-aqs-ink">
                    {formatContractPaymentSummary(
                      contract.paymentType,
                      contract.paymentDays,
                      contract.paymentDueDate,
                    )}
                  </p>
                </div>
                <div>
                  <span className="text-aqs-ink-faint">Thuế VAT</span>
                  <p className="font-semibold text-aqs-ink">
                    {contract.priceIncludesVat
                      ? `Đã gồm VAT (${contract.vatRate ?? 0}%)`
                      : 'Chưa gồm VAT'}
                  </p>
                </div>
                <div>
                  <span className="text-aqs-ink-faint">Hạn mức tổng tiền</span>
                  <p className="font-semibold text-aqs-ink tabular-nums">
                    {formatCap(contract.maxTotalAmount)}
                  </p>
                </div>
                {(contract.deliveryTerms || contract.note) && (
                  <div className="col-span-2 sm:col-span-3">
                    <span className="text-aqs-ink-faint">Giao hàng / Ghi chú</span>
                    <p className="font-medium text-aqs-ink">
                      {contract.deliveryTerms || contract.note}
                    </p>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto rounded-card border border-aqs-border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-aqs-surface-subtle font-bold uppercase text-aqs-ink-muted">
                    <tr>
                      <th className="px-2.5 py-2">#</th>
                      <th className="px-2.5 py-2">SKU nội bộ</th>
                      <th className="px-2.5 py-2">Mã / Tên theo HĐ</th>
                      <th className="px-2.5 py-2">ĐVT &amp; QĐ</th>
                      <th className="px-2.5 py-2 text-right">Đơn giá HĐ</th>
                      <th className="px-2.5 py-2 text-right">Giá kho</th>
                      <th className="px-2.5 py-2 text-right">SL cam kết/trần</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-aqs-border bg-aqs-surface">
                    {contract.items.map((it, idx) => (
                      <tr key={it.supplierContractItemId} className="align-top">
                        <td className="px-2.5 py-2 text-aqs-ink-faint tabular-nums">{idx + 1}</td>
                        <td className="px-2.5 py-2">
                          <CodeChip tone="accent">{it.internalSku || '—'}</CodeChip>
                          <p className="mt-0.5 text-[11px] text-aqs-ink-muted">
                            {it.internalProductName}
                          </p>
                        </td>
                        <td className="px-2.5 py-2">
                          <p className="font-medium text-aqs-ink">{it.supplierItemName || '—'}</p>
                          {it.supplierItemCode && (
                            <p className="text-[11px] text-aqs-ink-faint">
                              Mã hàng NCC: {it.supplierItemCode}
                            </p>
                          )}
                        </td>
                        <td className="px-2.5 py-2 tabular-nums">
                          {it.uom} (×{it.conversionFactor})
                        </td>
                        <td className="px-2.5 py-2 text-right font-semibold tabular-nums">
                          {formatUnitCostVnd(it.unitPrice)}
                        </td>
                        <td className="px-2.5 py-2 text-right font-bold tabular-nums text-aqs-accent-hover">
                          {formatUnitCostVnd(it.convertedPreVatUnitCost)}
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums">
                          {it.contractQty != null ? it.contractQty : 'Không giới hạn'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <AttachmentPreviewPane
            title="2. Bản hợp đồng / Phụ lục gốc từ NCC"
            attachments={contract.attachments.map((a) => ({
              ...a,
              badgeLabel: a.kind,
            }))}
            initialAttachmentId={initialAttachmentId}
            buildDownloadPath={buildDownloadPath}
            buildExcelPreviewPath={buildExcelPreviewPath}
            onDownloadAttachment={onDownloadAttachment}
          />
        </div>

        {/* Bottom Confirmation Bar */}
        <div className="space-y-3 border-t border-aqs-border bg-aqs-surface px-4 py-3 sm:px-5">
          {mode === 'verify' && (
            <div className="flex flex-wrap items-end gap-3 rounded-card border border-amber-200 bg-amber-50/70 px-3.5 py-2.5">
              <div className="min-w-[180px] flex-1">
                <p className="text-xs font-bold text-amber-950">Hai bên đã ký?</p>
                <p className="text-[11px] text-amber-900/80">
                  Xác nhận số hợp đồng văn bản và ngày ký thực tế trước khi kích hoạt hiệu lực.
                </p>
              </div>
              <div className="w-48">
                <label className="mb-1 block text-[11px] font-semibold text-amber-950">
                  Số hợp đồng <span className="text-aqs-danger">*</span>
                </label>
                <input
                  type="text"
                  value={resolvedContractNo}
                  onChange={(e) => setContractNoInput(e.target.value)}
                  placeholder="VD: HĐNT-TOTO-2026-01"
                  className="h-8 w-full rounded-control border border-amber-300 bg-white px-2.5 text-xs text-aqs-ink"
                />
              </div>
              <div className="w-40">
                <label className="mb-1 block text-[11px] font-semibold text-amber-950">
                  Ngày ký <span className="text-aqs-danger">*</span>
                </label>
                <input
                  type="date"
                  value={resolvedSignedDate}
                  onChange={(e) => setSignedDateInput(e.target.value)}
                  className="h-8 w-full rounded-control border border-amber-300 bg-white px-2.5 text-xs text-aqs-ink"
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-aqs-ink-muted">
              {mode === 'verify'
                ? 'Sau khi kích hoạt (ACTIVE), đơn giá hợp đồng sẽ khóa cố định (muốn đổi giá cần tạo phiên bản mới).'
                : 'Chế độ xem đối chiếu giữa hợp đồng hệ thống và tệp đính kèm gốc.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="secondary" onClick={onClose} disabled={isActivating}>
                Đóng
              </Button>
              {contract.status === 'DRAFT' && (
                <Button
                  type="button"
                  variant="secondary"
                  icon={<Edit className="h-4 w-4" />}
                  disabled={isActivating}
                  onClick={onEditDraft}
                >
                  Sửa lại bản nháp
                </Button>
              )}
              {mode === 'verify' && (
                <Button
                  type="button"
                  variant="primary"
                  icon={<FileCheck2 className="h-4 w-4" />}
                  disabled={!canActivate || isActivating}
                  onClick={handleConfirmClick}
                >
                  {isActivating ? 'Đang kích hoạt...' : 'Hai bên đã ký — Kích hoạt'}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
