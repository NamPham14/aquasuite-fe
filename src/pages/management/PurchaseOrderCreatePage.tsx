import { useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useCreatePurchaseOrderMutation } from '../../features/purchasing/api/purchaseOrderApi'
import { RestockBatch } from '../../features/purchasing/components/RestockBatch'
import { PurchaseOrderEditor } from '../../features/purchasing/components/PurchaseOrderEditor'
import { parsePrefillVariantIds } from '../../features/purchasing/lib/poAutoFill'
import type { CreatePurchaseOrderRequest } from '../../features/purchasing/types/purchaseOrder.types'

interface CreatePoLocationState {
  restock?: boolean
  supplierId?: string
  quantityOverrides?: Record<string, number>
}

export function PurchaseOrderCreatePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [createPurchaseOrder] = useCreatePurchaseOrderMutation()
  const [isSubmitting, setIsSubmitting] = useState(false)

  const locationState = (location.state as CreatePoLocationState | null) ?? null

  const prefillVariantIds = useMemo(
    () => parsePrefillVariantIds(searchParams),
    [searchParams]
  )

  const prefillSupplierId =
    locationState?.supplierId || searchParams.get('supplierId') || undefined

  if (locationState?.restock && locationState.quantityOverrides) {
    const items = Object.entries(locationState.quantityOverrides).map(([variantId, quantity]) => ({ variantId, quantity }))
    return <RestockBatch key={location.key} items={items} />
  }

  const handleSubmit = async (data: CreatePurchaseOrderRequest) => {
    setIsSubmitting(true)
    try {
      const result = await createPurchaseOrder(data).unwrap()
      toast.success(`Đã tạo thành công đơn mua hàng ${result.poCode}!`)
      navigate(`/app/purchase-orders/${result.purchaseOrderId}`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Có lỗi xảy ra khi tạo đơn mua hàng')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="pb-12">
      <PurchaseOrderEditor
        mode="create"
        prefillVariantIds={prefillVariantIds}
        prefillSupplierId={prefillSupplierId}
        prefillQuantityOverrides={locationState?.quantityOverrides}
        isSubmitting={isSubmitting}
        onSubmitCreate={handleSubmit}
      />
    </div>
  )
}
