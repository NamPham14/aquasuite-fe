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
import { OPERATIONAL_TOAST_CLASS } from '../../../shared/ui/FeedbackStates'
import { normalizeApiError } from '../../../shared/api/apiError'
import {
  useCreateManagedCustomerMutation,
  useUpdateManagedCustomerMutation,
} from '../api/customerManagementApi'
import {
  customerCreateSchema,
  customerUpdateSchema,
  type CustomerFormValues,
} from '../schemas/customerManagement.schema'
import type { ManagedCustomerResponse } from '../types/customerManagement.types'

interface CustomerFormDialogProps {
  mode: 'create' | 'edit'
  customer?: ManagedCustomerResponse | null
  onClose: () => void
  onSaved?: (saved: ManagedCustomerResponse) => void
}

export function CustomerFormDialog({ mode, customer, onClose, onSaved }: CustomerFormDialogProps) {
  const [createCustomer, { isLoading: isCreating }] = useCreateManagedCustomerMutation()
  const [updateCustomer, { isLoading: isUpdating }] = useUpdateManagedCustomerMutation()
  const isSubmitting = isCreating || isUpdating
  const [serverError, setServerError] = useState('')

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(mode === 'create' ? customerCreateSchema : customerUpdateSchema),
    defaultValues: {
      customerName: customer?.customerName ?? '',
      phone: customer?.phone ?? '',
      email: customer?.email ?? '',
      customerType: customer?.customerType ?? 'RETAIL',
      companyName: customer?.companyName ?? '',
      taxCode: customer?.taxCode ?? '',
      address: customer?.address ?? '',
    },
  })

  useEffect(() => {
    reset({
      customerName: customer?.customerName ?? '',
      phone: customer?.phone ?? '',
      email: customer?.email ?? '',
      customerType: customer?.customerType ?? 'RETAIL',
      companyName: customer?.companyName ?? '',
      taxCode: customer?.taxCode ?? '',
      address: customer?.address ?? '',
    })
    setServerError('')
  }, [customer, mode, reset])

  const onSubmit = handleSubmit(async (values) => {
    setServerError('')
    try {
      if (mode === 'create') {
        const res = await createCustomer({
          customerName: values.customerName.trim(),
          phone: values.phone.trim() || undefined,
          email: values.email.trim() || undefined,
          customerType: values.customerType,
          companyName: values.companyName.trim() || undefined,
          taxCode: values.taxCode.trim() || undefined,
          address: values.address.trim() || undefined,
        }).unwrap()
        toast.success(`Đã tạo khách hàng ${res.customerName} (${res.customerCode}).`, {
          className: OPERATIONAL_TOAST_CLASS,
        })
        onSaved?.(res)
        onClose()
      } else if (customer) {
        const res = await updateCustomer({
          id: customer.customerId,
          body: {
            customerName: values.customerName.trim(),
            phone: values.phone.trim(),
            email: values.email.trim() || undefined,
            customerType: values.customerType,
            companyName: values.companyName.trim() || undefined,
            taxCode: values.taxCode.trim() || undefined,
            address: values.address.trim() || undefined,
          },
        }).unwrap()
        toast.success(`Đã cập nhật hồ sơ khách hàng ${res.customerCode}.`, {
          className: OPERATIONAL_TOAST_CLASS,
        })
        onSaved?.(res)
        onClose()
      }
    } catch (err) {
      setServerError(normalizeApiError(err).message || 'Không thể lưu thông tin khách hàng.')
    }
  })

  return (
    <ManagementDialog
      title={mode === 'create' ? 'Thêm khách hàng mới' : `Chỉnh sửa khách hàng ${customer?.customerCode ?? ''}`}
      onClose={onClose}
      closeDisabled={isSubmitting}
    >
      <ManagementForm
        onSubmit={onSubmit}
        onClose={onClose}
        submitDisabled={isSubmitting}
        closeDisabled={isSubmitting}
        submitLabel={isSubmitting ? 'Đang lưu...' : mode === 'create' ? 'Tạo khách hàng' : 'Lưu thay đổi'}
      >
        {serverError && <Notice tone="danger">{serverError}</Notice>}

        <div className="grid gap-4 sm:grid-cols-2">
          <ManagementFormField
            id="cus-name"
            label="Tên khách hàng *"
            error={errors.customerName?.message}
          >
            <input
              id="cus-name"
              className={managementFieldClass}
              disabled={isSubmitting}
              maxLength={150}
              aria-invalid={!!errors.customerName}
              {...register('customerName')}
            />
          </ManagementFormField>

          <ManagementFormField
            id="cus-phone"
            label={mode === 'create' ? 'Số điện thoại' : 'Số điện thoại *'}
            error={errors.phone?.message}
          >
            <input
              id="cus-phone"
              className={managementFieldClass}
              disabled={isSubmitting}
              maxLength={32}
              placeholder="09xxxxxxxx"
              aria-invalid={!!errors.phone}
              {...register('phone')}
            />
          </ManagementFormField>

          <ManagementFormField
            id="cus-type"
            label="Nhóm khách hàng *"
            error={errors.customerType?.message}
          >
            <select
              id="cus-type"
              className={managementFieldClass}
              disabled={isSubmitting}
              aria-invalid={!!errors.customerType}
              {...register('customerType')}
            >
              <option value="RETAIL">Khách lẻ</option>
              <option value="CONTRACTOR">Nhà thầu</option>
              <option value="INSTALLER">Thợ lắp đặt</option>
              <option value="PROJECT_CUSTOMER">Khách dự án</option>
            </select>
          </ManagementFormField>

          <ManagementFormField
            id="cus-email"
            label="Email"
            error={errors.email?.message}
          >
            <input
              id="cus-email"
              type="email"
              className={managementFieldClass}
              disabled={isSubmitting}
              maxLength={320}
              aria-invalid={!!errors.email}
              {...register('email')}
            />
          </ManagementFormField>

          <ManagementFormField
            id="cus-company"
            label="Tên công ty / Đơn vị"
            error={errors.companyName?.message}
          >
            <input
              id="cus-company"
              className={managementFieldClass}
              disabled={isSubmitting}
              maxLength={255}
              aria-invalid={!!errors.companyName}
              {...register('companyName')}
            />
          </ManagementFormField>

          <ManagementFormField
            id="cus-tax"
            label="Mã số thuế"
            error={errors.taxCode?.message}
          >
            <input
              id="cus-tax"
              className={managementFieldClass}
              disabled={isSubmitting}
              maxLength={50}
              aria-invalid={!!errors.taxCode}
              {...register('taxCode')}
            />
          </ManagementFormField>
        </div>

        <ManagementFormField
          id="cus-address"
          label="Địa chỉ"
          error={errors.address?.message}
        >
          <textarea
            id="cus-address"
            rows={2}
            className={managementFieldClass}
            disabled={isSubmitting}
            maxLength={500}
            aria-invalid={!!errors.address}
            {...register('address')}
          />
        </ManagementFormField>
      </ManagementForm>
    </ManagementDialog>
  )
}
