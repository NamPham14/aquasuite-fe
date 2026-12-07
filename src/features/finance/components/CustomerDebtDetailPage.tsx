import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowLeft, Copy, Download, Mail, PhoneCall, PhoneOff, ShieldCheck, WalletCards } from 'lucide-react'
import { toast } from 'sonner'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { normalizeApiError } from '../../../shared/api/apiError.ts'
import { ManagementDialog, managementFieldClass } from '../../../shared/ui/ManagementDialog.tsx'
import { useAuth } from '../../iam/hooks/useAuth.ts'
import { useBlockCustomerMutation, useCheckCreditMutation, useEmailDebtStatementMutation, useGetCustomerDebtDetailQuery, useLazyExportDebtStatementQuery, useLazyExportReconciliationMinutesQuery, useRestoreCustomerMutation, useSaveDebtCallResultMutation, useSendDebtReminderMutation } from '../api/customerDebtApi.ts'
import type { CreditCheckResult, CustomerDebtDetail, DebtReminderResult, DebtStatus } from '../types/customerDebt.types.ts'
import { CreditProfileRequestForm } from './CreditProfileRequestForm.tsx'

type Tab = 'info' | 'statement' | 'history'
type Action = 'credit' | 'reminder' | 'profile-read' | 'profile-edit' | 'block' | null
const secondaryButton = 'inline-flex h-10 items-center justify-center gap-1.5 rounded-control border border-aqs-border bg-aqs-surface px-3.5 text-sm font-medium text-aqs-ink transition-colors hover:border-slate-300 hover:bg-aqs-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqs-accent disabled:opacity-50'
const primaryButton = 'inline-flex h-10 items-center justify-center gap-1.5 rounded-control bg-aqs-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-aqs-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aqs-accent disabled:opacity-50'
const money = (value?: number) => value == null ? '—' : `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(value)} ₫`
const date = (value?: string) => value ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short' }).format(new Date(value)) : '—'
const dateTime = (value?: string) => value ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—'
const labelStatus = (value?: DebtStatus | string) => ({ NO_CREDIT: 'Không có tín dụng', WITHIN_TERM: 'Trong hạn', OVERDUE: 'Quá hạn', CREDIT_BLOCKED: 'Chặn tín dụng', BLACKLISTED: 'Danh sách đen', BLOCKED: 'Đã khóa', ACTIVE: 'Đang hoạt động' } as Record<string, string>)[value ?? ''] ?? value ?? '—'
const statusStyle = (value?: DebtStatus | string) => value === 'WITHIN_TERM' || value === 'ACTIVE' ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : value === 'OVERDUE' || value === 'CREDIT_BLOCKED' ? 'bg-amber-50 text-amber-900 ring-amber-200' : 'bg-rose-50 text-rose-800 ring-rose-200'

