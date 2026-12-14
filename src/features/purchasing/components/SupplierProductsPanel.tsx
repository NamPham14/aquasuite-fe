import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Edit3, Package, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '../../../shared/ui/Button'
import { CodeChip, Notice } from '../../../shared/ui/Badge'
import {
  ManagementDialog,
  ManagementForm,
  ManagementFormField,
  managementFieldClass,
} from '../../../shared/ui/ManagementDialog'
import { ManagementPanel } from '../../../shared/ui/ManagementPage'
import { OPERATIONAL_TOAST_CLASS } from '../../../shared/ui/FeedbackStates'
import { normalizeApiError } from '../../../shared/api/apiError'
import { formatVnd } from '../../../shared/lib/money'
import {
  useGetSupplierProductOptionsQuery,
  useRemoveSupplierProductMutation,
  useUpsertSupplierProductMutation,
} from '../api/supplierApi'
import { supplierProductSchema, type SupplierProductFormValues } from '../schemas/supplier.schema'
import type { SupplierProductResponse } from '../types/supplier.types'

interface SupplierProductsPanelProps {
  supplierId: string
  products: SupplierProductResponse[]
  canManage: boolean
}

export function SupplierProductsPanel({
  supplierId,
  products,
  canManage,
}: SupplierProductsPanelProps) {
  const { data: productOptions = [] } = useGetSupplierProductOptionsQuery(undefined, { skip: !canManage })
  const [upsertProduct, { isLoading: isSaving }] = useUpsertSupplierProductMutation()
  const [removeProduct, { isLoading: isRemoving }] = useRemoveSupplierProductMutation()

  const [editingItem, setEditingItem] = useState<SupplierProductResponse | null>(null)
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [removingTarget, setRemovingTarget] = useState<SupplierProductResponse | null>(null)
  const [serverError, setServerError] = useState('')

  const existingIds = new Set(products.map((p) => p.productId))
  const availableOptions = editingItem
    ? productOptions
    : productOptions.filter((opt) => !existingIds.has(opt.productId))

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SupplierProductFormValues>({
    resolver: zodResolver(supplierProductSchema),
    defaultValues: {
      productId: '',
      supplierSku: '',
      lastSupplyPrice: '',
    },
  })

  function openAdd() {
    setEditingItem(null)
    setServerError('')
    reset({ productId: '', supplierSku: '', lastSupplyPrice: '' })
    setIsAddOpen(true)
  }

  function openEdit(item: SupplierProductResponse) {
    setEditingItem(item)
    setServerError('')
    reset({
      productId: item.productId,
      supplierSku: item.supplierSku ?? '',
      lastSupplyPrice: item.lastSupplyPrice != null ? String(item.lastSupplyPrice) : '',
    })
    setIsAddOpen(true)
  }

  const onSubmit = handleSubmit(async (values) => {
    setServerError('')
    try {
      const priceStr = values.lastSupplyPrice?.trim() ?? ''
      await upsertProduct({
        id: supplierId,
        body: {
          productId: values.productId,
          supplierSku: values.supplierSku?.trim() || undefined,
          lastSupplyPrice: priceStr !== '' ? Number(priceStr) : null,
        },
      }).unwrap()
      toast.success(
        editingItem ? 'Đã cập nhật thông tin sản phẩm cung ứng.' : 'Đã thêm sản phẩm cung ứng cho nhà cung cấp.',
        { className: OPERATIONAL_TOAST_CLASS },
      )
      setIsAddOpen(false)
    } catch (err) {
      setServerError(normalizeApiError(err).message || 'Không thể lưu sản phẩm cung ứng.')
    }
  })

  async function confirmRemove() {
    if (!removingTarget) return
    try {
      await removeProduct({ id: supplierId, productId: removingTarget.productId }).unwrap()
      toast.success(`Đã gỡ sản phẩm ${removingTarget.productName ?? removingTarget.productCode ?? ''} khỏi nhà cung cấp.`, {
        className: OPERATIONAL_TOAST_CLASS,
      })
      setRemovingTarget(null)
    } catch (err) {
      toast.error(normalizeApiError(err).message || 'Không thể gỡ sản phẩm khỏi nhà cung cấp.')
    }
  }

  return (
    <ManagementPanel
      headingId="supplier-products-heading"
      title={`Sản phẩm cung ứng (${products.length})`}
      description="Danh sách dòng sản phẩm và đơn giá nhập gần nhất dùng để gợi ý khi tạo Đơn mua hàng (PO)."
      headerActions={
        canManage ? (
          <Button type="button" size="sm" onClick={openAdd}>
            <Plus className="h-4 w-4" />
            <span>Thêm sản phẩm cung ứng</span>
          </Button>
        ) : undefined
      }
    >
      {products.length === 0 ? (
        <div className="px-6 py-12 text-center text-sm text-aqs-ink-muted">
          <Package className="mx-auto mb-2 h-8 w-8 text-aqs-ink-faint" />
          <p>Chưa có sản phẩm nào được gắn với nhà cung cấp này.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-aqs-border bg-aqs-surface-subtle text-xs font-semibold uppercase tracking-wider text-aqs-ink-muted">
              <tr>
                <th className="px-4 py-3">Mã SP</th>
                <th className="px-4 py-3">Tên sản phẩm</th>
                <th className="px-4 py-3">Mã SKU bên NCC</th>
                <th className="px-4 py-3 text-right">Giá nhập gần nhất</th>
                {canManage && <th className="px-4 py-3 text-right">Thao tác</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-aqs-border">
              {products.map((item) => (
                <tr key={item.productId} className="hover:bg-aqs-surface-subtle/50">
                  <td className="px-4 py-3">
                    <CodeChip>{item.productCode || '—'}</CodeChip>
                  </td>
                  <td className="px-4 py-3 font-medium text-aqs-ink">
                    {item.productName || item.productId}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-aqs-ink-muted">
                    {item.supplierSku || '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-aqs-ink">
                    {item.lastSupplyPrice != null ? formatVnd(item.lastSupplyPrice) : 'Chưa có'}
                  </td>
                  {canManage && (
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <Button type="button" size="sm" variant="secondary" onClick={() => openEdit(item)}>
                          <Edit3 className="h-3.5 w-3.5" />
                          <span>Sửa</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          disabled={isRemoving}
                          onClick={() => setRemovingTarget(item)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Gỡ</span>
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {isAddOpen && (
        <ManagementDialog
          title={editingItem ? 'Cập nhật sản phẩm cung ứng' : 'Gắn sản phẩm cho nhà cung cấp'}
          onClose={() => setIsAddOpen(false)}
          closeDisabled={isSaving}
        >
          <ManagementForm
            onSubmit={onSubmit}
            onClose={() => setIsAddOpen(false)}
            submitDisabled={isSaving}
            closeDisabled={isSaving}
            submitLabel={isSaving ? 'Đang lưu...' : 'Lưu sản phẩm'}
          >
            {serverError && <Notice tone="danger">{serverError}</Notice>}

            <ManagementFormField
              id="supplier-product-id"
              label="Sản phẩm *"
              error={errors.productId?.message}
            >
              <select
                id="supplier-product-id"
                className={managementFieldClass}
                disabled={Boolean(editingItem) || isSaving}
                aria-invalid={!!errors.productId}
                {...register('productId')}
              >
                <option value="">-- Chọn sản phẩm --</option>
                {editingItem && (
                  <option value={editingItem.productId}>
                    {editingItem.productCode} — {editingItem.productName}
                  </option>
                )}
                {!editingItem &&
                  availableOptions.map((opt) => (
                    <option key={opt.productId} value={opt.productId}>
                      {opt.productCode} — {opt.productName}
                    </option>
                  ))}
              </select>
            </ManagementFormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <ManagementFormField
                id="supplier-product-sku"
                label="Mã SKU bên NCC"
                error={errors.supplierSku?.message}
              >
                <input
                  id="supplier-product-sku"
                  className={managementFieldClass}
                  disabled={isSaving}
                  maxLength={100}
                  placeholder="Ví dụ: SUP-INAX-01"
                  {...register('supplierSku')}
                />
              </ManagementFormField>

              <ManagementFormField
                id="supplier-product-price"
                label="Giá nhập gần nhất (VNĐ)"
                error={errors.lastSupplyPrice?.message}
              >
                <input
                  id="supplier-product-price"
                  type="number"
                  min="0"
                  step="1000"
                  className={managementFieldClass}
                  disabled={isSaving}
                  placeholder="0"
                  {...register('lastSupplyPrice')}
                />
              </ManagementFormField>
            </div>
          </ManagementForm>
        </ManagementDialog>
      )}

      {removingTarget && (
        <ManagementDialog
          title="Gỡ sản phẩm khỏi nhà cung cấp"
          onClose={() => setRemovingTarget(null)}
          closeDisabled={isRemoving}
        >
          <div className="space-y-4 px-5 py-5 sm:px-6">
            <p className="text-sm text-aqs-ink">
              Bạn có chắc chắn muốn gỡ sản phẩm{' '}
              <strong>{removingTarget.productName ?? removingTarget.productCode}</strong> khỏi danh mục cung ứng của nhà
              cung cấp này? (Không ảnh hưởng tới các PO đã tạo trước đó.)
            </p>
            <div className="flex justify-end gap-2.5 border-t border-aqs-border pt-4">
              <Button type="button" variant="secondary" disabled={isRemoving} onClick={() => setRemovingTarget(null)}>
                Hủy
              </Button>
              <Button type="button" variant="danger" disabled={isRemoving} onClick={confirmRemove}>
                {isRemoving ? 'Đang gỡ...' : 'Xác nhận gỡ'}
              </Button>
            </div>
          </div>
        </ManagementDialog>
      )}
    </ManagementPanel>
  )
}
