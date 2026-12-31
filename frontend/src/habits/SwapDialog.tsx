import { useId, useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import type { Habit, HabitExcuse, SwapChoice } from '../api/types'
import { Dialog } from '../components/Dialog'
import { formatDay } from '../lib/calendar'
import { useToast } from '../toast/context'
import { Stamp } from './Stamp'
import { swapOf, swapOptions } from './swaps'
import styles from './HabitDialogs.module.css'

/** O mesmo limite da API (`habit-swap.entity.ts`). */
const ACTIVITY_LIMIT = 60

/** "30/12": num período longo, os dias cabem lado a lado. */
const shortDay = (day: string) => `${day.slice(8)}/${day.slice(5, 7)}`

interface SwapDialogProps {
  habit: Habit
  excuse: HabitExcuse
  /** O dia que já vem escolhido. */
  day: string
  /** Os dias da justificativa que já chegaram e não foram feitos, com o `day`. */
  days: string[]
  habits: Habit[]
  onSave: (habit: Habit, excuse: HabitExcuse, dates: string[], choice: SwapChoice | null) => Promise<void>
  onClose: () => void
}

/** Pergunta se outra atividade ficou no lugar do hábito num dia justificado. */
export function SwapDialog({ habit, excuse, day, days, habits, onSave, onClose }: SwapDialogProps) {
  const toast = useToast()
  const options = swapOptions(habit, habits)
  const saved = swapOf(excuse, day)
  const savedHabit = options.habits.find(({ id }) => id === saved?.otherHabitId)
  const savedIdea = !savedHabit && saved && options.ideas.includes(saved.activity)

  const [dates, setDates] = useState([day])
  // Uma opção pronta ou o que a pessoa escreveu: escolher um lado limpa o outro.
  const [choice, setChoice] = useState<SwapChoice | null>(() => {
    if (savedHabit) return { otherHabitId: savedHabit.id }
    return savedIdea ? { activity: saved.activity } : null
  })
  const [text, setText] = useState(saved && !savedHabit && !savedIdea ? saved.activity : '')
  const [error, setError] = useState<{ field: 'days' | 'activity'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const id = useId()

  const hasSwap = dates.some((date) => swapOf(excuse, date))
  const hint = (title?: string) => (busy ? 'Espere: a troca está sendo salva' : title)

  function pick(option: SwapChoice) {
    setChoice(option)
    setText('')
  }

  async function send(option: SwapChoice | null, close: () => void) {
    setError(null)
    setBusy(true)
    try {
      await onSave(habit, excuse, dates, option)
      close()
    } catch (failed) {
      setError({ field: 'activity', text: failed instanceof ApiError ? failed.message : 'Tente de novo.' })
      setBusy(false)
    }
  }

  function handleSubmit(event: FormEvent, close: () => void) {
    event.preventDefault()
    const activity = text.trim()
    const option = choice ?? (activity ? { activity } : null)
    if (dates.length === 0 || !option) {
      const problem =
        dates.length === 0
          ? ({ field: 'days', text: 'Escolha pelo menos um dia' } as const)
          : ({ field: 'activity', text: 'Escolha uma opção ou escreva o que você fez' } as const)
      setError(problem)
      toast.error('Não foi possível salvar a troca.', { description: problem.text })
      return
    }
    void send(option, close)
  }

  /** Sem troca salva nos dias escolhidos, não há o que gravar. */
  function handleNothing(close: () => void) {
    if (hasSwap) void send(null, close)
    else close()
  }

  const isPicked = (option: SwapChoice) =>
    choice !== null && choice.otherHabitId === option.otherHabitId && choice.activity === option.activity

  return (
    <Dialog title="Trocou por algo?" onClose={onClose}>
      {(close) => (
        <form className={styles.form} noValidate onSubmit={(event) => handleSubmit(event, close)}>
          <div className={styles.body}>
            <p className={styles.lead}>
              <strong>{habit.name}</strong> não deu para fazer{days.length === 1 && ` em ${formatDay(day)}`}. Se você fez
              algo equivalente no lugar, diga o quê.
            </p>

            {days.length > 1 && (
              <fieldset className={styles.field}>
                <legend>Em quais dias?</legend>
                <div className={styles.chips}>
                  {days.map((date) => {
                    const swap = swapOf(excuse, date)
                    return (
                      <label
                        key={date}
                        className={styles.chip}
                        title={`${formatDay(date)}${swap ? `: já trocado por ${swap.activity}` : ''}`}
                      >
                        <input
                          type="checkbox"
                          className="visually-hidden"
                          checked={dates.includes(date)}
                          aria-describedby={error?.field === 'days' ? `${id}-days-error` : undefined}
                          onChange={(event) =>
                            setDates(
                              event.target.checked
                                ? days.filter((item) => item === date || dates.includes(item))
                                : dates.filter((item) => item !== date),
                            )
                          }
                        />
                        {shortDay(date)}
                      </label>
                    )
                  })}
                </div>
                {error?.field === 'days' && (
                  <p id={`${id}-days-error`} className={styles.error}>
                    {error.text}
                  </p>
                )}
              </fieldset>
            )}

            {options.habits.length > 0 && (
              <fieldset className={styles.field} aria-describedby={`${id}-habits-help`}>
                <legend>Foi outro hábito seu?</legend>
                <div className={styles.chips}>
                  {options.habits.map((other) => (
                    <label key={other.id} className={styles.chip}>
                      <input
                        type="radio"
                        className="visually-hidden"
                        name={`${id}-choice`}
                        checked={isPicked({ otherHabitId: other.id })}
                        onChange={() => pick({ otherHabitId: other.id })}
                      />
                      <Stamp name={other.name} color={other.color} icon={other.icon} title={`Hábito “${other.name}”`} />
                      {other.name}
                    </label>
                  ))}
                </div>
                <p id={`${id}-habits-help`} className={styles.hint}>
                  Ele também fica marcado como feito no dia.
                </p>
              </fieldset>
            )}

            {options.ideas.length > 0 && (
              <fieldset className={styles.field}>
                <legend>{options.habits.length > 0 ? 'Ou uma atividade parecida?' : 'Foi uma atividade parecida?'}</legend>
                <div className={styles.chips}>
                  {options.ideas.map((activity) => (
                    <label key={activity} className={styles.chip}>
                      <input
                        type="radio"
                        className="visually-hidden"
                        name={`${id}-choice`}
                        checked={isPicked({ activity })}
                        onChange={() => pick({ activity })}
                      />
                      {activity}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            <div className={styles.field}>
              <label htmlFor={`${id}-activity`}>
                {options.habits.length + options.ideas.length > 0 ? 'Ou escreva o que você fez' : 'O que você fez no lugar?'}
              </label>
              <input
                id={`${id}-activity`}
                className={styles.input}
                value={text}
                maxLength={ACTIVITY_LIMIT}
                autoComplete="off"
                aria-invalid={error?.field === 'activity'}
                aria-describedby={
                  error?.field === 'activity' ? `${id}-activity-error ${id}-activity-help` : `${id}-activity-help`
                }
                onChange={(event) => {
                  setText(event.target.value)
                  setChoice(null)
                }}
              />
              {error?.field === 'activity' && (
                <p id={`${id}-activity-error`} className={styles.error}>
                  {error.text}
                </p>
              )}
              <p id={`${id}-activity-help`} className={styles.hint}>
                Até {ACTIVITY_LIMIT} letras, com os espaços.
              </p>
            </div>
          </div>

          <div className={styles.footer}>
            <button
              type="button"
              className={`button button-outline ${styles.remove}`}
              title={hint(hasSwap ? 'Desfazer a troca. A justificativa continua' : 'Fechar. A justificativa continua')}
              disabled={busy}
              onClick={() => handleNothing(close)}
            >
              Não troquei por nada
            </button>
            <button type="submit" className="button button-primary" title={hint()} disabled={busy}>
              {busy ? 'Salvando…' : 'Salvar troca'}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
