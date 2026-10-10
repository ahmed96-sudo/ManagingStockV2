import type { PaymentInput } from '@/lib/types'
import { addMoney, cmpMoney, isPositive, subMoney } from '@/lib/money'
import { formatMoney } from '@/lib/money'
import { t } from '@/lib/i18n'
import { Button, TextField } from '@/components/ui/primitives'

export interface PayState { cash: string; cheque: string; chequeNumber: string; bank: string }
export const emptyPay: PayState = { cash: '', cheque: '', chequeNumber: '', bank: '' }

const amt = (s: string) => (s.trim() === '' || Number.isNaN(Number(s)) ? '0' : s)
export function toPayments(p: PayState): PaymentInput[] {
  const out: PaymentInput[] = []
  if (isPositive(amt(p.cash))) out.push({ method: 'cash', amount: amt(p.cash) })
  if (isPositive(amt(p.cheque))) out.push({ method: 'cheque', amount: amt(p.cheque), chequeNumber: p.chequeNumber.trim(), bank: p.bank.trim() })
  return out
}
export const paidOf = (p: PayState) => addMoney(amt(p.cash), amt(p.cheque))
export const remainingOf = (total: string, p: PayState) => subMoney(total, paidOf(p))

/** Returns a translated problem with the payment, or '' when it can be submitted. */
export function payProblem(total: string, p: PayState, hasClient: boolean, creditWho: 'client' | 'supplier' = 'client'): string {
  if (cmpMoney(paidOf(p), total) > 0) return t('pay.over')
  if (isPositive(amt(p.cheque)) && !p.chequeNumber.trim()) return t('pay.needCheque')
  if (isPositive(remainingOf(total, p)) && !hasClient) return creditWho === 'client' ? t('pay.needClient') : t('pay.needSupplier')
  return ''
}

export default function PaymentFields({ total, value, onChange, hasClient, creditWho = 'client' }: { total: string; value: PayState; onChange: (v: PayState) => void; hasClient: boolean; creditWho?: 'client' | 'supplier' }) {
  const remaining = remainingOf(total, value)
  const problem = payProblem(total, value, hasClient, creditWho)
  const set = (patch: Partial<PayState>) => onChange({ ...value, ...patch })
  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 text-[13px] font-semibold">{t('pay.title')}</legend>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="soft" onClick={() => onChange({ ...emptyPay, cash: total })}>{t('pay.fullCash')}</Button>
        <Button size="sm" variant="soft" onClick={() => onChange({ ...value, cash: '', cheque: total })}>{t('pay.fullCheque')}</Button>
        <Button size="sm" variant="soft" onClick={() => onChange({ ...emptyPay })}>{t('pay.onCredit')}</Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <TextField label={t('pay.cash')} type="number" inputMode="decimal" min="0" step="0.01" value={value.cash} onChange={(e) => set({ cash: e.target.value })} placeholder="0.00" />
        <TextField label={t('pay.cheque')} type="number" inputMode="decimal" min="0" step="0.01" value={value.cheque} onChange={(e) => set({ cheque: e.target.value })} placeholder="0.00" />
      </div>
      {isPositive(amt(value.cheque)) && (
        <div className="grid grid-cols-2 gap-3">
          <TextField label={t('pay.chequeNumber')} value={value.chequeNumber} onChange={(e) => set({ chequeNumber: e.target.value })} />
          <TextField label={t('pay.bank')} value={value.bank} onChange={(e) => set({ bank: e.target.value })} />
        </div>
      )}
      <div className="flex items-center justify-between rounded-lg bg-surface-2 px-3 py-2 text-sm">
        <span className="text-muted">{creditWho === 'client' ? t('pay.remainingClient') : t('pay.remainingSupplier')}</span>
        <span className="num font-bold">{isPositive(remaining) ? formatMoney(remaining) : formatMoney(0)}</span>
      </div>
      {problem && <p role="alert" className="text-xs font-medium text-danger">{problem}</p>}
    </fieldset>
  )
}
