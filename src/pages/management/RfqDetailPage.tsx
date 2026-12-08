import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Copy, FilePlus2, Send, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import {
  ManagementPageHeader,
  ManagementPageShell,
  ManagementPanel,
} from '../../shared/ui/ManagementPage'
import { CodeChip, Notice } from '../../shared/ui/Badge'
import { Button } from '../../shared/ui/Button'
import { useAuth } from '../../features/iam/hooks/useAuth'
import {
  useCancelRfqMutation,
  useCloseRfqMutation,
  useGetRfqDetailQuery,
  useMarkRfqSentMutation,
  useUpdateRfqMutation,
} from '../../features/purchasing/api/rfqApi'
import { RfqStatusBadge } from '../../features/purchasing/components/RfqStatusBadge'

export function RfqDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()

  const upperRoles = (user?.roles ?? []).map((r) => r.toUpperCase())
  const canManageCostAndClose = upperRoles.some(
    (r) =>
      r === 'SHOP_OWNER' ||
      r === 'ROLE_SHOP_OWNER' ||
      r === 'ACCOUNTANT' ||
      r === 'ROLE_ACCOUNTANT',
  )

  const { data: rfq, isLoading, isError } = useGetRfqDetailQuery(id ?? '', { skip: !id })
  const [markSent, { isLoading: isMarkingSent }] = useMarkRfqSentMutation()
  const [closeRfq, { isLoading: isClosing }] = useCloseRfqMutation()
  const [cancelRfq, { isLoading: isCancelling }] = useCancelRfqMutation()
  const [updateRfq, { isLoading: isUpdating }] = useUpdateRfqMutation()

  const [editedMessage, setEditedMessage] = useState<string | null>(null)
  const [qtyEdits, setQtyEdits] = useState<Record<string, number>>({})

  if (isLoading) {
    return (
      <ManagementPageShell>
        <div className="p-8 text-center text-sm text-aqs-ink-muted">Đang tải chi tiết RFQ...</div>
      </ManagementPageShell>
    )
  }

  if (isError || !rfq) {
    return (
      <ManagementPageShell>
        <Notice tone="danger" title="Không tìm thấy Yêu cầu báo giá">
          Yêu cầu báo giá không tồn tại hoặc đã bị xóa.
        </Notice>
        <div className="mt-4">
          <Link to="/app/rfqs" className="text-sm font-semibold text-aqs-accent-hover hover:underline">
            ← Quay lại danh sách RFQ
          </Link>
        </div>
      </ManagementPageShell>
    )
  }

  const currentMessage = editedMessage ?? rfq.messageText
  const isDraft = rfq.status === 'DRAFT'
  const canReceiveQuotation =
    canManageCostAndClose && (rfq.status === 'SENT' || rfq.status === 'QUOTED')

  const handleCopyAndMarkSent = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(currentMessage)
      }
      await markSent({
        id: rfq.rfqId,
        messageText: currentMessage,
        version: rfq.version,
      }).unwrap()
      setEditedMessage(null)
      toast.success(`Đã copy tin nhắn Zalo và đánh dấu ${rfq.rfqCode} ĐÃ GỬI!`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể đánh dấu đã gửi')
    }
  }

  const handleSaveDraft = async () => {
    try {
      await updateRfq({
        id: rfq.rfqId,
        body: {
          version: rfq.version,
          note: rfq.note ?? undefined,
          messageText: currentMessage,
          items: rfq.items.map((it) => ({
            variantId: it.variantId,
            quantity: qtyEdits[it.rfqItemId] ?? it.quantity,
            note: it.note ?? undefined,
          })),
        },
      }).unwrap()
      setEditedMessage(null)
      setQtyEdits({})
      toast.success('Đã cập nhật bản nháp RFQ!')
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể cập nhật RFQ')
    }
  }

  const handleCloseRfq = async () => {
    try {
      await closeRfq({ id: rfq.rfqId, version: rfq.version }).unwrap()
      toast.success(`Đã đóng ${rfq.rfqCode}.`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể đóng RFQ')
    }
  }

  const handleCancelRfq = async () => {
    try {
      await cancelRfq({ id: rfq.rfqId, version: rfq.version }).unwrap()
      toast.success(`Đã hủy ${rfq.rfqCode}.`)
    } catch (err: any) {
      toast.error(err?.data?.message || err?.message || 'Không thể hủy RFQ')
    }
  }

  return (
    <ManagementPageShell>
      <ManagementPageHeader
        title={`Yêu cầu báo giá ${rfq.rfqCode}`}
        description={`Nhà cung cấp: ${rfq.supplierName || '—'} ${rfq.supplierPhone ? `· SĐT/Zalo: ${rfq.supplierPhone}` : ''}`}
        group="Kho & Mua hàng"
        breadcrumb={rfq.rfqCode}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => navigate('/app/rfqs')}>
              Danh sách RFQ
            </Button>
            {canReceiveQuotation && (
              <Button
                variant="primary"
                icon={<FilePlus2 className="h-4 w-4" />}
                onClick={() => navigate(`/app/supplier-quotations/new?rfqId=${rfq.rfqId}`)}
              >
                Nhập báo giá NCC từ RFQ này
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ManagementPanel
          headingId="rfq-items-heading"
          title="Danh sách sản phẩm yêu cầu báo giá"
          description="Nhân viên bán hàng và chủ cửa hàng đều thấy số lượng, không chứa thông tin giá nhập."
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-aqs-border bg-aqs-surface-subtle/50 px-5 py-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-aqs-ink-muted">Trạng thái:</span>
              <RfqStatusBadge status={rfq.status} />
            </div>
            <div className="text-aqs-ink-muted">
              Người tạo: <strong className="text-aqs-ink">{rfq.createdByName || '—'}</strong>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-aqs-surface-subtle text-xs font-bold uppercase text-aqs-ink-muted">
                <tr>
                  <th className="px-4 py-3">STT</th>
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Tên sản phẩm</th>
                  <th className="px-4 py-3">ĐVT</th>
                  <th className="px-4 py-3 text-right">Số lượng hỏi giá</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aqs-border bg-aqs-surface">
                {rfq.items.map((it, idx) => (
                  <tr key={it.rfqItemId}>
                    <td className="px-4 py-3 text-xs text-aqs-ink-faint">{idx + 1}</td>
                    <td className="px-4 py-3">
                      <CodeChip tone="neutral">{it.sku}</CodeChip>
                    </td>
                    <td className="px-4 py-3 font-medium text-aqs-ink">{it.productName}</td>
                    <td className="px-4 py-3 text-aqs-ink-muted">{it.unit}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {isDraft ? (
                        <input
                          type="number"
                          min="0.01"
                          step="any"
                          value={qtyEdits[it.rfqItemId] ?? it.quantity}
                          onChange={(e) => {
                            const val = Number(e.target.value)
                            setQtyEdits((prev) => ({
                              ...prev,
                              [it.rfqItemId]: Number.isFinite(val) && val > 0 ? val : 1,
                            }))
                          }}
                          className="h-8 w-24 rounded-control border border-aqs-border px-2 text-right text-sm font-semibold"
                        />
                      ) : (
                        <strong className="text-aqs-ink">{it.quantity}</strong>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {rfq.note && (
            <div className="border-t border-aqs-border px-5 py-3 text-xs text-aqs-ink-muted">
              <strong>Ghi chú:</strong> {rfq.note}
            </div>
          )}
        </ManagementPanel>

        <ManagementPanel
          headingId="rfq-zalo-heading"
          title="Tin nhắn Zalo gửi Nhà cung cấp"
          description="Sao chép nhanh tin nhắn này để gửi cho NCC qua Zalo."
        >
          <div className="space-y-4 p-5">
            <textarea
              rows={9}
              readOnly={!isDraft}
              value={currentMessage}
              onChange={(e) => setEditedMessage(e.target.value)}
              className="w-full rounded-control border border-aqs-border bg-aqs-surface-subtle/30 p-3 text-sm text-aqs-ink"
            />

            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                icon={<Copy className="h-4 w-4" />}
                onClick={async () => {
                  if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    await navigator.clipboard.writeText(currentMessage)
                    toast.success('Đã sao chép tin nhắn Zalo!')
                  }
                }}
              >
                Sao chép tin nhắn
              </Button>

              {isDraft && (
                <>
                  <Button variant="secondary" disabled={isUpdating} onClick={handleSaveDraft}>
                    Lưu nháp
                  </Button>
                  <Button
                    variant="primary"
                    icon={<Send className="h-4 w-4" />}
                    disabled={isMarkingSent}
                    onClick={handleCopyAndMarkSent}
                  >
                    Sao chép &amp; Đánh dấu đã gửi
                  </Button>
                </>
              )}
            </div>

            {canManageCostAndClose && (
              <div className="flex flex-wrap gap-2 border-t border-aqs-border pt-3">
                {(rfq.status === 'SENT' || rfq.status === 'QUOTED') && (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<CheckCircle2 className="h-4 w-4" />}
                    disabled={isClosing}
                    onClick={handleCloseRfq}
                  >
                    Đóng RFQ
                  </Button>
                )}
                {rfq.status !== 'CLOSED' && rfq.status !== 'CANCELLED' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={<XCircle className="h-4 w-4 text-aqs-danger" />}
                    disabled={isCancelling}
                    onClick={handleCancelRfq}
                  >
                    Hủy RFQ
                  </Button>
                )}
              </div>
            )}
          </div>
        </ManagementPanel>
      </div>
    </ManagementPageShell>
  )
}
