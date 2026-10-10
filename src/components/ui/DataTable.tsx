import type { ReactNode } from 'react'
import { Skeleton, cx } from './primitives'

export interface Column<T> {
  key: string
  header: string
  cell: (row: T) => ReactNode
  /** Shown as the card title on phones. */
  primary?: boolean
  /** Hide this column in the phone card. */
  hideOnCard?: boolean
  align?: 'end'
  className?: string
}

/** Real table from `md` up, stacked cards below it (no horizontal scrolling on phones). */
export function DataTable<T>({ columns, rows, rowKey, loading, empty, onRowClick, actions }: {
  columns: Column<T>[]; rows: T[] | undefined; rowKey: (r: T) => string | number; loading?: boolean; empty: ReactNode
  onRowClick?: (r: T) => void; actions?: (r: T) => ReactNode
}) {
  if (loading && !rows) {
    return <div className="card space-y-3 p-4">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-9" />)}</div>
  }
  if (!rows?.length) return <div className="card">{empty}</div>
  const primary = columns.find((c) => c.primary) ?? columns[0]
  const rest = columns.filter((c) => c !== primary && !c.hideOnCard)
  return (
    <>
      <div className="card hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-2/60 text-start text-xs font-bold tracking-wide text-muted uppercase">
                {columns.map((c) => <th key={c.key} scope="col" className={cx('px-4 py-3 font-bold', c.align === 'end' ? 'text-end' : 'text-start')}>{c.header}</th>)}
                {actions && <th scope="col" className="w-px px-4 py-3"><span className="sr-only">Actions</span></th>}
              </tr>
            </thead>
            <tbody className={cx(loading && 'opacity-60 transition-opacity')}>
              {rows.map((r) => (
                <tr key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined}
                  className={cx('border-b border-line last:border-0', onRowClick && 'cursor-pointer hover:bg-surface-2/60')}>
                  {columns.map((c) => <td key={c.key} className={cx('px-4 py-3 align-middle', c.align === 'end' && 'num text-end', c.className)}>{c.cell(r)}</td>)}
                  {actions && <td className="px-4 py-2 whitespace-nowrap" onClick={(e) => e.stopPropagation()}><div className="flex justify-end gap-1">{actions(r)}</div></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <ul className={cx('space-y-2.5 md:hidden', loading && 'opacity-60')}>
        {rows.map((r) => (
          <li key={rowKey(r)} className="card p-3.5">
            <div role={onRowClick ? 'button' : undefined} tabIndex={onRowClick ? 0 : undefined} onClick={onRowClick ? () => onRowClick(r) : undefined}
              onKeyDown={onRowClick ? (e) => { if (e.key === 'Enter') onRowClick(r) } : undefined}>
              <div className="font-bold text-ink">{primary.cell(r)}</div>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[13px]">
                {rest.map((c) => (
                  <div key={c.key} className="min-w-0">
                    <dt className="text-xs text-muted">{c.header}</dt>
                    <dd className={cx('truncate font-medium', c.align === 'end' && 'num')}>{c.cell(r)}</dd>
                  </div>
                ))}
              </dl>
            </div>
            {actions && <div className="mt-3 flex flex-wrap justify-end gap-1 border-t border-line pt-2.5">{actions(r)}</div>}
          </li>
        ))}
      </ul>
    </>
  )
}