/** Standalone route page. Add a route with the path param :customerId. */
export function CustomerDebtDetailPage() {
  const { customerId: customerIdParam } = useParams<{ customerId: string }>()
  const customerId = customerIdParam ?? ''
  const navigate = useNavigate()
  const location = useLocation()
  const onClose = () => navigate(-1)
  const { user } = useAuth(); const isOwner = user?.roles.some((role) => ['SHOP_OWNER', 'ROLE_SHOP_OWNER'].includes(role.toUpperCase())) ?? false
  const isAccountantOrOwner = isOwner || (user?.roles.some((role) => ['ACCOUNTANT', 'ROLE_ACCOUNTANT'].includes(role.toUpperCase())) ?? false)
  const detail = useGetCustomerDebtDetailQuery(customerId, { skip: !customerId })
  const requestedAction = new URLSearchParams(location.search).get('action')
  const routeAction: Action = requestedAction === 'credit' || requestedAction === 'reminder' ? requestedAction : null
  const [tab, setTab] = useState<Tab>('info'); const [action, setAction] = useState<Action>(routeAction); const [actionError, setActionError] = useState('')
  useEffect(() => { setAction(routeAction) }, [routeAction])
  const [exportStatement, exportState] = useLazyExportDebtStatementQuery(); const [exportReconciliation, reconciliationState] = useLazyExportReconciliationMinutesQuery(); const [emailStatement, emailState] = useEmailDebtStatementMutation()
  const [checkCredit, checkState] = useCheckCreditMutation(); const [sendReminder, reminderState] = useSendDebtReminderMutation(); const [saveCall, callState] = useSaveDebtCallResultMutation(); const [block, blockState] = useBlockCustomerMutation(); const [restore, restoreState] = useRestoreCustomerMutation()
  const pending = exportState.isFetching || reconciliationState.isFetching || emailState.isLoading || checkState.isLoading || reminderState.isLoading || callState.isLoading || blockState.isLoading || restoreState.isLoading
  const data = detail.data
  const pageTitle = data ? `Chi tiết công nợ · ${data.customer.customerCode} — ${data.customer.customerName}` : 'Chi tiết công nợ'
  async function downloadStatement() { try { const blob = await exportStatement(customerId).unwrap(); const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `sao-ke-cong-no.pdf`; anchor.click(); URL.revokeObjectURL(url); toast.success('Đã tải sao kê PDF.'); } catch (error) { toast.error(normalizeApiError(error).message) } }
  async function downloadReconciliationMinutes() { try { const blob = await exportReconciliation(customerId).unwrap(); const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = `bien-ban-doi-chieu-${data?.customer.customerCode ?? customerId}.pdf`; anchor.click(); URL.revokeObjectURL(url); toast.success('Đã tải biên bản đối chiếu PDF.'); } catch (error) { toast.error(normalizeApiError(error).message) } }
  async function sendStatement() { try { const result = await emailStatement(customerId).unwrap(); if (result.emailResult === 'SENT') toast.success(result.message); else toast.error(result.message) } catch (error) { toast.error(normalizeApiError(error).message) } }
  function open(next: Action) { setActionError(''); setAction(next) }
  if (!customerId) return <DebtPageShell title="Chi tiết công nợ" onBack={onClose}>
    <p role="alert" className="rounded-md bg-rose-50 p-3 text-sm text-rose-800">Thiếu mã khách hàng trong đường dẫn.</p>
  </DebtPageShell>
  if (detail.isLoading) return <DebtPageShell title={pageTitle} onBack={onClose}>
    <p className="p-2 text-sm text-slate-600">Đang tải hồ sơ công nợ...</p>
  </DebtPageShell>
  if (detail.isError || !data) return <DebtPageShell title={pageTitle} onBack={onClose}>
    <div className="space-y-3"><p role="alert" className="rounded-md bg-rose-50 p-3 text-sm text-rose-800">{normalizeApiError(detail.error).message}</p><button type="button" className={secondaryButton} onClick={() => void detail.refetch()}>Thử lại</button></div>
  </DebtPageShell>
  return <DebtPageShell title={pageTitle} onBack={onClose} backDisabled={pending}>
    <div className="space-y-4 p-5 sm:p-6">
      {action === 'profile-read' && <CreditProfileReadOnlyDialog data={data} onClose={() => setAction(null)} onRequest={() => setAction('profile-edit')} />}
      {action === 'profile-edit' && <ActionShell title="Gửi yêu cầu hồ sơ tín dụng" onClose={() => setAction('profile-read')}><CreditProfileRequestForm customer={data.customer} onCancel={() => setAction('profile-read')} onDone={() => { setAction(null); void detail.refetch() }} /></ActionShell>}
      <div className="flex flex-wrap justify-end gap-2 border-b border-slate-200 pb-3">{isAccountantOrOwner && <><button type="button" className={secondaryButton} disabled={pending} onClick={downloadStatement}><Download className="h-4 w-4" />Tải sao kê PDF</button><button type="button" className={secondaryButton} disabled={pending} onClick={downloadReconciliationMinutes}><Download className="h-4 w-4" />Biên bản đối chiếu PDF</button><button type="button" className={secondaryButton} disabled={pending} onClick={() => void sendStatement()}><Mail className="h-4 w-4" />Gửi sao kê</button></>}{isAccountantOrOwner ? <><button type="button" className={secondaryButton} disabled={pending} onClick={() => open('reminder')}><Mail className="h-4 w-4" />Nhắc nợ</button><button type="button" className={primaryButton} disabled={pending} onClick={() => open('credit')}><ShieldCheck className="h-4 w-4" />Kiểm tra tín dụng</button></> : <span className="self-center text-xs text-slate-500">Nhắc nợ và gọi điện chỉ dành cho Kế toán hoặc Chủ cửa hàng.</span>}{isOwner && <><button type="button" className={secondaryButton} disabled={pending} onClick={() => open('profile-read')}><WalletCards className="h-4 w-4" />Hồ sơ tín dụng</button><button type="button" className={data.customer.status === 'BLOCKED' ? primaryButton : 'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50'} disabled={pending} onClick={() => open('block')}>{data.customer.status === 'BLOCKED' ? 'Mở chặn khách' : 'Chặn khách'}</button></>}</div>
      <div className="flex flex-wrap gap-2 border-b border-slate-200"><TabButton active={tab === 'info'} onClick={() => setTab('info')}>Thông tin</TabButton><TabButton active={tab === 'statement'} onClick={() => setTab('statement')}>Hóa đơn & sao kê</TabButton><TabButton active={tab === 'history'} onClick={() => setTab('history')}>Lịch sử nhắc nợ</TabButton></div>
      {actionError && <p role="alert" className="rounded-md bg-rose-50 p-3 text-sm text-rose-800">{actionError}</p>}
      {action === 'credit' ? <CreditCheckForm pending={checkState.isLoading} onSubmit={async (amount, channel) => { try { const result = await checkCredit({ customerId, data: { newOrderAmount: amount, orderChannel: channel } }).unwrap(); setActionError(''); return result } catch (error) { setActionError(normalizeApiError(error).message); return null } }} onClose={() => setAction(null)} /> : action === 'reminder' ? <ReminderDialog data={data} initialTab={'message'} sendPending={reminderState.isLoading} callPending={callState.isLoading} onSend={async (type) => { try { const result = await sendReminder({ customerId, data: { reminderType: type } }).unwrap(); toast.success(result.message); return result } catch (error) { setActionError(normalizeApiError(error).message); return null } }} onCall={async (dataForm) => { try { await saveCall({ customerId, data: dataForm }).unwrap(); toast.success('Đã lưu kết quả gọi nhắc nợ.'); return true } catch (error) { setActionError(normalizeApiError(error).message); return false } }} onClose={() => setAction(null)} /> : action === 'block' ? <BlockForm blocked={data.customer.status === 'BLOCKED'} pending={blockState.isLoading || restoreState.isLoading} onSubmit={async (reason) => { try { if (data.customer.status === 'BLOCKED') await restore({ customerId, data: { reason } }).unwrap(); else await block({ customerId, data: { reason } }).unwrap(); toast.success(data.customer.status === 'BLOCKED' ? 'Đã mở chặn khách hàng.' : 'Đã chặn khách hàng.'); setAction(null); void detail.refetch() } catch (error) { setActionError(normalizeApiError(error).message) } }} onClose={() => setAction(null)} /> : <>
        {tab === 'info' && <InfoTab data={data} />}{tab === 'statement' && <StatementTab data={data} />}{tab === 'history' && <HistoryTab data={data} />}
      </>}
    </div>
  </DebtPageShell>
}


