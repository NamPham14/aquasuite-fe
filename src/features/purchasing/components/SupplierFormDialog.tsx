import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  ManagementDialog,
  ManagementForm,
  ManagementFormField,
  managementFieldClass,
} from '../../../shared/ui/ManagementDialog'
import { Notice } from '../../../shared/ui/Badge'
import { normalizeApiError } from '../../../shared/api/apiError'
import { OPERATIONAL_TOAST_CLASS } from '../../../shared/ui/FeedbackStates'
import { useCreateSupplierMutation, useUpdateSupplierMutation } from '../api/supplierApi'
import { supplierFormSchema, type SupplierFormValues } from '../schemas/supplier.schema'
import type { SupplierDetailResponse, SupplierListItemResponse } from '../types/supplier.types'

interface SupplierFormDialogProps {
  mode: 'create' | 'edit'
  supplier?: SupplierListItemResponse | SupplierDetailResponse | null
  onClose: () => void
  onSaved?: (saved: SupplierDetailResponse) => void
}

export function SupplierFormDialog({ mode, supplier, onClose, onSaved }: SupplierFormDialogProps) {
  const [createSupplier, { isLoading: isCreating }] = useCreateSupplierMutation()
  const [updateSupplier, { isLoading: isUpdating }] = useUpdateSupplierMutation()
  const isSubmitting = isCreating || isUpdating
  const [serverError, setServerError] = useState('')

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SupplierFormValues>({
    resolver: zodResolver(supplierFormSchema),
    defaultValues: {
      supplierCode: supplier?.supplierCode ?? '',
      supplierName: supplier?.supplierName ?? '',
      contactName: supplier?.contactName ?? '',
      phone: supplier?.phone ?? '',
      email: supplier?.email ?? '',
      taxCode: supplier?.taxCode ?? '',
      address: supplier?.address ?? '',
    },
  })

  useEffect(() => {
    reset({
      supplierCode: supplier?.supplierCode ?? '',
      supplierName: supplier?.supplierName ?? '',
      contactName: supplier?.contactName ?? '',
      phone: supplier?.phone ?? '',
      email: supplier?.email ?? '',
      taxCode: supplier?.taxCode ?? '',
      address: supplier?.address ?? '',
    })
    setServerError('')
  }, [supplier, mode, reset])

  const onSubmit = handleSubmit(async (values) => {
    setServerError('')
    try {
      if (mode === 'create') {
        const res = await createSupplier({
          supplierCode: values.supplierCode.trim().toUpperCase(),
          supplierName: values.supplierName.trim(),
          contactName: values.contactName?.trim() || undefined,
          phone: values.phone?.trim() || undefined,
          email: values.email?.trim() || undefined,
          taxCode: values.taxCode?.trim() || undefined,
          address: values.address?.trim() || undefined,
        }).unwrap()
        toast.success(`Đã tạo nhà cung cấp ${res.supplierCode}.`, { className: OPERATIONAL_TOAST_CLASS })
        onSaved?.(res)
        onClose()
      } else if (supplier) {
        const res = await updateSupplier({
          id: supplier.supplierId,
          body: {
            supplierName: values.supplierName.trim(),
            contactName: values.contactName?.trim() || undefined,
            phone: values.phone?.trim() || undefined,
            email: values.email?.trim() || undefined,
            taxCode: values.taxCode?.trim() || undefined,
            address: values.address?.trim() || undefined,
          },
        }).unwrap()
        toast.success(`Đã cập nhật nhà cung cấp ${res.supplierCode}.`, { className: OPERATIONAL_TOAST_CLASS })
        onSaved?.(res)
        onClose()
      }
    } catch (err) {
      setServerError(normalizeApiError(err).message || 'Không thể lưu thông tin nhà cung cấp.')
    }
  })

  return (
    <ManagementDialog
      title={mode === 'create' ? 'Thêm nhà cung cấp mới' : `Chỉnh sửa nhà cung cấp ${supplier?.supplierCode ?? ''}`}
      onClose={onClose}
      closeDisabled={isSubmitting}
    >
      <ManagementForm
        onSubmit={onSubmit}
        onClose={onClose}
        submitDisabled={isSubmitting}
        closeDisabled={isSubmitting}
        submitLabel={isSubmitting ? 'Đang lưu...' : mode === 'create' ? 'Tạo nhà cung cấp' : 'Lưu thay đổi'}
      >
        {serverError && <Notice tone="danger">{serverError}</Notice>}

        <div className="grid gap-4 sm:grid-cols-2">
          <ManagementFormField
            id="supplier-code"
            label="Mã nhà cung cấp *"
            error={errors.supplierCode?.message}
            hint={mode === 'create' ? 'Ví dụ: SUP-TOTO-03. Tự động viết hoa.' : 'Mã định danh không thể thay đổi.'}
          >
            <input
              id="supplier-code"
              className={managementFieldClass}
              disabled={mode !== 'create' || isSubmitting}
              maxLength={50}
              autoComplete="off"
              aria-invalid={!!errors.supplierCode}
              {...register('supplierCode')}
            />
          </ManagementFormField>

          <ManagementFormField
            id="supplier-name"
            label="Tên nhà cung cấp *"
            error={errors.supplierName?.message}
          >
            <input
              id="supplier-name"
              className={managementFieldClass}
              disabled={isSubmitting}
              maxLength={255}
              aria-invalid={!!errors.supplierName}
              {...register('supplierName')}
            />
          </ManagementFormField>

          <ManagementFormField
            id="supplier-contact"
            label="Người liên hệ"
            error={errors.contactName?.message}
          >
            <input
              id="supplier-contact"
              className={managementFieldClass}
              disabled={isSubmitting}
              maxLength={150}
              aria-invalid={!!errors.contactName}
              {...register('contactName')}
            />
          </ManagementFormField>

          <ManagementFormField
            id="supplier-phone"
            label="Số điện thoại"
            error={errors.phone?.message}
          >
            <input
              id="supplier-phone"
              className={managementFieldClass}
              disabled={isSubmitting}
              maxLength={30}
              aria-invalid={!!errors.phone}
              {...register('phone')}
            />
          </ManagementFormField>

          <ManagementFormField
            id="supplier-email"
            label="Email"
            error={errors.email?.message}
          >
            <input
              id="supplier-email"
              type="email"
              className={managementFieldClass}
              disabled={isSubmitting}
              maxLength={150}
              aria-invalid={!!errors.email}
              {...register('email')}
            />
          </ManagementFormField>

          <ManagementFormField
            id="supplier-tax"
            label="Mã số thuế"
            error={errors.taxCode?.message}
          >
            <input
              id="supplier-tax"
              className={managementFieldClass}
              disabled={isSubmitting}
              maxLength={50}
              aria-invalid={!!errors.taxCode}
              {...register('taxCode')}
            />
          </ManagementFormField>
        </div>

        <ManagementFormField
          id="supplier-address"
          label="Địa chỉ"
          error={errors.address?.message}
        >
          <textarea
            id="supplier-address"
            rows={3}
            className={managementFieldClass}
            disabled={isSubmitting}
            maxLength={2000}
            aria-invalid={!!errors.address}
            {...register('address')}
          />
        </ManagementFormField>
      </ManagementForm>
    </ManagementDialog>
  )
}
