import { useId, useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import { HABIT_COLORS, HABIT_ICONS, type Habit, type HabitColor, type HabitIcon, type HabitInput } from '../api/types'
import { Dialog } from '../components/Dialog'
import { initialOf } from '../lib/text'
import { useToast } from '../toast/context'
import { HABIT_ICON_ART } from './habitIcons'
import { MonthCheer } from './MonthCheer'
import type { MonthProgress } from './monthGoal'
import { Stamp } from './Stamp'
import styles from './HabitDialogs.module.css'

const COLOR_NAMES: Record<HabitColor, string> = {
  blue: 'Azul',
  teal: 'Turquesa',
  purple: 'Roxo',
  pink: 'Rosa',
  brown: 'Marrom',
  slate: 'Grafite',
}

const GOALS = [1, 2, 3, 4, 5, 6, 7]
const NO_ICON = 'Sem imagem'
const NO_ICON_HINT = 'Sem imagem: fica a inicial do nome'
/** O mesmo limite da API (`habits.schemas.ts`). */
const NAME_LIMIT = 60
const NAME_REQUIRED = 'Informe o nome do hábito'

function goalText(goal: number): string {
  if (goal === 7) return 'Todos os dias.'
  return goal === 1 ? 'Uma vez por semana, no dia que der.' : `${goal} vezes por semana, em qualquer dia.`
}

interface HabitDialogProps {
  /** O hábito a editar; sem ele, cria um novo. */
  habit?: Habit
  /** Como o hábito vai no mês; sem ele (hábito novo), não há saudação. */
  progress?: MonthProgress
  /** Cor sugerida para um hábito novo. */
  suggestedColor: HabitColor
  onSave: (input: HabitInput, id?: string) => Promise<void>
  onRemove: (habit: Habit) => Promise<void>
  onClose: () => void
}

export function HabitDialog({ habit, progress, suggestedColor, onSave, onRemove, onClose }: HabitDialogProps) {
  const toast = useToast()
  const [name, setName] = useState(habit?.name ?? '')
  const [weeklyGoal, setWeeklyGoal] = useState(habit?.weeklyGoal ?? 3)
  const [color, setColor] = useState<HabitColor>(habit?.color ?? suggestedColor)
  const [icon, setIcon] = useState<HabitIcon | null>(habit?.icon ?? null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'saving' | 'removing' | null>(null)
  const [confirming, setConfirming] = useState(false)
  const id = useId()

  /** A dica de um botão ou, com tudo bloqueado, o que está em andamento. */
  const hint = (text: string) =>
    busy ? `Espere: o hábito está sendo ${busy === 'saving' ? 'salvo' : 'excluído'}` : text

  async function handleSubmit(event: FormEvent, close: () => void) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError(NAME_REQUIRED)
      toast.error('Não foi possível salvar o hábito.', { description: NAME_REQUIRED })
      return
    }
    setError(null)
    setBusy('saving')
    try {
      await onSave({ name: trimmed, weeklyGoal, color, icon }, habit?.id)
      close()
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : 'Tente de novo.')
      setBusy(null)
    }
  }

  async function handleRemove(target: Habit, close: () => void) {
    setBusy('removing')
    try {
      await onRemove(target)
      close()
    } catch {
      // O aviso vermelho já explicou; o hábito continua aqui.
      setBusy(null)
    }
  }

  return (
    <Dialog title={habit ? 'Editar hábito' : 'Novo hábito'} onClose={onClose}>
      {(close) => (
        <form className={styles.form} noValidate onSubmit={(event) => void handleSubmit(event, close)}>
          <div className={styles.body}>
            {progress && <MonthCheer progress={progress} weeklyGoal={weeklyGoal} icon={icon} />}

            <div className={styles.field}>
              <label htmlFor={`${id}-name`}>Qual é o hábito?</label>
              <input
                id={`${id}-name`}
                className={styles.input}
                value={name}
                maxLength={NAME_LIMIT}
                autoComplete="off"
                placeholder="Academia, leitura, violão…"
                // Ao editar, o foco no nome rolaria a saudação para fora da vista no celular.
                data-autofocus={habit ? undefined : true}
                aria-invalid={error !== null}
                aria-describedby={error ? `${id}-error ${id}-help` : `${id}-help`}
                onChange={(event) => setName(event.target.value)}
              />
              {error && (
                <p id={`${id}-error`} className={styles.error}>
                  {error}
                </p>
              )}
              <p id={`${id}-help`} className={styles.hint}>
                Até {NAME_LIMIT} letras, com os espaços.
              </p>
            </div>

            <fieldset className={styles.field}>
              <legend>Qual imagem combina com ele?</legend>
              <div className={styles.icons} data-color={color}>
                {[null, ...HABIT_ICONS].map((option) => {
                  const art = option && HABIT_ICON_ART[option]
                  const label = art ? art.label : NO_ICON
                  return (
                    <label key={label} className={styles.icon} title={art ? label : NO_ICON_HINT}>
                      <input
                        type="radio"
                        className="visually-hidden"
                        name={`${id}-icon`}
                        checked={icon === option}
                        onChange={() => setIcon(option)}
                      />
                      {art ? (
                        <art.Art aria-hidden="true" />
                      ) : (
                        <span className={styles.initial} aria-hidden="true">
                          {initialOf(name) || 'A'}
                        </span>
                      )}
                      <span className="visually-hidden">{label}</span>
                    </label>
                  )
                })}
              </div>
              <p className={styles.hint}>
                {icon ? `${HABIT_ICON_ART[icon].label}.` : 'Sem imagem, fica a inicial do nome.'}
              </p>
            </fieldset>

            <fieldset className={styles.field}>
              <legend>Quantas vezes por semana você pretende fazer?</legend>
              <div className={styles.goals}>
                {GOALS.map((goal) => (
                  <label key={goal} className={styles.goal} title={goalText(goal)}>
                    <input
                      type="radio"
                      className="visually-hidden"
                      name={`${id}-goal`}
                      checked={weeklyGoal === goal}
                      onChange={() => setWeeklyGoal(goal)}
                    />
                    {goal}
                  </label>
                ))}
              </div>
              <p className={styles.hint}>{goalText(weeklyGoal)}</p>
            </fieldset>

            <fieldset className={styles.field}>
              <legend>Cor do carimbo</legend>
              <div className={styles.colors}>
                {HABIT_COLORS.map((option) => (
                  <label key={option} className={styles.color} title={COLOR_NAMES[option]}>
                    <input
                      type="radio"
                      className="visually-hidden"
                      name={`${id}-color`}
                      checked={color === option}
                      onChange={() => setColor(option)}
                    />
                    <Stamp name={name} color={option} icon={icon} size="lg" />
                    <span className="visually-hidden">{COLOR_NAMES[option]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          {confirming && habit ? (
            <div className={styles.footer} role="group" aria-label="Confirmar exclusão">
              <p className={styles.confirm}>Excluir “{habit.name}” apaga também todos os dias marcados e justificados.</p>
              <button
                type="button"
                className="button button-outline"
                title={hint('Voltar sem excluir nada')}
                disabled={busy !== null}
                onClick={() => setConfirming(false)}
              >
                Manter hábito
              </button>
              <button
                type="button"
                className="button button-danger"
                title={hint(`Apagar “${habit.name}” e todos os dias marcados, para sempre`)}
                disabled={busy !== null}
                onClick={() => void handleRemove(habit, close)}
              >
                {busy === 'removing' ? 'Excluindo…' : 'Excluir tudo'}
              </button>
            </div>
          ) : (
            <div className={styles.footer}>
              {habit && (
                <button
                  type="button"
                  className={`button button-danger ${styles.remove}`}
                  title={hint(`Excluir “${habit.name}”. Antes de apagar, pede confirmação`)}
                  disabled={busy !== null}
                  onClick={() => setConfirming(true)}
                >
                  Excluir hábito
                </button>
              )}
              <button
                type="submit"
                className="button button-primary"
                title={hint(habit ? `Salvar as mudanças de “${habit.name}”` : 'Criar o hábito e voltar ao calendário')}
                disabled={busy !== null}
              >
                {busy === 'saving' ? 'Salvando…' : 'Salvar hábito'}
              </button>
            </div>
          )}
        </form>
      )}
    </Dialog>
  )
}