/** Page-level container; retains original slate/sky palette and content styles. */
function DebtPageShell({ title, children, onBack, backDisabled = false }: { title: string; children: ReactNode; onBack: () => void; backDisabled?: boolean }) {
  return <main className="mx-auto w-full min-w-0 space-y-5 pb-12">
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-aqs-border pb-4">
      <div className="min-w-0"><p className="mb-1.5 text-xs text-aqs-ink-faint">Tài chính & Công nợ <span className="mx-1">/</span> Quản lý công nợ <span className="mx-1">/</span> <span className="font-medium text-aqs-ink-muted">Chi tiết</span></p><h1 className="break-words text-[clamp(22px,2vw,28px)] font-bold tracking-[-0.025em] text-aqs-ink">{title}</h1></div>
      <button type="button" onClick={onBack} disabled={backDisabled} className={secondaryButton} aria-label="Quay lại danh sách công nợ"><ArrowLeft className="h-4 w-4" />Quay lại</button>
    </header>
    <section className="min-w-0 overflow-hidden rounded-card border border-aqs-border bg-aqs-surface">
      {children}
    </section>
  </main>
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) { return <button type="button" onClick={onClick} className={`border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors ${active ? 'border-aqs-accent text-aqs-accent' : 'border-transparent text-aqs-ink-muted hover:text-aqs-ink'}`}>{children}</button> }
function InfoTab({ data }: { data: CustomerDebtDetail }) {
  const c = data.customer
  const s = data.summary
  const isPaidOff = s.creditLimit > 0 && s.outstandingBalance <= 0
  const isLimitExhausted = s.creditLimit > 0 && s.outstandingBalance > 0 && s.availableCredit <= 0
  return <div className="space-y-4 px-5 py-4">
    {isPaidOff && <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">Đã tất toán hết công nợ — Hạn mức khả dụng đã hồi đầy đủ ({money(s.availableCredit)}). Khách hàng có thể tiếp tục ghi nợ hoặc cập nhật lại hạn mức tín dụng.</div>}
    {isLimitExhausted && <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">Khách hàng đã hết hạn mức tín dụng (dư nợ {money(s.outstandingBalance)}). Hệ thống không hỗ trợ duyệt vượt hạn mức — vui lòng thanh toán dư nợ hiện tại để hồi hạn mức trước khi ghi nợ tiếp hoặc cập nhật lại hạn mức.</div>}
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"><Info label="Mã khách" value={c.customerCode} /><Info label="Tên khách" value={c.customerName} /><Info label="Nhóm khách hàng" value={c.customerType ?? '—'} /><Info label="Trạng thái khách" value={<Badge value={c.status} />} /><Info label="Số điện thoại" value={c.phone ?? '—'} /><Info label="Email" value={c.email ?? '—'} /><Info label="Mã số thuế" value={c.taxCode ?? '—'} /><Info label="Tên công ty" value={c.companyName ?? '—'} /><Info label="Hạn mức nợ" value={money(s.creditLimit)} /><Info label="Kỳ hạn" value={`${c.creditTermDays ?? 0} ngày`} /><Info label="Dư nợ hiện tại" value={money(s.outstandingBalance)} /><Info label="Hạn mức còn lại" value={money(s.availableCredit)} /><Info label="Địa chỉ" value={c.addresses?.join(' · ') || '—'} /><Info label="Công trình" value={c.projects?.join(' · ') || '—'} /></div>
    <p className="text-[12px] text-slate-500">Ngày đến hạn của từng hóa đơn được tính tại thời điểm phát hành: ngày hóa đơn + kỳ hạn tín dụng đã snapshot.</p>
  </div>
}
function StatementTab({ data }: { data: CustomerDebtDetail }) { return <div className="space-y-5 px-5 py-4"><section className="space-y-2"><h3 className="text-[13px] font-bold text-slate-900">Hóa đơn đã phát hành</h3>{data.invoices.length ? data.invoices.map((invoice) => <article key={invoice.invoiceId} className="rounded-lg border border-slate-200 bg-slate-50/70 p-3"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold text-slate-900">{invoice.invoiceCode}</p><p className="text-xs text-slate-500">Đơn {invoice.orderId}</p></div><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${invoice.outstandingAmount > 0 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>{invoice.outstandingAmount > 0 ? `Còn nợ ${money(invoice.outstandingAmount)}` : 'Đã thanh toán'}</span></div><div className="mt-3 grid gap-2 text-xs sm:grid-cols-3"><p>Ngày phát hành: <b>{date(invoice.issueDate)}</b></p><p>Tới hạn: <b>{date(invoice.dueDate)}</b></p><p>Trạng thái: <b>{invoice.status}</b></p><p>Tổng tiền: <b>{money(invoice.totalAmount)}</b></p><p>Đã trả (Verified): <b>{money(invoice.verifiedPaidAmount)}</b></p><p>Còn nợ: <b>{money(invoice.outstandingAmount)}</b></p></div></article>) : <p className="rounded-lg border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">Chưa có hóa đơn phát hành.</p>}</section><section><h3 className="mb-2 text-[13px] font-bold text-slate-900">Bảng tính dư nợ</h3><SimpleTable headers={['Mã đơn', 'Kênh', 'Trạng thái đơn', 'Thanh toán', 'Tổng', 'Đã trả', 'Còn nợ']} rows={data.orders.map((x) => [x.orderCode, x.orderChannel ?? '—', x.orderStatus, x.paymentStatus, money(x.totalAmount), money(x.verifiedPaidAmount), money(x.outstandingAmount)])} empty="Chưa có đơn hàng." /></section><section><h3 className="mb-2 text-[13px] font-bold text-slate-900">Giao dịch thanh toán đã xác minh</h3><SimpleTable headers={['Mã giao dịch', 'Số tiền', 'Phương thức', 'Ngày', 'Trạng thái']} rows={data.verifiedReceipts.map((x) => [x.transactionCode, money(x.amount), x.paymentMethod ?? '—', dateTime(x.transactionDate), x.status])} empty="Chưa có giao dịch đã xác minh." />{data.unallocatedVerifiedReceiptAmount > 0 && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Có {money(data.unallocatedVerifiedReceiptAmount)} tiền đã xác minh chưa được phân bổ vào hóa đơn.</p>}</section></div> }
function HistoryTab({ data }: { data: CustomerDebtDetail }) { const entries = data.reminderHistory; return <div className="space-y-2">{entries.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Chưa có lịch sử nhắc nợ hoặc thay đổi tín dụng.</p> : entries.map((entry) => <article key={entry.id} className="rounded-md border border-slate-200 p-3"><p className="font-medium text-slate-900">{entry.action}</p><p className="mt-1 text-sm text-slate-600">{entry.reason || 'Không có ghi chú'}</p><p className="mt-1 text-xs text-slate-500">{dateTime(entry.createdAt)}</p></article>)}</div> }
function Info({ label, value }: { label: string; value: ReactNode }) { return <div className="min-w-0 rounded-lg border border-slate-200 bg-slate-50/60 p-3"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><div className="mt-1 break-words text-sm font-medium text-slate-900">{value}</div></div> }
function Badge({ value }: { value: DebtStatus | string }) { return <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${statusStyle(value)}`}>{labelStatus(value)}</span> }
function SimpleTable({ headers, rows, empty }: { headers: string[]; rows: (string | number)[][]; empty: string }) { return <div className="overflow-x-auto rounded-md border border-slate-200"><table className="min-w-full text-sm"><thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600"><tr>{headers.map((header) => <th key={header} className="whitespace-nowrap px-3 py-2">{header}</th>)}</tr></thead><tbody>{rows.length ? rows.map((row, i) => <tr key={i} className="border-t border-slate-100">{row.map((cell, j) => <td key={j} className="whitespace-nowrap px-3 py-2 text-slate-700">{cell}</td>)}</tr>) : <tr><td colSpan={headers.length} className="px-3 py-6 text-center text-slate-500">{empty}</td></tr>}</tbody></table></div> }
function CreditCheckForm({ pending, onSubmit, onClose }: { pending: boolean; onSubmit: (amount: number, channel: string) => Promise<CreditCheckResult | null>; onClose: () => void }) { const [amount, setAmount] = useState(''); const [channel, setChannel] = useState('COUNTER'); const [result, setResult] = useState<CreditCheckResult | null>(null); return <ActionShell title="Kiểm tra tín dụng" onClose={onClose}><form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); const next = await onSubmit(Number(amount), channel); if (next) setResult(next) }}><div className="grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium text-slate-700">Kênh đơn<select value={channel} onChange={(e) => setChannel(e.target.value)} className={managementFieldClass}><option value="COUNTER">Tại quầy</option><option value="ONLINE">Trực tuyến</option><option value="PROJECT">Dự án</option></select></label><label className="text-sm font-medium text-slate-700">Giá trị đơn mới (VND)<input required type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className={managementFieldClass} /></label></div>{result && <div className={`rounded-md p-3 text-sm ${result.approved ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`}><p className="font-semibold">{result.approved ? 'Đủ điều kiện tín dụng' : 'Chưa đủ điều kiện tín dụng'}</p><p>Hạn mức còn lại: {money(result.availableCredit)} · Mã lý do: {result.reasonCode}</p>{!result.approved && <p className="mt-1">Không cho phép duyệt vượt hạn mức. Khách hàng cần thanh toán dư nợ hiện tại để hồi hạn mức trước khi ghi nợ tiếp.</p>}</div>}<div className="flex justify-end"><button disabled={pending} className={primaryButton}>{pending ? 'Đang kiểm tra...' : 'Kiểm tra'}</button></div></form></ActionShell> }
function formatDuration(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60)
  const secs = totalSeconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function ReminderDialog({ data, initialTab, sendPending, callPending, onSend, onCall, onClose }: { data: CustomerDebtDetail; initialTab: 'message' | 'call'; sendPending: boolean; callPending: boolean; onSend: (type: 'UPCOMING' | 'OVERDUE' | 'FINAL') => Promise<DebtReminderResult | null>; onCall: (value: { callResult: 'PROMISED_TO_PAY' | 'NEEDS_REVIEW' | 'NO_ANSWER' | 'NUMBER_UNREACHABLE'; promisedPaymentDate?: string; note?: string }) => Promise<boolean>; onClose: () => void }) {
  const [tab, setTab] = useState(initialTab); const [type, setType] = useState<'UPCOMING' | 'OVERDUE' | 'FINAL'>(data.summary.debtStatus === 'OVERDUE' ? 'OVERDUE' : 'UPCOMING'); const [status, setStatus] = useState('Chưa gửi'); const [callResult, setCallResult] = useState(''); const [promisedDate, setPromisedDate] = useState(''); const [note, setNote] = useState('')
  const [callPhase, setCallPhase] = useState<'idle' | 'calling' | 'ended'>('idle')
  const [callSeconds, setCallSeconds] = useState(0)
  const callResultRef = useRef<HTMLSelectElement | null>(null)
  const rawPhone = data.customer.phone?.trim() ?? ''
  const dialPhone = rawPhone.replace(/[^\d+]/g, '')
  useEffect(() => {
    if (callPhase !== 'calling') return
    const timer = window.setInterval(() => setCallSeconds((prev) => prev + 1), 1000)
    return () => window.clearInterval(timer)
  }, [callPhase])
  function copyPhoneNumber() {
    if (!dialPhone) return
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(dialPhone).catch(() => {})
    }
    toast.success(`Đã sao chép số điện thoại ${rawPhone}.`)
  }
  function handleStartCall() {
    if (!dialPhone) {
      toast.error('Khách hàng chưa cập nhật số điện thoại hợp lệ.')
      return
    }
    setCallSeconds(0)
    setCallPhase('calling')
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(dialPhone).catch(() => {})
    }
    toast.info(`Đang kết nối cuộc gọi tới ${rawPhone} (${data.customer.customerName}). Đã sao chép SĐT dự phòng.`)
  }
  function handleEndCall() {
    setCallPhase('ended')
    const durationText = formatDuration(callSeconds)
    setNote((prev) => prev.trim() ? prev : `Đã thực hiện cuộc gọi nhắc nợ (${durationText}).`)
    setTimeout(() => callResultRef.current?.focus(), 0)
  }
  const due = data.summary.nearestDueDate; const script = `Chào ${data.customer.customerName}, em gọi từ AquaSuite để nhắc khoản công nợ ${money(data.summary.outstandingBalance)}${due ? `, gần nhất đến hạn ngày ${date(due)}` : ''}. Anh/chị dự kiến thanh toán vào thời gian nào ạ?`
  const setPromiseDate = setPromisedDate
  const messagePreview = `Kính gửi ${data.customer.customerName},\n\nQuý khách hiện còn dư nợ ${money(data.summary.outstandingBalance)}${due ? `, hóa đơn gần nhất đến hạn ngày ${date(due)}` : ''}. Chi tiết sao kê được gửi kèm qua email.`
  return <ActionShell title={`Nhắc nợ · ${data.customer.customerCode} ${data.customer.customerName}`} onClose={onClose}><div className="mb-4 flex flex-wrap gap-4 border-b border-slate-200"><TabButton active={tab === 'message'} onClick={() => setTab('message')}>Email - chi tiết + sao kê</TabButton><TabButton active={tab === 'call'} onClick={() => setTab('call')}>Gọi điện thoại</TabButton></div>{tab === 'message' ? <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); const result = await onSend(type); if (result) setStatus(`Email: ${result.emailResult}. ${result.message}`) }}><div className="grid gap-3 sm:grid-cols-2"><ReadOnly label="Số tiền nhắc" value={money(data.summary.outstandingBalance)} /><ReadOnly label="Ngày tới hạn nhắc" value={date(due)} /></div><label className="block text-sm font-medium text-slate-700">Nội dung<textarea readOnly value={messagePreview} className={`${managementFieldClass} min-h-28 bg-slate-50`} /></label><label className="block text-sm font-medium text-slate-700">Mức độ nhắc<select value={type} onChange={(event) => setType(event.target.value as typeof type)} className={managementFieldClass}><option value="UPCOMING">Sắp đến hạn</option><option value="OVERDUE">Quá hạn</option><option value="FINAL">Nhắc cuối</option></select></label><ReadOnly label="Trạng thái gửi" value={status} /><p className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">Lệnh gửi gọi API hiện có để gửi Email nhắc nợ. Kết quả được ghi nhận trong lịch sử.</p><div className="flex justify-end gap-2"><button type="button" className={secondaryButton} onClick={onClose}>Đóng</button><button disabled={sendPending} className={primaryButton}>{sendPending ? 'Đang gửi...' : 'Gửi'}</button></div></form> : <form className="space-y-4" onSubmit={async (event) => { event.preventDefault(); if (!callResult) return; const saved = await onCall({ callResult: callResult as 'PROMISED_TO_PAY' | 'NEEDS_REVIEW' | 'NO_ANSWER' | 'NUMBER_UNREACHABLE', promisedPaymentDate: promisedDate || undefined, note: note.trim() || undefined }); if (saved) { setCallPhase('idle'); setStatus('Đã lưu kết quả gọi vào lịch sử nhắc nợ.') } }}><div className="grid gap-3 sm:grid-cols-2"><ReadOnly label="Số điện thoại" value={rawPhone || 'Chưa có số điện thoại'} /><ReadOnly label="Tình trạng nợ" value={labelStatus(data.summary.debtStatus)} /></div>
    <div className="flex flex-wrap items-center gap-2">
      {dialPhone ? (
        <>
          <a
            className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-emerald-600"
            href={`tel:${dialPhone}`}
            onClick={handleStartCall}
          >
            <PhoneCall className="h-4 w-4" />
            {callPhase === 'calling' ? 'Mở lại trình quay số' : `Gọi cho khách (${rawPhone})`}
          </a>
          <button type="button" className={secondaryButton} onClick={copyPhoneNumber}>
            <Copy className="h-3.5 w-3.5" />Sao chép SĐT
          </button>
        </>
      ) : (
        <button type="button" disabled className={secondaryButton}>
          <PhoneCall className="h-4 w-4" />Chưa có số điện thoại để gọi
        </button>
      )}
    </div>
    {callPhase === 'calling' && (
      <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
        <div className="space-y-0.5">
          <p className="flex items-center gap-2 font-semibold">
            <span className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-600" />
            Đang gọi cho {data.customer.customerName} ({rawPhone}) · <span className="font-mono">{formatDuration(callSeconds)}</span>
          </p>
          <p className="text-xs text-emerald-800">
            Đã kích hoạt ứng dụng gọi điện của thiết bị và sao chép SĐT {dialPhone} (dùng ngay nếu gọi qua Zalo / tổng đài bàn).
          </p>
        </div>
        <button
          type="button"
          onClick={handleEndCall}
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700"
        >
          <PhoneOff className="h-3.5 w-3.5" />Kết thúc cuộc gọi
        </button>
      </div>
    )}
    {callPhase === 'ended' && (
      <div role="status" className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-900">
        Đã kết thúc cuộc gọi ({formatDuration(callSeconds)}). Vui lòng chọn <strong>Kết quả gọi</strong> bên dưới và bấm <strong>Lưu kết quả gọi</strong>.
      </div>
    )}
    <label className="block text-sm font-medium text-slate-700">Kịch bản gọi<textarea readOnly value={script} className={`${managementFieldClass} min-h-24 bg-slate-50`} /></label><label className="block text-sm font-medium text-slate-700">Kết quả gọi *<select ref={callResultRef} required value={callResult} onChange={(event) => setCallResult(event.target.value)} className={managementFieldClass}><option value="">Chọn kết quả sau khi gọi</option><option value="PROMISED_TO_PAY">Đã nghe, hẹn thanh toán</option><option value="NEEDS_REVIEW">Đã nghe, cần xem xét</option><option value="NO_ANSWER">Không nghe máy</option><option value="NUMBER_UNREACHABLE">Không liên lạc được</option></select></label><label className="block text-sm font-medium text-slate-700">Ngày hẹn thanh toán<input type="date" value={promisedDate} onChange={(event) => setPromiseDate(event.target.value)} className={managementFieldClass} /></label><label className="block text-sm font-medium text-slate-700">Ghi chú gọi<textarea maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} className={`${managementFieldClass} min-h-20`} /></label>{status !== 'Chưa gửi' && <ReadOnly label="Trạng thái lưu" value={status} />}<div className="flex justify-end gap-2"><button type="button" className={secondaryButton} onClick={onClose}>Đóng</button><button disabled={callPending || !callResult} className={primaryButton}>{callPending ? 'Đang lưu...' : 'Lưu kết quả gọi'}</button></div></form>}</ActionShell>
}
function ReadOnly({ label, value }: { label: string; value: string }) { return <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><p className="mt-1 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800">{value}</p></div> }
function BlockForm({ blocked, pending, onSubmit, onClose }: { blocked: boolean; pending: boolean; onSubmit: (reason: string) => Promise<void>; onClose: () => void }) { const [reason, setReason] = useState(''); return <ActionShell title={blocked ? 'Mở chặn khách hàng' : 'Chặn khách hàng'} onClose={onClose}><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (reason.trim()) void onSubmit(reason.trim()) }}><p className={`rounded-md p-3 text-sm ${blocked ? 'bg-sky-50 text-sky-900' : 'bg-rose-50 text-rose-900'}`}>{blocked ? 'Khách hàng sẽ trở lại trạng thái ACTIVE. Công nợ quá hạn vẫn được tính riêng.' : 'Khách hàng bị BLOCKED sẽ không được cấp tín dụng cho đến khi được mở chặn.'}</p><label className="block text-sm font-medium text-slate-700">Lý do *<textarea required maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className={`${managementFieldClass} min-h-24`} /></label><div className="flex justify-end"><button disabled={pending || !reason.trim()} className={blocked ? primaryButton : 'inline-flex min-h-9 items-center justify-center rounded-md bg-rose-700 px-3 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50'}>{pending ? 'Đang xử lý...' : blocked ? 'Xác nhận mở chặn' : 'Xác nhận chặn'}</button></div></form></ActionShell> }
function ActionShell({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) { return <ManagementDialog title={title} onClose={onClose} size="wide"><div className="p-5 sm:p-6">{children}</div></ManagementDialog> }
function CreditProfileReadOnlyDialog({ data, onClose, onRequest }: { data: CustomerDebtDetail; onClose: () => void; onRequest: () => void }) {
  const customer = data.customer
  const hasOutstandingDebt = data.summary.outstandingBalance > 0
  return <ManagementDialog title="Hồ sơ tín dụng" onClose={onClose} size="wide"><div className="space-y-5 p-5 sm:p-6">
    {hasOutstandingDebt
      ? <p role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">Khách hàng đang còn dư nợ <strong>{money(data.summary.outstandingBalance)}</strong>. Chỉ được cập nhật lại hạn mức tín dụng sau khi khách đã thanh toán hết công nợ hiện tại.</p>
      : <p className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">Khách hàng không còn dư nợ — đủ điều kiện cấp mới hoặc cập nhật lại hạn mức và kỳ hạn tín dụng.</p>}
    <dl className="grid gap-3 sm:grid-cols-2"><Info label="Khách hàng" value={`${customer.customerCode} · ${customer.customerName}`} /><Info label="Nhóm khách" value={customer.customerType ?? '—'} /><Info label="Hạn mức hiện tại" value={money(data.summary.creditLimit)} /><Info label="Kỳ hạn hiện tại" value={`${customer.creditTermDays ?? 0} ngày`} /><Info label="Dư nợ hiện tại" value={money(data.summary.outstandingBalance)} /><Info label="Hạn mức còn lại" value={money(data.summary.availableCredit)} /></dl>
    <div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><button type="button" className={secondaryButton} onClick={onClose}>Đóng</button><button type="button" disabled={hasOutstandingDebt} className={primaryButton} onClick={onRequest}>{hasOutstandingDebt ? 'Cần trả hết nợ để cập nhật' : 'Cập nhật hạn mức'}</button></div>
  </div></ManagementDialog>
}
