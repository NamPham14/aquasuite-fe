import { useCallback } from 'react'
import { Edit, FileCheck2, X } from 'lucide-react'
import { Button } from '../../../shared/ui/Button'
import { CodeChip, Notice } from '../../../shared/ui/Badge'
import { formatUnitCostVnd } from '../lib/quotationPricePreview'
import { AttachmentPreviewPane } from './AttachmentPreviewPane'
import { SupplierQuotationStatusBadge } from './SupplierQuotationStatusBadge'
import type { SupplierQuotationResponse } from '../types/supplierQuotation.types'

interface SupplierQuotationCompareModalProps {
  isOpen: boolean
  quotation: SupplierQuotationResponse
  mode: 'verify' | 'preview'
  initialAttachmentId?: string | null
  canActivate: boolean
  isActivating: boolean
  onClose: () => void
  onEditDraft: () => void
  onDownloadAttachment: (attachmentId: string, fileName: string) => void
  onConfirmActivate: () => void
}

export function SupplierQuotationCompareModal({
  isOpen,
  quotation,
  mode,
  initialAttachmentId,
  canActivate,
  isActivating,
  onClose,
  onEditDraft,
  onDownloadAttachment,
  onConfirmActivate,
}: SupplierQuotationCompareModalProps) {
  const buildDownloadPath = useCallback(
    (attachmentId: string) =>
      `/purchasing/supplier-quotations/${quotation.supplierQuotationId}/attachments/${attachmentId}/download`,
    [quotation.supplierQuotationId],
  )
  const buildExcelPreviewPath = useCallback(
    (attachmentId: string) =>
      `/purchasing/supplier-quotations/${quotation.supplierQuotationId}/attachments/${attachmentId}/excel-preview`,
    [quotation.supplierQuotationId],
  )

  if (!isOpen) return null

  const unmappedCount = quotation.items.filter((it) => !it.variantId).length

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Đối chiếu báo giá ${quotation.quotationCode}`}
    >
      <div className="flex h-[92vh] w-full max-w-[1440px] flex-col overflow-hidden rounded-panel border border-aqs-border bg-aqs-surface shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-aqs-border bg-aqs-surface-subtle/60 px-4 py-3 sm:px-5">
          <div className="flex min-w-0 flex-wrap items-center gap-2.5">
            <h2 className="text-base font-bold text-aqs-ink">
              Đối chiếu báo giá {quotation.quotationCode} với chứng từ gốc NCC
            </h2>
            <SupplierQuotationStatusBadge status={quotation.status} expired={quotation.expired} />
            <span className="text-xs text-aqs-ink-muted">
              NCC: <strong>{quotation.supplierName || '—'}</strong>
              {quotation.supplierQuoteNo ? ` · Số BG: ${quotation.supplierQuoteNo}` : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-control p-1.5 text-aqs-ink-muted hover:bg-aqs-surface hover:text-aqs-ink"
            aria-label="Đóng cửa sổ đối chiếu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-aqs-border lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          <div className="flex min-h-0 flex-col bg-aqs-surface">
            <div className="border-b border-aqs-border bg-sky-50/60 px-4 py-2.5">
              <p className="text-xs font-bold uppercase tracking-wide text-sky-900">
                1. Dữ liệu đã nhập trên hệ thống ({quotation.items.length} dòng)
              </p>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
              <div className="grid grid-cols-2 gap-2.5 rounded-card border border-aqs-border bg-aqs-surface-subtle/40 p-3 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-aqs-ink-faint">Ngày báo giá</span>
                  <p className="font-semibold text-aqs-ink tabular-nums">{quotation.quotationDate}</p>
                </div>
                <div>
                  <span className="text-aqs-ink-faint">Hiệu lực đến</span>
                  <p className="font-semibold text-aqs-ink tabular-nums">
                    {quotation.validUntil || 'Không giới hạn'}
                  </p>
                </div>
                <div>
                  <span className="text-aqs-ink-faint">Thuế VAT</span>
                  <p className="font-semibold text-aqs-ink">
                    {quotation.priceIncludesVat
                      ? `Đã gồm VAT (${quotation.vatRate ?? 0}%)`
                      : 'Chưa gồm VAT'}
                  </p>
                </div>
                <div>
                  <span className="text-aqs-ink-faint">Thanh toán</span>
                  <p className="font-medium text-aqs-ink">{quotation.paymentTerms || '—'}</p>
                </div>
                <div>
                  <span className="text-aqs-ink-faint">Thời gian giao</span>
                  <p className="font-medium text-aqs-ink">
                    {quotation.leadTimeDays != null ? `${quotation.leadTimeDays} ngày` : '—'}
                  </p>
                </div>
                <div>
                  <span className="text-aqs-ink-faint">Giao hàng / Ghi chú</span>
                  <p className="font-medium text-aqs-ink">
                    {quotation.deliveryTerms || quotation.note || '—'}
                  </p>
                </div>
              </div>

              {unmappedCount > 0 && (
                <Notice tone="warning" title={`Có ${unmappedCount} dòng chưa map SKU nội bộ`}>
                  Các dòng chưa map SKU vẫn có thể kích hoạt, nhưng cần gán SKU nội bộ trước khi lên Hợp đồng hoặc PO.
                </Notice>
              )}

              <div className="overflow-x-auto rounded-card border border-aqs-border">
                <table className="w-full text-left text-xs">
                  <thead className="bg-aqs-surface-subtle font-bold uppercase text-aqs-ink-muted">
                    <tr>
                      <th className="px-2.5 py-2">#</th>
                      <th className="px-2.5 py-2">SKU nội bộ</th>
                      <th className="px-2.5 py-2">Mã / Tên theo NCC</th>
                      <th className="px-2.5 py-2">ĐVT &amp; QĐ</th>
                      <th className="px-2.5 py-2 text-right">MOQ</th>
                      <th className="px-2.5 py-2 text-right">Đơn giá NCC</th>
                      <th className="px-2.5 py-2 text-right">Giá kho</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-aqs-border bg-aqs-surface">
                    {quotation.items.map((it, idx) => (
                      <tr key={it.supplierQuotationItemId} className="align-top">
                        <td className="px-2.5 py-2 text-aqs-ink-faint tabular-nums">{idx + 1}</td>
                        <td className="px-2.5 py-2">
                          {it.variantId ? (
                            <div>
                              <CodeChip tone="accent">{it.internalSku}</CodeChip>
                              <p className="mt-0.5 text-[11px] text-aqs-ink-muted">
                                {it.internalProductName}
                              </p>
                            </div>
                          ) : (
                            <span className="font-semibold text-amber-700">Chưa map SKU</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2">
                          <p className="font-medium text-aqs-ink">{it.supplierItemName}</p>
                          {it.supplierItemCode && (
                            <p className="text-[11px] text-aqs-ink-faint">
                              Mã hàng NCC: {it.supplierItemCode}
                            </p>
                          )}
                        </td>
                        <td className="px-2.5 py-2 tabular-nums">
                          {it.uom} (×{it.conversionFactor})
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums">{it.minQty}</td>
                        <td className="px-2.5 py-2 text-right font-semibold tabular-nums">
                          {formatUnitCostVnd(it.unitPrice)}
                        </td>
                        <td className="px-2.5 py-2 text-right font-bold tabular-nums text-aqs-accent-hover">
                          {formatUnitCostVnd(it.convertedPreVatUnitCost)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <AttachmentPreviewPane
            title="2. Chứng từ gốc từ Nhà cung cấp"
            attachments={quotation.attachments}
            initialAttachmentId={initialAttachmentId}
            buildDownloadPath={buildDownloadPath}
            buildExcelPreviewPath={buildExcelPreviewPath}
            onDownloadAttachment={onDownloadAttachment}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-aqs-border bg-aqs-surface px-4 py-3 sm:px-5">
          <p className="text-xs text-aqs-ink-muted">
            {mode === 'verify'
              ? 'Kiểm tra khớp đơn giá, ĐVT, VAT giữa 2 bên trước khi kích hoạt (sau khi kích hoạt sẽ khóa sửa nháp).'
              : 'Chế độ xem đối chiếu giữa báo giá hệ thống và tệp gốc NCC.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={isActivating}>
              Đóng
            </Button>
            {quotation.status === 'DRAFT' && !quotation.lockedByPo && (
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
                onClick={onConfirmActivate}
              >
                {isActivating ? 'Đang kích hoạt...' : 'Xác nhận khớp & Kích hoạt'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
