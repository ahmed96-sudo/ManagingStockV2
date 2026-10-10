import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { t } from '@/lib/i18n'
import { Button, cx } from './primitives'

/** Native <dialog>: focus trap, Esc to close and inert background come for free. Bottom sheet on phones. */
export function Modal({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  if (!open) return <dialog ref={ref} />
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose() }}
      aria-label={title}
      className={cx('anim-sheet m-auto w-full max-w-none bg-transparent p-0 backdrop:bg-[#0b1220]/55 backdrop:backdrop-blur-[2px] max-sm:mb-0 max-sm:mt-auto', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}
    >
      <div className="flex max-h-[92dvh] flex-col rounded-t-2xl border border-line bg-surface text-ink shadow-pop sm:rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t('common.close')} className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface-2"><X className="size-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3.5">{footer}</div>}
      </div>
    </dialog>
  )
}

export function ConfirmModal({ open, onClose, onConfirm, title, message, confirmLabel, danger, loading }: { open: boolean; onClose: () => void; onConfirm: () => void; title: string; message: string; confirmLabel?: string; danger?: boolean; loading?: boolean }) {
  return (
    <Modal open={open} onClose={onClose} title={title} footer={<>
      <Button variant="soft" onClick={onClose}>{t('common.cancel')}</Button>
      <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmLabel ?? t('common.confirm')}</Button>
    </>}>
      <p className="text-sm text-muted">{message}</p>
    </Modal>
  )
}
