import { z } from 'zod'

const PHONE_REGEX = /^0[35789][0-9]{8}$/

export const customerCreateSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(2, 'Tên khách hàng phải từ 2 đến 150 ký tự')
    .max(150, 'Tên khách hàng tối đa 150 ký tự'),
  phone: z
    .string()
    .trim()
    .refine((val) => val === '' || PHONE_REGEX.test(val), 'SĐT phải gồm 10 số, bắt đầu bằng 03, 05, 07, 08, 09'),
  email: z
    .string()
    .trim()
    .max(320, 'Email tối đa 320 ký tự')
    .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), 'Email không đúng định dạng'),
  customerType: z.enum(['RETAIL', 'CONTRACTOR', 'INSTALLER', 'PROJECT_CUSTOMER']),
  companyName: z.string().trim().max(255, 'Tên công ty tối đa 255 ký tự'),
  taxCode: z.string().trim().max(50, 'Mã số thuế tối đa 50 ký tự'),
  address: z.string().trim().max(500, 'Địa chỉ tối đa 500 ký tự'),
})

export const customerUpdateSchema = customerCreateSchema.extend({
  phone: z
    .string()
    .trim()
    .min(1, 'Số điện thoại không được để trống')
    .regex(PHONE_REGEX, 'SĐT phải gồm 10 số, bắt đầu bằng 03, 05, 07, 08, 09'),
})

export type CustomerFormValues = z.infer<typeof customerCreateSchema>
