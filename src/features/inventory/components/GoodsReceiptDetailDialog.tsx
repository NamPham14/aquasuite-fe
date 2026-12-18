import {
  AlertCircle,
  Banknote,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileDown,
  FileText,
  Layers,
  Loader2,
  Warehouse,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useAuth } from '../../iam/hooks/useAuth'
import { useGetPaymentVoucherByGoodsReceiptQuery } from '../../finance/api/paymentVoucherApi'
import { ManagementDialog } from '../../../shared/ui/ManagementDialog'
import { Button } from '../../../shared/ui/Button'
import { formatVnd } from '../../../shared/lib/money'
import { normalizeApiError } from '../../../shared/api/apiError'
import {
  triggerBlobDownload,
  useDownloadGoodsReceiptPdfMutation,
  useGetGoodsReceiptQuery,
} from '../api/goodsReceiptApi'

interface GoodsReceiptDetailDialogProps {
  goodsReceiptId: string
  onClose: () => void
}

const numberFmt = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })

function formatDate(iso?: string | null): string {
  if (!iso) return '—'
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  return parsed.toLocaleDateString('vi-VN')
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '—'
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) return iso
  return parsed.toLocaleString('vi-VN')
}

/**
 * Hộp thoại xem chi tiết một Phiếu nhập kho (GRN) kèm thông tin Nhà cung cấp,
 * danh sách sản phẩm thực nhập, giá trị từng dòng và nút xuất PDF.
 */
