import { useId, useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import type { ExcuseInput, Habit, HabitExcuse } from '../api/types'
import { Dialog } from '../components/Dialog'
import { addDays, daysIn } from '../lib/calendar'
import { useToast } from '../toast/context'
import { excuseOf, formatPeriod } from './excuses'
import styles from './HabitDialogs.module.css'

/** O mesmo limite da API (`habit-excuse.entity.ts`). */
const REASON_LIMIT = 140

interface FormError {
  field: 'reason' | 'days'
  text: string
}

/** O que falta para salvar, com as mesmas mensagens da API; `null` se está tudo certo. */
function problemOf({ reason, from, to }: ExcuseInput): FormError | null {
  if (!reason) return { field: 'reason', text: 'Diga o que aconteceu' }
  if (!from || !to) return { field: 'days', text: 'Informe o primeiro e o último dia' }
  if (from > to) return { field: 'days', text: 'O último dia não pode ser antes do primeiro' }
  return null
}

function daysText({ from, to }: { from: string; to: string }): string {
  if (!from || !to || from > to) return 'O primeiro e o último dia também contam. Podem ser dias que ainda não chegaram.'
  // Um ano digitado pela metade ("0002") daria uma lista de milhares de dias.
  if (from < addDays(to, -366)) return 'Uma justificativa vale por no máximo 366 dias.'
  const count = daysIn({ from, to }).length
  return count === 1 ? `Só ${formatPeriod({ from, to })}.` : `${count} dias: ${formatPeriod({ from, to })}.`
}

interface ExcuseDialogProps {
  habit: Habit
  /** O dia a justificar: abre a justificativa dele ou começa uma nova. */
  day: string
  /** Todas as justificativas do hábito, da mais antiga à mais nova. */
  excuses: HabitExcuse[]
  onSave: (habit: Habit, input: ExcuseInput, id?: string) => Promise<void>
  onRemove: (habit: Habit, excuse: HabitExcuse) => Promise<void>
  onClose: () => void
}

/** O motivo e os dias em que o hábito não pôde ser feito, e não por falta de vontade. */
export function ExcuseDialog({ habit, day, excuses, onSave, onRemove, onClose }: ExcuseDialogProps) {
  const toast = useToast()
  const [editing, setEditing] = useState(() => excuseOf(excuses, habit.id, day))
  const [reason, setReason] = useState(editing?.reason ?? '')
  const [from, setFrom] = useState(editing?.from ?? day)
  const [to, setTo] = useState(editing?.to ?? day)
  const [error, setError] = useState<FormError | null>(null)
  const [busy, setBusy] = useState<'saving' | 'removing' | null>(null)
  const [confirming, setConfirming] = useState(false)
  const id = useId()

  const others = excuses.filter((excuse) => excuse.id !== editing?.id).reverse()

  /** A dica de um botão ou, com tudo bloqueado, o que está em andamento. */
  const hint = (text?: string) =>
    busy ? `Espere: a justificativa está sendo ${busy === 'saving' ? 'salva' : 'excluída'}` : text

  /** Troca o que está no formulário: outra justificativa ou, com `null`, uma nova. */
  function show(excuse: HabitExcuse | null, firstDay = day) {
    setEditing(excuse)
    setReason(excuse?.reason ?? '')
    setFrom(excuse?.from ?? firstDay)
    setTo(excuse?.to ?? firstDay)
    setError(null)
    setConfirming(false)
  }

  async function handleSubmit(event: FormEvent, close: () => void) {
    event.preventDefault()
    const input = { reason: reason.trim(), from, to }
    const problem = problemOf(input)
    setError(problem)
    if (problem) {
      toast.error('Não foi possível salvar a justificativa.', { description: problem.text })
      return
    }
    setBusy('saving')
    try {
      await onSave(habit, input, editing?.id)
      close()
    } catch (failed) {
      // O que passa pela conferência daqui e a API recusa são os dias.
      setError({ field: 'days', text: failed instanceof ApiError ? failed.message : 'Tente de novo.' })
      setBusy(null)
    }
  }

  async function handleRemove(excuse: HabitExcuse, close: () => void) {
    setBusy('removing')
    try {
      await onRemove(habit, excuse)
      close()
    } catch {
      // O aviso vermelho já explicou; a justificativa continua aqui.
      setBusy(null)
    }
  }

  const describedBy = (field: FormError['field']) =>
    error?.field === field ? `${id}-${field}-error ${id}-${field}-help` : `${id}-${field}-help`
  const errorOf = (field: FormError['field']) =>
    error?.field === field && (
      <p id={`${id}-${field}-error`} className={styles.error}>
        {error.text}
      </p>
    )

  return (
    <Dialog title={editing ? 'Justificativa' : 'Justificar'} onClose={onClose}>
      {(close) => (
        <form className={styles.form} noValidate onSubmit={(event) => void handleSubmit(event, close)}>
          <div className={styles.body}>
            <p className={styles.lead}>
              <strong>{habit.name}</strong>: para quando não deu para fazer, e não foi por você. Os dias justificados
              cobrem a meta, sem contar como feitos.
            </p>

            <div className={styles.field}>
              <label htmlFor={`${id}-reason`}>O que aconteceu?</label>
              <textarea
                id={`${id}-reason`}
                className={styles.area}
                rows={2}
                value={reason}
                maxLength={REASON_LIMIT}
                placeholder="Faltou luz, o treino foi suspenso…"
                data-autofocus={editing ? undefined : true}
                aria-invalid={error?.field === 'reason'}
                aria-describedby={describedBy('reason')}
                onChange={(event) => setReason(event.target.value)}
              />
              {errorOf('reason')}
              <p id={`${id}-reason-help`} className={styles.hint}>
                Até {REASON_LIMIT} letras, com os espaços.
              </p>
            </div>

            <fieldset className={styles.field}>
              <legend>Em quais dias?</legend>
              <div className={styles.days}>
                <label className={styles.day}>
                  Primeiro dia
                  <input
                    type="date"
                    className={styles.input}
                    value={from}
                    aria-invalid={error?.field === 'days'}
                    aria-describedby={describedBy('days')}
                    onChange={(event) => setFrom(event.target.value)}
                  />
                </label>
                <label className={styles.day}>
                  Último dia
                  <input
                    type="date"
                    className={styles.input}
                    value={to}
                    min={from}
                    aria-invalid={error?.field === 'days'}
                    aria-describedby={describedBy('days')}
                    onChange={(event) => setTo(event.target.value)}
                  />
                </label>
              </div>
              {errorOf('days')}
              <p id={`${id}-days-help`} className={styles.hint}>
                {daysText({ from, to })}
              </p>
            </fieldset>

            {(editing || others.length > 0) && (
              <section className={styles.field} aria-labelledby={`${id}-others`}>
                <h3 id={`${id}-others`} className={styles.subtitle}>
                  Outros dias deste hábito
                </h3>
                {others.length > 0 && (
                  <ul className={styles.excuses}>
                    {others.map((excuse) => (
                      <li key={excuse.id}>
                        <button
                          type="button"
                          className={styles.excuse}
                          title={hint()}
                          disabled={busy !== null}
                          onClick={() => show(excuse)}
                        >
                          <strong>{formatPeriod(excuse)}</strong> {excuse.reason}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {editing && (
                  <button
                    type="button"
                    className={`button button-outline ${styles.other}`}
                    title={hint()}
                    disabled={busy !== null}
                    onClick={() => show(null, addDays(editing.to, 1))}
                  >
                    Justificar outros dias
                  </button>
                )}
              </section>
            )}
          </div>

          {confirming && editing ? (
            <div className={styles.footer} role="group" aria-label="Confirmar exclusão">
              <p className={styles.confirm}>
                Excluir esta justificativa? Os dias dela deixam de cobrir a meta
                {editing.swaps.length > 0 && ', e as trocas são apagadas'}.
              </p>
              <button
                type="button"
                className="button button-outline"
                title={hint('Voltar sem excluir nada')}
                disabled={busy !== null}
                onClick={() => setConfirming(false)}
              >
                Manter
              </button>
              <button
                type="button"
                className="button button-danger"
                title={hint(`Apagar a justificativa de “${habit.name}”, para sempre`)}
                disabled={busy !== null}
                onClick={() => void handleRemove(editing, close)}
              >
                {busy === 'removing' ? 'Excluindo…' : 'Excluir'}
              </button>
            </div>
          ) : (
            <div className={styles.footer}>
              {editing && (
                <button
                  type="button"
                  className={`button button-danger ${styles.remove}`}
                  title={hint('Antes de apagar, pede confirmação')}
                  disabled={busy !== null}
                  onClick={() => setConfirming(true)}
                >
                  Excluir justificativa
                </button>
              )}
              <button type="submit" className="button button-primary" title={hint()} disabled={busy !== null}>
                {busy === 'saving' ? 'Salvando…' : 'Salvar justificativa'}
              </button>
            </div>
          )}
        </form>
      )}
    </Dialog>
  )
}
