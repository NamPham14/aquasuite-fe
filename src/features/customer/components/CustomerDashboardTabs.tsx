import { Link } from 'react-router-dom'
import { ExternalLink, MapPin, ShieldCheck, UserCheck, WalletCards } from 'lucide-react'
import { CodeChip, StatusBadge } from '../../../shared/ui/Badge'
import { formatDateTime, formatVnd } from '../../../shared/lib/money'
import { OrderStatusBadge } from '../../sales/components/OrderStatusBadge'
import { PaymentStatusBadge } from '../../sales/components/PaymentStatusBadge'
import { QuotationStatusBadge } from '../../sales/components/QuotationStatusBadge'
import type { QuotationStatus } from '../../sales/types/quotation.types'
import { WarrantyStatusBadge } from '../../servicedesk/components/WarrantyStatusBadge'
import { TicketStatusBadge } from '../../servicedesk/components/TicketStatusBadge'
import type { DebtStatus } from '../../finance/types/customerDebt.types'
import type { CustomerDashboardResponse } from '../types/customerManagement.types'

export type Customer360Tab = 'overview' | 'orders' | 'warranties' | 'tickets' | 'debt'

const CUSTOMER_TYPE_LABEL: Record<string, string> = {
  RETAIL: 'Khách lẻ',
  CONTRACTOR: 'Nhà thầu',
  INSTALLER: 'Thợ lắp đặt',
  PROJECT_CUSTOMER: 'Khách dự án',
}

const DEBT_STATUS_LABEL: Record<DebtStatus, string> = {
  NO_CREDIT: 'Không có tín dụng',
  WITHIN_TERM: 'Trong hạn',
  OVERDUE: 'Quá hạn',
  CREDIT_BLOCKED: 'Chặn tín dụng',
  BLACKLISTED: 'Danh sách đen',
  BLOCKED: 'Đã khóa',
  COD_REVIEW: 'Chờ đối soát COD',
}

function formatDate(val?: string | null) {
  if (!val) return '—'
  try {
    return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short' }).format(new Date(val))
  } catch {
    return val
  }
}