export function GoodsReceiptDetailDialog({
  goodsReceiptId,
  onClose,
}: GoodsReceiptDetailDialogProps) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const canCreatePaymentVoucher = (user?.roles ?? []).some((r) =>
    ['SHOP_OWNER', 'ROLE_SHOP_OWNER', 'ACCOUNTANT', 'ROLE_ACCOUNTANT'].includes(r.toUpperCase()),
  )
  const { data: receipt, isLoading, isError, error, refetch } = useGetGoodsReceiptQuery(
    goodsReceiptId,
    { skip: !goodsReceiptId },
  )
  const { data: paymentVoucher, isFetching: isCheckingVoucher, isError: isVoucherError } =
    useGetPaymentVoucherByGoodsReceiptQuery(goodsReceiptId, {
      skip: !goodsReceiptId || !canCreatePaymentVoucher,
      refetchOnMountOrArgChange: true,
    })
  const [downloadPdf, { isLoading: isExportingPdf }] = useDownloadGoodsReceiptPdfMutation()

  const handleExportPdf = async () => {
    if (!receipt) return
    try {
      const url = await downloadPdf(receipt.goodsReceiptId).unwrap()
      triggerBlobDownload(url, `phieu-nhap-kho-${receipt.receiptCode}.pdf`)
      toast.success(`Đã xuất PDF phiếu nhập kho ${receipt.receiptCode}`)
    } catch (err) {
      toast.error(normalizeApiError(err).message || 'Không thể xuất PDF phiếu nhập kho')
    }
  }

  const items = receipt?.items ?? []
  const itemCount = receipt?.itemCount ?? items.length
  const totalQuantity =
    receipt?.totalQuantity ?? items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)

  return (
    <ManagementDialog
      title={receipt ? `Chi tiết phiếu nhập kho · ${receipt.receiptCode}` : 'Chi tiết phiếu nhập kho'}
      onClose={onClose}
      closeDisabled={isExportingPdf}
      size="wide"
    >
      <div className="space-y-5 p-5 sm:p-6">
        {isLoading ? (
          <div className="py-16 text-center text-aqs-ink-muted">
            <Loader2 className="mx-auto mb-2.5 h-7 w-7 animate-spin text-aqs-accent" />
            <p className="text-sm">Đang tải chi tiết phiếu nhập kho...</p>
          </div>
        ) : isError || !receipt ? (
          <div className="space-y-4 rounded-card border border-aqs-danger-border bg-aqs-danger-soft p-5 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-aqs-danger" />
            <div>
              <p className="text-sm font-bold text-aqs-danger-ink">
                Không thể tải chi tiết phiếu nhập kho
              </p>
              <p className="mt-1 text-xs text-aqs-ink-muted">
                {error ? normalizeApiError(error).message : 'Phiếu nhập kho không tồn tại.'}
              </p>
            </div>
            <div className="flex justify-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => void refetch()}>
                Thử lại
              </Button>
              <Button variant="secondary" size="sm" onClick={onClose}>
                Đóng
              </Button>
            </div>
          </div>
        ) : (
          <>
            {/* Thanh trạng thái + nút Xuất PDF nhanh */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-aqs-border bg-aqs-surface-subtle px-4 py-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-mono text-base font-bold text-aqs-ink">
                  {receipt.receiptCode}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {receipt.status === 'CONFIRMED' ? 'Đã xác nhận' : receipt.status}
                </span>
                <span className="text-xs text-aqs-ink-muted">
                  Ngày nhập: <strong className="text-aqs-ink">{formatDate(receipt.receiptDate)}</strong>
                </span>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={<FileDown className="h-4 w-4" />}
                loading={isExportingPdf}
                onClick={() => void handleExportPdf()}
              >
                {isExportingPdf ? 'Đang xuất PDF...' : 'Xuất PDF phiếu nhập'}
              </Button>
            </div>

            {/* 2 khối thông tin: Nhà cung cấp & Chứng từ */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2 rounded-card border border-aqs-border bg-aqs-surface p-4 text-xs">
                <div className="flex items-center gap-2 border-b border-aqs-divider pb-2 text-sm font-semibold text-aqs-ink">
                  <Building2 className="h-4 w-4 text-sky-600" />
                  Thông tin nhà cung cấp
                </div>
                <div className="grid grid-cols-[110px_1fr] gap-y-1.5">
                  <span className="text-aqs-ink-muted">Nhà cung cấp:</span>
                  <span className="font-semibold text-aqs-ink">{receipt.supplierName || '—'}</span>

                  <span className="text-aqs-ink-muted">Mã NCC:</span>
                  <span className="font-mono text-aqs-ink">{receipt.supplierCode || '—'}</span>

                  {receipt.supplierTaxCode && (
                    <>
                      <span className="text-aqs-ink-muted">Mã số thuế:</span>
                      <span className="font-mono text-aqs-ink">{receipt.supplierTaxCode}</span>
                    </>
                  )}

                  <span className="text-aqs-ink-muted">Số điện thoại:</span>
                  <span className="text-aqs-ink">{receipt.supplierPhone || '—'}</span>

                  <span className="text-aqs-ink-muted">Địa chỉ:</span>
                  <span className="text-aqs-ink">{receipt.supplierAddress || '—'}</span>
                </div>
              </div>

              <div className="space-y-2 rounded-card border border-aqs-border bg-aqs-surface p-4 text-xs">
                <div className="flex items-center gap-2 border-b border-aqs-divider pb-2 text-sm font-semibold text-aqs-ink">
                  <Warehouse className="h-4 w-4 text-indigo-600" />
                  Chứng từ &amp; Kho nhập
                </div>
                <div className="grid grid-cols-[125px_1fr] gap-y-1.5">
                  <span className="text-aqs-ink-muted">Đơn mua hàng (PO):</span>
                  <span className="font-mono font-semibold text-aqs-ink">{receipt.poCode || '—'}</span>

                  <span className="text-aqs-ink-muted">Số hóa đơn NCC:</span>
                  <span className="font-medium text-aqs-ink">{receipt.supplierInvoiceNo || '—'}</span>

                  <span className="text-aqs-ink-muted">Kho nhập:</span>
                  <span className="font-mono font-semibold text-aqs-ink">
                    {receipt.warehouseCode || 'WH_MAIN'}
                  </span>

                  <span className="text-aqs-ink-muted">Người xác nhận:</span>
                  <span className="font-medium text-aqs-ink">
                    {receipt.confirmedByName || receipt.createdByName || '—'}
                  </span>

                  <span className="text-aqs-ink-muted">Thời điểm xác nhận:</span>
                  <span className="font-mono text-aqs-ink">{formatDateTime(receipt.confirmedAt)}</span>
                </div>
              </div>
            </div>

            {/* 3 chỉ số tổng hợp của phiếu */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-card border border-aqs-border bg-aqs-surface-subtle p-3.5">
                <p className="text-xs font-medium text-aqs-ink-muted">Số mặt hàng nhập</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-aqs-ink">
                  {numberFmt.format(itemCount)} <span className="text-xs font-normal">mặt hàng</span>
                </p>
              </div>
              <div className="rounded-card border border-aqs-border bg-aqs-surface-subtle p-3.5">
                <p className="text-xs font-medium text-aqs-ink-muted">Tổng số lượng thực nhập</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700">
                  {numberFmt.format(totalQuantity)} <span className="text-xs font-normal">sản phẩm</span>
                </p>
              </div>
              <div className="rounded-card border border-aqs-accent-border bg-aqs-accent-soft p-3.5">
                <p className="text-xs font-medium text-aqs-ink-muted">Tổng giá trị phiếu nhập</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-aqs-accent-ink">
                  {formatVnd(receipt.totalAmount)}
                </p>
              </div>
            </div>

            {/* Bảng chi tiết các dòng sản phẩm */}
            <div className="overflow-hidden rounded-card border border-aqs-border bg-aqs-surface">
              <div className="flex items-center justify-between border-b border-aqs-divider bg-aqs-surface-subtle px-4 py-3">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-sky-600" />
                  <h3 className="m-0 text-sm font-semibold text-aqs-ink">
                    Danh sách hàng hóa thực nhập ({items.length})
                  </h3>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-aqs-divider bg-aqs-surface-subtle text-[11px] font-semibold uppercase tracking-wider text-aqs-ink-muted">
                    <tr>
                      <th className="w-10 px-3 py-2.5 text-center">STT</th>
                      <th className="px-3 py-2.5">Mã SKU</th>
                      <th className="px-3 py-2.5">Tên sản phẩm</th>
                      <th className="px-3 py-2.5 text-center">ĐVT</th>
                      <th className="px-3 py-2.5 text-right">SL đặt (PO)</th>
                      <th className="px-3 py-2.5 text-right">SL thực nhập</th>
                      <th className="px-3 py-2.5 text-right">Đơn giá nhập</th>
                      <th className="px-3 py-2.5 text-right">Thành tiền</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-aqs-divider">
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="px-4 py-6 text-center text-xs text-aqs-ink-faint">
                          Không có dòng hàng hóa nào trên phiếu nhập kho này.
                        </td>
                      </tr>
                    ) : (
                      items.map((item, idx) => (
                        <tr key={item.goodsReceiptItemId} className="hover:bg-aqs-surface-subtle/50">
                          <td className="px-3 py-2.5 text-center font-mono text-xs text-aqs-ink-faint">
                            {idx + 1}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-xs font-semibold text-aqs-ink">
                            {item.sku || '—'}
                          </td>
                          <td className="px-3 py-2.5 font-medium text-aqs-ink">
                            {item.productName || '—'}
                          </td>
                          <td className="px-3 py-2.5 text-center text-xs text-aqs-ink-muted">
                            {item.unit}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-aqs-ink-muted">
                            {item.orderedQty != null ? numberFmt.format(item.orderedQty) : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-right font-bold tabular-nums text-emerald-700">
                            {numberFmt.format(item.quantity)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-aqs-ink">
                            {formatVnd(item.unitCost)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-aqs-ink">
                            {formatVnd(item.lineTotal)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {items.length > 0 && (
                    <tfoot className="border-t border-aqs-border bg-aqs-surface-subtle font-semibold">
                      <tr>
                        <td colSpan={5} className="px-3 py-2.5 text-xs uppercase text-aqs-ink-muted">
                          Tổng cộng ({itemCount} mặt hàng)
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold tabular-nums text-emerald-700">
                          {numberFmt.format(totalQuantity)}
                        </td>
                        <td className="px-3 py-2.5" />
                        <td className="px-3 py-2.5 text-right font-bold tabular-nums text-aqs-accent-ink">
                          {formatVnd(receipt.totalAmount)}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

            {/* Ghi chú & bản scan hóa đơn (nếu có) */}
            {(receipt.note || receipt.invoiceImageUrl) && (
              <div className="space-y-2 rounded-card border border-amber-200/80 bg-amber-50/50 p-3.5 text-xs text-amber-950">
                {receipt.note && (
                  <div className="flex items-start gap-2">
                    <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                    <div>
                      <span className="font-semibold">Ghi chú đợt nhập: </span>
                      <span>{receipt.note}</span>
                    </div>
                  </div>
                )}
                {receipt.invoiceImageUrl && (
                  <div>
                    <a
                      href={receipt.invoiceImageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline"
                    >
                      Xem ảnh hóa đơn NCC đính kèm
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-aqs-divider pt-4">
              <Button
                type="button"
                variant="secondary"
                disabled={isExportingPdf}
                onClick={onClose}
              >
                Đóng
              </Button>
              {canCreatePaymentVoucher && receipt.status === 'CONFIRMED' && receipt.totalAmount > 0 && (
                isCheckingVoucher ? (
                  <span className="text-xs text-slate-500">Đang kiểm tra phiếu chi...</span>
                ) : isVoucherError ? (
                  <span className="text-xs text-red-600">Không kiểm tra được phiếu chi</span>
                ) : paymentVoucher ? (
                  <span className="text-xs text-emerald-700">Đã lập phiếu chi: {paymentVoucher.voucherCode}</span>
                ) : (
                <Button
                  type="button"
                  variant="secondary"
                  icon={<Banknote className="h-4 w-4 text-sky-600" />}
                  disabled={isExportingPdf}
                  onClick={() => {
                    onClose()
                    navigate('/app/payment-vouchers', {
                      state: {
                        grnPrefill: {
                          goodsReceiptId: receipt.goodsReceiptId,
                          receiptCode: receipt.receiptCode,
                          receiptDate: receipt.receiptDate,
                          supplierInvoiceNo: receipt.supplierInvoiceNo || '',
                          totalAmount: receipt.totalAmount,
                          poCode: receipt.poCode || '',
                          supplierId: receipt.supplierId || '',
                          supplierName: receipt.supplierName || '',
                          supplierPhone: receipt.supplierPhone || '',
                        },
                      },
                    })
                  }}
                >
                  Lập phiếu chi NCC
                </Button>
                )
              )}
              <Button
                type="button"
                variant="primary"
                icon={<FileDown className="h-4 w-4" />}
                loading={isExportingPdf}
                onClick={() => void handleExportPdf()}
              >
                {isExportingPdf ? 'Đang xuất PDF...' : 'Xuất PDF'}
              </Button>
            </div>
          </>
        )}
      </div>
    </ManagementDialog>
  )
}
