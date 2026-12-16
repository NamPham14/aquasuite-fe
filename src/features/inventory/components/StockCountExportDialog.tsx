import { useId, useState, type FormEvent } from 'react'
import { normalizeApiError } from '../../../shared/api'
import { Notice } from '../../../shared/ui/Badge'
import { ManagementDialog, ManagementForm } from '../../../shared/ui/ManagementDialog'
import { triggerBlobDownload } from '../api/goodsReceiptApi'
import { useExportStockCountMutation } from '../api/inventoryApi'
import type { InventoryFilterParams } from '../types/inventory.types'

export function StockCountExportDialog({
  filters,
  onClose,
}: {
  filters: Pick<InventoryFilterParams, 'keyword' | 'status' | 'lowStockOnly'>
  onClose: () => void
}) {
  const descriptionId = useId()
  const blindCountHintId = useId()
  const [blindCount, setBlindCount] = useState(false)
  const [exportStockCount, { isLoading, error }] = useExportStockCountMutation()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isLoading) return

    const result = await exportStockCount({ ...filters, blindCount })
    if (result.data) {
      triggerBlobDownload(result.data.blobUrl, result.data.filename)
      onClose()
    }
  }

  return (
    <ManagementDialog
      title="Xuất phiếu kiểm kê"
      descriptionId={descriptionId}
      closeDisabled={isLoading}
      onClose={onClose}
    >
      <ManagementForm
        onSubmit={handleSubmit}
        onClose={onClose}
        closeDisabled={isLoading}
        submitLoading={isLoading}
        submitLabel={isLoading ? 'Đang xuất…' : 'Tải tệp Excel'}
      >
        <p id={descriptionId} className="text-sm text-aqs-ink-muted">
          Tệp Excel gồm tất cả SKU khớp từ khóa, trạng thái và bộ lọc tồn thấp.
        </p>
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={blindCount}
            onChange={(event) => setBlindCount(event.target.checked)}
            disabled={isLoading}
            aria-describedby={blindCountHintId}
            className="mt-0.5 size-4 accent-aqs-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqs-focus"
          />
          <span>
            <span className="block font-semibold">Kiểm kê mù</span>
            <span id={blindCountHintId} className="block text-aqs-ink-muted">
              Ẩn tồn hệ thống, số lượng đang giữ và chênh lệch trong tệp Excel.
            </span>
          </span>
        </label>
        {error && (
          <Notice tone="danger" role="alert" title="Không thể xuất phiếu kiểm kê">
            {normalizeApiError(error).message}
          </Notice>
        )}
      </ManagementForm>
    </ManagementDialog>
  )
}
