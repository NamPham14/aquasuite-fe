import { useId, useRef, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { ManagementDialog, ManagementForm, ManagementFormField, managementFieldClass } from '../../../shared/ui/ManagementDialog'
import { useAdjustInventoryMutation } from '../api/inventoryApi'
import { getStockAdjustment } from '../schemas/stockAdjustment.ts'
import type { InventoryListItem } from '../types/inventory.types'

export function InventoryAdjustmentDialog({ item, onClose }: { item: InventoryListItem; onClose: () => void }) {
  const [adjustInventory, { isLoading }] = useAdjustInventoryMutation()
  const [direction, setDirection] = useState<'decrease' | 'increase'>('decrease')
  const [quantity, setQuantity] = useState('')
  const [reason, setReason] = useState('')
  const [submitError, setSubmitError] = useState('')
  const submitting = useRef(false)
  const id = useId()

  const adjustment = getStockAdjustment(direction, quantity, item.onHandQty, item.reservedQty)
  const reasonText = reason.trim()
  const ready = adjustment.ok && reasonText.length > 0 && reasonText.length <= 500

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ready || !adjustment.ok || submitting.current) return
    submitting.current = true
    setSubmitError('')
    try {
      await adjustInventory({ variantId: item.variantId, deltaQty: adjustment.deltaQty, reason: reasonText }).unwrap()
      toast.success('Đã điều chỉnh tồn và ghi vào thẻ kho.')
      onClose()
    } catch (err) {
      const data = (err as { data?: { message?: unknown } } | null)?.data
      setSubmitError(typeof data?.message === 'string' && data.message
        ? data.message
        : 'Không xác nhận được kết quả. Kiểm tra thẻ kho trước khi thử lại.')
    } finally {
      submitting.current = false
    }
  }

  return (
    <ManagementDialog title={'Điều chỉnh tồn – ' + (item.sku ?? item.productName ?? 'SKU')} onClose={onClose} closeDisabled={isLoading}>
      <ManagementForm onSubmit={onSubmit} onClose={onClose} submitDisabled={!ready || isLoading}
        closeDisabled={isLoading} submitLoading={isLoading} submitLabel="Lưu điều chỉnh">
        <p className="text-sm text-aqs-ink-muted">
          Tồn thực tế: <strong>{item.onHandQty}</strong> {item.unit ?? ''}. Đang giữ: <strong>{item.reservedQty}</strong> {item.unit ?? ''}.
        </p>
        <ManagementFormField id={id + '-direction'} label="Loại điều chỉnh">
          <select id={id + '-direction'} className={managementFieldClass} value={direction} disabled={isLoading}
            onChange={(event) => setDirection(event.target.value === 'increase' ? 'increase' : 'decrease')}>
            <option value="decrease">Giảm tồn</option>
            <option value="increase">Tăng tồn</option>
          </select>
        </ManagementFormField>
        <ManagementFormField id={id + '-quantity'} label="Số lượng chênh lệch"
          hint="Ví dụ: loại 1 bộ hàng hỏng thì chọn Giảm tồn và nhập 1."
          error={quantity && !adjustment.ok ? adjustment.error : undefined}>
          <input id={id + '-quantity'} inputMode="decimal" className={managementFieldClass}
            value={quantity} onChange={(event) => setQuantity(event.target.value)} disabled={isLoading} required
            aria-invalid={Boolean(quantity && !adjustment.ok)} />
        </ManagementFormField>
        <ManagementFormField id={id + '-reason'} label="Lý do (bắt buộc)">
          <textarea id={id + '-reason'} className={managementFieldClass} value={reason} maxLength={500}
            rows={3} placeholder="Ví dụ: Loại 1 bộ bị hỏng khỏi kho bán" disabled={isLoading} required
            onChange={(event) => setReason(event.target.value)} />
        </ManagementFormField>
        {adjustment.ok && (
          <div className="rounded-control bg-aqs-surface-subtle px-3 py-2 text-sm" aria-live="polite">
            Tồn thực tế dự kiến: <strong>{adjustment.onHandAfter}</strong> {item.unit ?? ''}.
            {adjustment.belowReserved && (
              <p className="mt-1 text-aqs-danger">Tồn sau điều chỉnh thấp hơn số đang giữ. Thao tác này không tự nhả hàng đã giữ cho đơn.</p>
            )}
          </div>
        )}
        {submitError && <p role="alert" className="text-sm text-aqs-danger">{submitError}</p>}
      </ManagementForm>
    </ManagementDialog>
  )
}
