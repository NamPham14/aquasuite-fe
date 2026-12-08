import { ShieldAlert } from 'lucide-react'
import { Link, Outlet } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

interface RoleGuardProps {
  allowedRoles: readonly string[]
  title?: string
  description?: string
}

/** Chặn truy cập trực tiếp qua URL nếu vai trò hiện tại không nằm trong danh sách cho phép. */
export function RoleGuard({
  allowedRoles,
  title = 'Không có quyền truy cập',
  description = 'Tài khoản của bạn không có quyền mở phân hệ này.',
}: RoleGuardProps) {
  const { user } = useAuth()
  const userRoles = (user?.roles ?? []).map((r) => r.toUpperCase())
  const normalizedAllowed = allowedRoles.map((r) => r.toUpperCase())
  const allowed = userRoles.some(
    (r) => normalizedAllowed.includes(r) || normalizedAllowed.includes(r.replace(/^ROLE_/, '')),
  )

  if (!allowed) {
    return (
      <div className="mx-auto my-12 max-w-lg rounded-card border border-aqs-border bg-aqs-surface p-6 text-center shadow-xs">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-aqs-danger">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg font-bold text-aqs-ink">{title}</h1>
        <p className="mt-1.5 text-sm text-aqs-ink-muted">{description}</p>
        <div className="mt-5">
          <Link
            to="/app/dashboard"
            className="inline-flex h-10 items-center justify-center rounded-control bg-aqs-accent px-4 text-sm font-semibold text-white hover:bg-aqs-accent-hover"
          >
            Về bảng điều khiển
          </Link>
        </div>
      </div>
    )
  }

  return <Outlet />
}
