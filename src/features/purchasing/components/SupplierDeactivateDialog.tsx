import { useEffect, useState } from 'react'
import { AlertTriangle, Ban, CheckCircle2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { ManagementDialog } from '../../../shared/ui/ManagementDialog'
import { Button } from '../../../shared/ui/Button'
import { CodeChip, Notice } from '../../../shared/ui/Badge'
import { normalizeApiError } from '../../../shared/api/apiError'
import { OPERATIONAL_TOAST_CLASS } from '../../../shared/ui/FeedbackStates'
import {
  useLazyCheckSupplierDeactivationQuery,
  useUpdateSupplierStatusMutation,
} from '../api/supplierApi'
import type {
  SupplierDeactivationCheckResponse,
  SupplierDetailResponse,
  SupplierListItemResponse,
} from '../types/supplier.types'

interface SupplierDeactivateDialogProps {
  supplier: SupplierListItemResponse | SupplierDetailResponse
  onClose: () => void
  onUpdated?: (updated: SupplierDetailResponse) => void
}

const PO_STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Bản nháp',
  CONFIRMED: 'Đã xác nhận',
  PARTIALLY_RECEIVED: 'Nhận một phần',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
}

export function SupplierDeactivateDialog({
  supplier,
  onClose,
  onUpdated,
}: SupplierDeactivateDialogProps) {
  const isReactivating = supplier.status === 'INACTIVE'
  const [triggerCheck, { isFetching: isChecking }] = useLazyCheckSupplierDeactivationQuery()
  const [updateStatus, { isLoading: isSubmitting }] = useUpdateSupplierStatusMutation()
  const [checkResult, setCheckResult] = useState<SupplierDeactivationCheckResponse | null>(null)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    if (isReactivating) return
    let active = true
    setErrorMsg('')
    triggerCheck(supplier.supplierId)
      .unwrap()
      .then((res) => {
        if (active) setCheckResult(res)
      })
      .catch((err) => {
        if (active) setErrorMsg(normalizeApiError(err).message || 'Không thể kiểm tra đơn mua hàng của nhà cung cấp.')
      })
    return () => {
      active = false
    }
  }, [isReactivating, supplier.supplierId, triggerCheck])

  async function handleConfirm() {
    setErrorMsg('')
    try {
      const updated = await updateStatus({
        id: supplier.supplierId,
        body: {
          status: isReactivating ? 'ACTIVE' : 'INACTIVE',
          confirmCancelDraftPos: Boolean(checkResult?.requiresDraftConfirmation),
        },
      }).unwrap()

      toast.success(
        isReactivating
          ? `Đã kích hoạt lại nhà cung cấp ${supplier.supplierCode}.`
          : `Đã ngừng hợp tác nhà cung cấp ${supplier.supplierCode}.`,
        { className: OPERATIONAL_TOAST_CLASS },
      )
      onUpdated?.(updated)
      onClose()
    } catch (err) {
      setErrorMsg(normalizeApiError(err).message || 'Không thể cập nhật trạng thái nhà cung cấp.')
    }
  }

  const isBlocked = !isReactivating && checkResult !== null && !checkResult.canDeactivate
  const hasDraftWarning = !isReactivating && Boolean(checkResult?.requiresDraftConfirmation)

  return (
    <ManagementDialog
      title={isReactivating ? 'Kích hoạt lại nhà cung cấp' : 'Ngừng hợp tác nhà cung cấp'}
      onClose={onClose}
      closeDisabled={isSubmitting}
    >
      <div className="space-y-4 px-5 py-5 sm:px-6">
        {errorMsg && <Notice tone="danger">{errorMsg}</Notice>}

        {isReactivating ? (
          <div className="flex items-start gap-3 rounded-card border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-900">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <div className="space-y-1">
              <p className="font-semibold">
                Kích hoạt lại {supplier.supplierName} ({supplier.supplierCode})?
              </p>
              <p className="text-xs text-emerald-800">
                Nhà cung cấp sẽ xuất hiện trở lại trong danh sách chọn khi tạo đơn mua hàng (PO) mới.
              </p>
            </div>
          </div>
        ) : isChecking ? (
          <div className="flex items-center justify-center gap-2 py-8 text-sm text-aqs-ink-muted">
            <Loader2 className="h-4 w-4 animate-spin text-aqs-accent" />
            <span>Đang kiểm tra các đơn mua hàng (PO) liên quan...</span>
          </div>
        ) : isBlocked && checkResult ? (
          <div className="space-y-3 rounded-card border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
            <div className="flex items-start gap-2.5">
              <Ban className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div className="space-y-1">
                <p className="font-semibold">Không thể ngừng hợp tác nhà cung cấp này</p>
                <p className="text-xs text-rose-800">
                  Nhà cung cấp vẫn đang có <strong>{checkResult.activePos.length}</strong> đơn mua hàng chưa hoàn thành.
                  Vui lòng hoàn tất nhập kho hoặc đóng/hủy các PO sau trước khi chuyển trạng thái:
                </p>
              </div>
            </div>
            <ul className="space-y-1.5 rounded-control border border-rose-200 bg-white p-3 text-xs">
              {checkResult.activePos.map((po) => (
                <li key={po.purchaseOrderId} className="flex items-center justify-between gap-2">
                  <CodeChip>{po.poCode}</CodeChip>
                  <span className="font-medium text-rose-700">
                    {PO_STATUS_LABEL[po.status] ?? po.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : hasDraftWarning && checkResult ? (
          <div className="space-y-3 rounded-card border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div className="space-y-1">
                <p className="font-semibold">
                  Cảnh báo: Đã phát sinh {checkResult.draftPos.length} đơn mua hàng bản nháp (DRAFT)
                </p>
                <p className="text-xs text-amber-900">
                  Nhà cung cấp <strong>{supplier.supplierName}</strong> hiện có các đơn nháp bên dưới. Nếu bạn chuyển sang{' '}
                  <strong>Ngừng hợp tác</strong>, hệ thống sẽ <strong>tự động hủy các PO nháp này</strong> và khóa không
                  cho tạo đơn mua mới. Bạn có chắc chắn muốn tiếp tục?
                </p>
              </div>
            </div>
            <ul className="space-y-1.5 rounded-control border border-amber-200 bg-white p-3 text-xs">
              {checkResult.draftPos.map((po) => (
                <li key={po.purchaseOrderId} className="flex items-center justify-between gap-2">
                  <CodeChip>{po.poCode}</CodeChip>
                  <span className="text-aqs-ink-muted">
                    {PO_STATUS_LABEL[po.status] ?? po.status} {po.orderDate ? `· ${po.orderDate}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="space-y-1 rounded-card border border-aqs-border bg-aqs-surface-subtle p-4 text-sm text-aqs-ink">
            <p className="font-semibold">
              Xác nhận ngừng hợp tác với {supplier.supplierName} ({supplier.supplierCode})?
            </p>
            <p className="text-xs text-aqs-ink-muted">
              Sau khi chuyển sang Ngừng hợp tác, nhân viên sẽ không thể tạo đơn mua hàng (PO) mới cho nhà cung cấp này.
              Dữ liệu lịch sử và công nợ cũ vẫn được giữ nguyên.
            </p>
          </div>
        )}

        <div className="flex justify-end gap-2.5 border-t border-aqs-border pt-4">
          <Button type="button" variant="secondary" disabled={isSubmitting} onClick={onClose}>
            {isBlocked ? 'Đóng' : 'Hủy bỏ'}
          </Button>
          {!isBlocked && (isReactivating || (!isChecking && checkResult !== null)) && (
            <Button
              type="button"
              variant={isReactivating ? 'primary' : 'danger'}
              disabled={isSubmitting}
              onClick={handleConfirm}
            >
              {isSubmitting
                ? 'Đang xử lý...'
                : isReactivating
                  ? 'Kích hoạt lại'
                  : hasDraftWarning
                    ? 'Xác nhận ngừng hợp tác & hủy PO nháp'
                    : 'Xác nhận ngừng hợp tác'}
            </Button>
          )}
        </div>
      </div>
    </ManagementDialog>
  )
}
