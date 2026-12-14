import { z } from 'zod'

export const supplierFormSchema = z.object({
  supplierCode: z
    .string()
    .trim()
    .min(1, 'Mã nhà cung cấp không được để trống')
    .max(50, 'Mã nhà cung cấp tối đa 50 ký tự'),
  supplierName: z
    .string()
    .trim()
    .min(1, 'Tên nhà cung cấp không được để trống')
    .max(255, 'Tên nhà cung cấp tối đa 255 ký tự'),
  contactName: z.string().trim().max(150, 'Tên người liên hệ tối đa 150 ký tự'),
  phone: z.string().trim().max(30, 'Số điện thoại tối đa 30 ký tự'),
  email: z
    .string()
    .trim()
    .max(150, 'Email tối đa 150 ký tự')
    .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), 'Email không đúng định dạng'),
  taxCode: z.string().trim().max(50, 'Mã số thuế tối đa 50 ký tự'),
  address: z.string().trim().max(2000, 'Địa chỉ tối đa 2000 ký tự'),
})

export type SupplierFormValues = z.infer<typeof supplierFormSchema>

export const supplierProductSchema = z.object({
  productId: z.string().trim().min(1, 'Vui lòng chọn sản phẩm'),
  supplierSku: z.string().trim().max(100, 'Mã SKU bên NCC tối đa 100 ký tự'),
  lastSupplyPrice: z
    .string()
    .trim()
    .refine((val) => val === '' || (!Number.isNaN(Number(val)) && Number(val) >= 0), 'Giá nhập phải lớn hơn hoặc bằng 0'),
})

export type SupplierProductFormValues = z.infer<typeof supplierProductSchema>
