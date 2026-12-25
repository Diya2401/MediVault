import { useEffect, useId, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { X, ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { ToastItem } from '../app/SessionContext'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap'
  const sizes = {
    sm: 'min-h-9 px-3 py-1.5 text-sm',
    md: 'min-h-10 px-4 py-2 text-sm',
  }
  const variants = {
    primary: 'bg-[#205EB5] text-white hover:bg-[#194D98] border border-transparent',
    secondary:
      'bg-white text-[#15263F] border border-[#DBE4EE] hover:bg-[#EAF3FF] hover:border-[#BFD4F2]',
    ghost: 'bg-transparent text-[#52657A] border border-transparent hover:bg-[#EAF3FF] hover:text-[#15263F]',
    danger: 'bg-[#B42318] text-white border border-transparent hover:bg-[#912018]',
  }
  return (
    <button
      type={type}
      className={`vault-button vault-button--${variant} ${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
      {variant === 'primary' && <span className="button-dot" aria-hidden="true"><ChevronRight size={14} /></span>}
    </button>
  )
}

export interface BadgeProps {
  children: ReactNode
  tone?: 'neutral' | 'blue' | 'warning' | 'danger' | 'muted'
  className?: string
}

export function Badge({ children, tone = 'neutral', className = '' }: BadgeProps) {
  const styles = {
    neutral: 'bg-[#EEF2F6] text-[#334659] border-[#DBE4EE]',
    blue: 'bg-[#EAF3FF] text-[#1355A8] border-[#C9DCF5]',
    warning: 'bg-[#FEF4E6] text-[#8A4B08] border-[#F6D6A8]',
    danger: 'bg-[#FEECEF] text-[#9A2237] border-[#F5C5CE]',
    muted: 'bg-[#F4F7FB] text-[#52657A] border-[#DBE4EE]',
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

export interface EmptyStateProps {
  icon?: ReactNode
  title: string
  description: string
  action?: ReactNode
  className?: string
}

export function EmptyState({ icon, title, description, action, className = '' }: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD6E2] bg-white px-6 py-10 text-center ${className}`}
    >
      {icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#205EB5]">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-[#15263F]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-[#52657A]">{description}</p>
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  )
}

export interface FormFieldProps {
  label: string
  htmlFor?: string
  hint?: string
  error?: string
  required?: boolean
  children: ReactNode
}

export function FormField({ label, htmlFor, hint, error, required, children }: FormFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-[#15263F]">
        {label}
        {required && <span className="ml-0.5 text-[#9A2237]" aria-hidden="true">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-[#52657A]">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-[#9A2237]">
          {error}
        </p>
      )}
    </div>
  )
}

export const INPUT_CLASS =
  'w-full min-h-10 rounded-xl border border-[#CBD6E2] bg-white px-3 py-2 text-sm text-[#15263F] placeholder:text-[#7A8DA1] hover:border-[#9EB3C9] disabled:bg-[#F4F7FB] disabled:text-[#52657A]'

export interface ModalProps {
  open: boolean
  title: string
  description?: string
  onClose: () => void
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl'
  children: ReactNode
  footer?: ReactNode
  role?: 'dialog' | 'alertdialog'
}

export function Modal({
  open,
  title,
  description,
  onClose,
  maxWidth = 'lg',
  children,
  footer,
  role = 'dialog',
}: ModalProps) {
  const titleId = useId()
  const descId = useId()
  const panelRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return
    previousFocusRef.current = document.activeElement as HTMLElement | null

    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current
      if (!panel) return
      const firstFocusable = panel.querySelector<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )
      if (firstFocusable) {
        firstFocusable.focus()
      } else {
        panel.focus()
      }
    }, 0)

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current()
        return
      }
      if (e.key === 'Tab' && panelRef.current) {
        const focusables = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((el) => el.offsetParent !== null || el === document.activeElement)
        if (focusables.length === 0) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(focusTimer)
      document.removeEventListener('keydown', onKeyDown)
      const prev = previousFocusRef.current
      if (prev && typeof prev.focus === 'function' && document.contains(prev)) {
        prev.focus()
      }
    }
  }, [open])

  if (!open) return null

  const widths = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#15263F]/45 p-3 sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl border border-[#DBE4EE] bg-white shadow-xl ${widths[maxWidth]}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#DBE4EE] px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-semibold text-[#15263F]">
              {title}
            </h2>
            {description && (
              <p id={descId} className="mt-0.5 text-sm text-[#52657A]">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-[#52657A] hover:bg-[#EAF3FF] hover:text-[#15263F]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#DBE4EE] bg-[#F8FAFD] px-5 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

export interface ConfirmDialogProps {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel: string
  cancelLabel?: string
  tone?: 'primary' | 'danger'
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'primary',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      maxWidth="sm"
      role="alertdialog"
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm leading-relaxed text-[#15263F]">{message}</div>
    </Modal>
  )
}

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}) {
  if (toasts.length === 0) return null
  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed bottom-4 left-4 z-[60] flex max-w-sm flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="pointer-events-auto flex items-start justify-between gap-3 rounded-2xl border border-[#DBE4EE] bg-white px-4 py-3 text-sm text-[#15263F] shadow-lg"
        >
          <div className="min-w-0 flex-1">
            <p className="font-medium">{toast.message}</p>
            {toast.actionLabel && toast.actionTo && (
              <Link
                to={toast.actionTo}
                onClick={() => onDismiss(toast.id)}
                className="mt-1 inline-block text-xs font-semibold text-[#205EB5] underline underline-offset-2 hover:text-[#1355A8]"
              >
                {toast.actionLabel}
              </Link>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#52657A] hover:bg-[#EAF3FF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  )
}