export function CustomerDashboardTabs({
  activeTab,
  data,
  canViewFullDebt,
}: {
  activeTab: Customer360Tab
  data: CustomerDashboardResponse
  canViewFullDebt: boolean
}) {
  const { profile } = data

  if (activeTab === 'overview') {
    return (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* CRM Profile & Linked Account */}
        <section className="space-y-4 rounded-card border border-aqs-border bg-aqs-surface p-5">
          <div className="flex items-center justify-between border-b border-aqs-border pb-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-aqs-ink">
              <UserCheck className="h-4 w-4 text-aqs-accent" />
              <span>Hồ sơ khách hàng & Tài khoản liên kết</span>
            </h2>
            <StatusBadge tone={data.hasLoginAccount ? 'positive' : 'neutral'}>
              {data.hasLoginAccount ? 'Có tài khoản đăng nhập' : 'Khách tại quầy / B2B'}
            </StatusBadge>
          </div>

          <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-aqs-ink-muted">Mã khách hàng</dt>
              <dd className="mt-1"><CodeChip>{profile.customerCode}</CodeChip></dd>
            </div>
            <div>
              <dt className="text-aqs-ink-muted">Nhóm khách hàng</dt>
              <dd className="mt-1 font-semibold text-aqs-ink">
                {CUSTOMER_TYPE_LABEL[profile.customerType] ?? profile.customerType}
              </dd>
            </div>
            <div>
              <dt className="text-aqs-ink-muted">Số điện thoại</dt>
              <dd className="mt-1 font-semibold tabular-nums text-aqs-ink">{profile.phone || '—'}</dd>
            </div>
            <div>
              <dt className="text-aqs-ink-muted">Email hồ sơ</dt>
              <dd className="mt-1 font-medium text-aqs-ink">{profile.email || '—'}</dd>
            </div>
            <div>
              <dt className="text-aqs-ink-muted">Công ty / Đơn vị</dt>
              <dd className="mt-1 font-medium text-aqs-ink">{profile.companyName || '—'}</dd>
            </div>
            <div>
              <dt className="text-aqs-ink-muted">Mã số thuế</dt>
              <dd className="mt-1 font-mono font-medium text-aqs-ink">{profile.taxCode || '—'}</dd>
            </div>
            {data.hasLoginAccount && (
              <>
                <div>
                  <dt className="text-aqs-ink-muted">Tên đăng nhập (IAM)</dt>
                  <dd className="mt-1 font-mono font-semibold text-aqs-ink">{data.linkedUsername || '—'}</dd>
                </div>
                <div>
                  <dt className="text-aqs-ink-muted">Email / Trạng thái TK</dt>
                  <dd className="mt-1 text-aqs-ink">
                    {data.linkedAccountEmail || '—'} · <strong>{data.linkedAccountStatus || '—'}</strong>
                  </dd>
                </div>
              </>
            )}
          </dl>

          <div className="rounded-control bg-aqs-surface-subtle p-3 text-xs">
            <div className="font-semibold text-aqs-ink">Địa chỉ chính & Công trình</div>
            <p className="mt-1 text-aqs-ink-muted">{profile.address || 'Chưa cập nhật địa chỉ chính.'}</p>
            {data.projects.length > 0 && (
              <p className="mt-1 text-aqs-ink-muted">
                Công trình: <span className="font-medium text-aqs-ink">{data.projects.join(' · ')}</span>
              </p>
            )}
          </div>
        </section>

        {/* Delivery Addresses */}
        <section className="space-y-4 rounded-card border border-aqs-border bg-aqs-surface p-5">
          <div className="flex items-center justify-between border-b border-aqs-border pb-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-aqs-ink">
              <MapPin className="h-4 w-4 text-aqs-accent" />
              <span>Sổ địa chỉ giao hàng ({data.deliveryAddresses.length})</span>
            </h2>
          </div>

          {data.deliveryAddresses.length === 0 ? (
            <p className="py-6 text-center text-xs text-aqs-ink-muted">
              Khách hàng chưa lưu địa chỉ giao hàng trong sổ địa chỉ.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.deliveryAddresses.map((addr) => (
                <div
                  key={addr.addressId}
                  className="rounded-control border border-aqs-border bg-aqs-surface-subtle/60 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-aqs-ink">
                      {addr.recipientName} · <span className="tabular-nums">{addr.phone}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {addr.label && <CodeChip>{addr.label}</CodeChip>}
                      {addr.isDefault && <StatusBadge tone="positive">Mặc định</StatusBadge>}
                    </div>
                  </div>
                  <p className="mt-1 text-aqs-ink-muted">
                    {addr.addressText || [addr.streetAddress, addr.ward, addr.district, addr.province].filter(Boolean).join(', ')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Orders + Recent Tickets snapshot */}
        <section className="space-y-3 rounded-card border border-aqs-border bg-aqs-surface p-5">
          <h3 className="text-sm font-bold text-aqs-ink">Đơn hàng gần nhất</h3>
          {data.orders.length === 0 ? (
            <p className="text-xs text-aqs-ink-muted">Chưa có đơn hàng nào.</p>
          ) : (
            <div className="space-y-2">
              {data.orders.slice(0, 5).map((o) => (
                <Link
                  key={o.orderId}
                  to={`/app/orders/${o.orderId}`}
                  className="flex items-center justify-between gap-2 rounded-control border border-aqs-border px-3 py-2 text-xs hover:bg-aqs-surface-subtle"
                >
                  <div>
                    <div className="font-mono font-semibold text-aqs-accent">{o.orderCode}</div>
                    <div className="text-[11px] text-aqs-ink-muted">{formatDateTime(o.orderDate)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums text-aqs-ink">{formatVnd(o.totalAmount)}</span>
                    <OrderStatusBadge status={o.orderStatus} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-card border border-aqs-border bg-aqs-surface p-5">
          <h3 className="text-sm font-bold text-aqs-ink">Yêu cầu bảo hành gần nhất</h3>
          {data.warrantyTickets.length === 0 ? (
            <p className="text-xs text-aqs-ink-muted">Chưa có yêu cầu bảo hành nào.</p>
          ) : (
            <div className="space-y-2">
              {data.warrantyTickets.slice(0, 5).map((t) => (
                <div
                  key={t.ticketId}
                  className="flex items-center justify-between gap-2 rounded-control border border-aqs-border px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-mono font-semibold text-aqs-ink">{t.ticketCode}</div>
                    <div className="truncate text-[11px] text-aqs-ink-muted" title={t.issueDescription}>
                      {t.productName || '—'} · {t.issueDescription}
                    </div>
                  </div>
                  <TicketStatusBadge status={t.status} />
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    )
  }

  if (activeTab === 'orders') {
    return (
      <div className="space-y-5">
        <section className="overflow-hidden rounded-card border border-aqs-border bg-aqs-surface">
          <div className="border-b border-aqs-border bg-aqs-surface-subtle px-5 py-3.5">
            <h2 className="text-sm font-bold text-aqs-ink">Lịch sử đơn hàng ({data.orders.length})</h2>
          </div>
          {data.orders.length === 0 ? (
            <p className="p-8 text-center text-sm text-aqs-ink-muted">Khách hàng chưa có đơn hàng nào.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-aqs-border bg-aqs-surface-subtle text-[11px] uppercase text-aqs-ink-muted">
                  <tr>
                    <th className="px-4 py-3">Mã đơn</th>
                    <th className="px-4 py-3">Kênh / Loại</th>
                    <th className="px-4 py-3">Ngày đặt</th>
                    <th className="px-4 py-3 text-right">Tổng tiền</th>
                    <th className="px-4 py-3 text-center">Trạng thái đơn</th>
                    <th className="px-4 py-3 text-center">Thanh toán</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-aqs-border">
                  {data.orders.map((o) => (
                    <tr key={o.orderId} className="hover:bg-aqs-surface-subtle/50">
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-aqs-ink">{o.orderCode}</div>
                        {o.quotationCode && (
                          <div className="text-[11px] text-aqs-ink-muted">BG: {o.quotationCode}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-aqs-ink-muted">
                        {o.orderChannel} · {o.orderType}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-aqs-ink-muted">{formatDateTime(o.orderDate)}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-aqs-ink">
                        {formatVnd(o.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <OrderStatusBadge status={o.orderStatus} />
                      </td>
                      <td className="px-4 py-3 text-center">
                        <PaymentStatusBadge status={o.paymentStatus} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/app/orders/${o.orderId}`}
                          className="inline-flex items-center gap-1 font-semibold text-aqs-accent hover:underline"
                        >
                          <span>Xem đơn</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-card border border-aqs-border bg-aqs-surface">
          <div className="border-b border-aqs-border bg-aqs-surface-subtle px-5 py-3.5">
            <h2 className="text-sm font-bold text-aqs-ink">Báo giá dự án ({data.quotations.length})</h2>
          </div>
          {data.quotations.length === 0 ? (
            <p className="p-8 text-center text-sm text-aqs-ink-muted">Chưa có báo giá dự án nào cho khách hàng này.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-aqs-border bg-aqs-surface-subtle text-[11px] uppercase text-aqs-ink-muted">
                  <tr>
                    <th className="px-4 py-3">Mã báo giá</th>
                    <th className="px-4 py-3">Dự án</th>
                    <th className="px-4 py-3">Ngày lập / Hạn</th>
                    <th className="px-4 py-3 text-right">Tổng tiền</th>
                    <th className="px-4 py-3 text-center">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-aqs-border">
                  {data.quotations.map((q) => (
                    <tr key={q.quotationId} className="hover:bg-aqs-surface-subtle/50">
                      <td className="px-4 py-3">
                        <span className="font-mono font-semibold text-aqs-ink">
                          {q.quotationCode} · rev.{q.revisionNo}
                        </span>
                        {q.orderCode && (
                          <div className="text-[11px] text-emerald-700">Đơn: {q.orderCode}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 font-medium text-aqs-ink">{q.projectName}</td>
                      <td className="px-4 py-3 tabular-nums text-aqs-ink-muted">
                        {q.quotationDate} → {q.validUntil}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-aqs-ink">
                        {formatVnd(q.totalAmount)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <QuotationStatusBadge status={q.status as QuotationStatus} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/app/quotations/${q.quotationId}`}
                          className="inline-flex items-center gap-1 font-semibold text-aqs-accent hover:underline"
                        >
                          <span>Xem báo giá</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    )
  }

  if (activeTab === 'warranties') {
    return (
      <section className="overflow-hidden rounded-card border border-aqs-border bg-aqs-surface">
        <div className="flex items-center justify-between border-b border-aqs-border bg-aqs-surface-subtle px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-aqs-ink">
            <ShieldCheck className="h-4 w-4 text-aqs-accent" />
            <span>Thẻ bảo hành điện tử ({data.warrantyCards.length})</span>
          </h2>
          <Link to="/app/warranty-records" className="text-xs font-semibold text-aqs-accent hover:underline">
            Mở quản lý thẻ BH →
          </Link>
        </div>
        {data.warrantyCards.length === 0 ? (
          <p className="p-8 text-center text-sm text-aqs-ink-muted">Khách hàng chưa có thẻ bảo hành điện tử nào.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-aqs-border bg-aqs-surface-subtle text-[11px] uppercase text-aqs-ink-muted">
                <tr>
                  <th className="px-4 py-3">Mã thẻ</th>
                  <th className="px-4 py-3">Sản phẩm / SKU</th>
                  <th className="px-4 py-3">Serial</th>
                  <th className="px-4 py-3">Hiệu lực</th>
                  <th className="px-4 py-3 text-center">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aqs-border">
                {data.warrantyCards.map((c) => (
                  <tr key={c.warrantyRecordId} className="hover:bg-aqs-surface-subtle/50">
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-aqs-ink">{c.warrantyCode}</div>
                      {c.orderCode && <div className="text-[11px] text-aqs-ink-muted">Đơn: {c.orderCode}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-aqs-ink">{c.productName || '—'}</div>
                      <div className="text-[11px] text-aqs-ink-muted">
                        {c.variantName || ''} {c.sku ? `(${c.sku})` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-aqs-ink-muted">{c.serialNumber || 'Không theo dõi'}</td>
                    <td className="px-4 py-3 tabular-nums text-aqs-ink-muted">
                      <div>{c.startDate} → {c.endDate}</div>
                      <div className="text-[11px]">Còn {c.remainingDays} ngày</div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <WarrantyStatusBadge status={c.displayStatus} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/app/warranty-records/${c.warrantyRecordId}`}
                        className="inline-flex items-center gap-1 font-semibold text-aqs-accent hover:underline"
                      >
                        <span>Hồ sơ</span>
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )
  }

  if (activeTab === 'tickets') {
    return (
      <section className="overflow-hidden rounded-card border border-aqs-border bg-aqs-surface">
        <div className="flex items-center justify-between border-b border-aqs-border bg-aqs-surface-subtle px-5 py-3.5">
          <h2 className="text-sm font-bold text-aqs-ink">
            Yêu cầu bảo hành ({data.warrantyTickets.length})
          </h2>
          {canViewFullDebt && (
            <Link to="/app/warranty-tickets" className="text-xs font-semibold text-aqs-accent hover:underline">
              Mở trang xử lý yêu cầu →
            </Link>
          )}
        </div>
        {data.warrantyTickets.length === 0 ? (
          <p className="p-8 text-center text-sm text-aqs-ink-muted">Khách hàng chưa gửi yêu cầu bảo hành nào.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-aqs-border bg-aqs-surface-subtle text-[11px] uppercase text-aqs-ink-muted">
                <tr>
                  <th className="px-4 py-3">Mã yêu cầu</th>
                  <th className="px-4 py-3">Sản phẩm / Thẻ BH</th>
                  <th className="px-4 py-3">Nội dung sự cố</th>
                  <th className="px-4 py-3">Địa chỉ tiếp nhận</th>
                  <th className="px-4 py-3">Ngày gửi</th>
                  <th className="px-4 py-3 text-center">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-aqs-border">
                {data.warrantyTickets.map((t) => (
                  <tr key={t.ticketId} className="hover:bg-aqs-surface-subtle/50">
                    <td className="px-4 py-3 font-mono font-semibold text-aqs-ink">{t.ticketCode}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-aqs-ink">{t.productName || '—'}</div>
                      <div className="font-mono text-[11px] text-aqs-ink-muted">
                        {t.warrantyCode || '—'} {t.serialNumber ? `· ${t.serialNumber}` : ''}
                      </div>
                    </td>
                    <td className="max-w-xs px-4 py-3 text-aqs-ink-muted">
                      <p className="line-clamp-2" title={t.issueDescription}>{t.issueDescription}</p>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3 text-aqs-ink-muted" title={t.siteAddress}>
                      {t.siteAddress}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-aqs-ink-muted">{formatDateTime(t.createdAt)}</td>
                    <td className="px-4 py-3 text-center">
                      <TicketStatusBadge status={t.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    )
  }

  // Debt & Credit Tab
  const credit = data.creditSummary
  const debt = data.debtDetail
  return (
    <div className="space-y-5">
      <section className="rounded-card border border-aqs-border bg-aqs-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-aqs-border pb-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-aqs-ink">
            <WalletCards className="h-4 w-4 text-aqs-accent" />
            <span>Tình trạng tín dụng & Công nợ</span>
          </h2>
          {canViewFullDebt && (
            <Link
              to={`/app/customer-debts/${encodeURIComponent(profile.customerId)}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-aqs-accent hover:underline"
            >
              <span>Mở màn hình quản lý công nợ chi tiết</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {credit ? (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-control border border-aqs-border bg-aqs-surface-subtle/60 p-3 text-xs">
              <div className="text-aqs-ink-muted">Trạng thái nợ</div>
              <div className="mt-1 font-bold text-aqs-ink">
                {DEBT_STATUS_LABEL[credit.debtStatus] ?? credit.debtStatus}
              </div>
            </div>
            <div className="rounded-control border border-aqs-border bg-aqs-surface-subtle/60 p-3 text-xs">
              <div className="text-aqs-ink-muted">Hạn mức tín dụng</div>
              <div className="mt-1 text-sm font-bold tabular-nums text-aqs-ink">
                {formatVnd(credit.creditLimit)}
              </div>
              <div className="text-[11px] text-aqs-ink-muted">Kỳ hạn: {credit.creditTermDays ?? 0} ngày</div>
            </div>
            <div className="rounded-control border border-aqs-border bg-aqs-surface-subtle/60 p-3 text-xs">
              <div className="text-aqs-ink-muted">Dư nợ hiện tại</div>
              <div className="mt-1 text-sm font-bold tabular-nums text-amber-700">
                {formatVnd(credit.outstandingBalance)}
              </div>
            </div>
            <div className="rounded-control border border-aqs-border bg-aqs-surface-subtle/60 p-3 text-xs">
              <div className="text-aqs-ink-muted">Nợ quá hạn</div>
              <div className="mt-1 text-sm font-bold tabular-nums text-rose-700">
                {formatVnd(credit.overdueBalance)}
              </div>
            </div>
            <div className="rounded-control border border-aqs-border bg-aqs-surface-subtle/60 p-3 text-xs">
              <div className="text-aqs-ink-muted">Hạn mức khả dụng</div>
              <div className="mt-1 text-sm font-bold tabular-nums text-emerald-700">
                {formatVnd(credit.availableCredit)}
              </div>
            </div>
          </div>
        ) : (
          <p className="py-4 text-xs text-aqs-ink-muted">Chưa có dữ liệu tín dụng.</p>
        )}
      </section>

      {canViewFullDebt && debt && (
        <section className="overflow-hidden rounded-card border border-aqs-border bg-aqs-surface">
          <div className="border-b border-aqs-border bg-aqs-surface-subtle px-5 py-3.5">
            <h3 className="text-sm font-bold text-aqs-ink">
              Hóa đơn công nợ ({debt.invoices.length}) & Giao dịch đã xác minh ({debt.verifiedReceipts.length})
            </h3>
          </div>
          {debt.invoices.length === 0 ? (
            <p className="p-6 text-center text-xs text-aqs-ink-muted">Chưa có hóa đơn công nợ phát hành.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-aqs-border bg-aqs-surface-subtle text-[11px] uppercase text-aqs-ink-muted">
                  <tr>
                    <th className="px-4 py-3">Mã hóa đơn</th>
                    <th className="px-4 py-3">Ngày phát hành</th>
                    <th className="px-4 py-3">Tới hạn</th>
                    <th className="px-4 py-3 text-right">Tổng tiền</th>
                    <th className="px-4 py-3 text-right">Đã thanh toán</th>
                    <th className="px-4 py-3 text-right">Còn nợ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-aqs-border">
                  {debt.invoices.map((inv) => (
                    <tr key={inv.invoiceId}>
                      <td className="px-4 py-3 font-mono font-semibold text-aqs-ink">{inv.invoiceCode}</td>
                      <td className="px-4 py-3 tabular-nums text-aqs-ink-muted">{formatDate(inv.issueDate)}</td>
                      <td className="px-4 py-3 tabular-nums text-aqs-ink-muted">{formatDate(inv.dueDate)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-aqs-ink">{formatVnd(inv.totalAmount)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-emerald-700">{formatVnd(inv.verifiedPaidAmount)}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-rose-700">
                        {formatVnd(inv.outstandingAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
