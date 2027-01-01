import { useId, useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import { HABIT_COLORS, HABIT_ICONS, type Habit, type HabitColor, type HabitIcon, type HabitInput } from '../api/types'
import { Dialog } from '../components/Dialog'
import { initialOf, times } from '../lib/text'
import { useToast } from '../toast/context'
import { archivedNamed } from './archive'
import { lastWeekEnd } from './goals'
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

/** O que está em andamento, para a dica dos botões bloqueados. */
const BUSY = { saving: 'salvo', archiving: 'arquivado', unarchiving: 'reativado', removing: 'excluído' }

function goalText(goal: number): string {
  if (goal === 7) return 'Todos os dias.'
  return goal === 1 ? 'Uma vez por semana, no dia que der.' : `${goal} vezes por semana, em qualquer dia.`
}

interface HabitDialogProps {
  /** O hábito a editar; sem ele, cria um novo. */
  habit?: Habit
  /** Como o hábito vai no mês; sem ele (hábito novo), não há saudação. */
  progress?: MonthProgress
  /** Os arquivados: um hábito novo com o nome de um deles pode ser ele de volta. */
  archived: Habit[]
  /** Cor sugerida para um hábito novo. */
  suggestedColor: HabitColor
  onSave: (input: HabitInput, id?: string) => Promise<void>
  onArchive: (habit: Habit) => Promise<void>
  onUnarchive: (habit: Habit) => Promise<void>
  onRemove: (habit: Habit) => Promise<void>
  onClose: () => void
}

export function HabitDialog({
  habit,
  progress,
  archived,
  suggestedColor,
  onSave,
  onArchive,
  onUnarchive,
  onRemove,
  onClose,
}: HabitDialogProps) {
  const toast = useToast()
  const [name, setName] = useState(habit?.name ?? '')
  const [weeklyGoal, setWeeklyGoal] = useState(habit?.weeklyGoal ?? 3)
  const [color, setColor] = useState<HabitColor>(habit?.color ?? suggestedColor)
  const [icon, setIcon] = useState<HabitIcon | null>(habit?.icon ?? null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<keyof typeof BUSY | null>(null)
  const [confirming, setConfirming] = useState(false)
  const id = useId()

  /** A dica de um botão ou, com tudo bloqueado, o que está em andamento. */
  const hint = (text: string) => (busy ? `Espere: o hábito está sendo ${BUSY[busy]}` : text)
  /** A meta com que ficam as semanas que já passaram, se ela é outra. */
  const oldGoal = progress?.goalWith(weeklyGoal)(lastWeekEnd(progress.today))
  const manyGoals = progress && habit?.pastGoals.some(({ to }) => to < lastWeekEnd(progress.today))
  const goalChanges = habit && weeklyGoal !== habit.weeklyGoal && oldGoal !== undefined && oldGoal !== weeklyGoal
  const namesake = habit ? undefined : archivedNamed(name, archived)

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

  /** Arquiva, reativa ou exclui, e fecha a janela. */
  async function run(action: Exclude<typeof busy, 'saving' | null>, promise: Promise<void>, close: () => void) {
    setBusy(action)
    try {
      await promise
      close()
    } catch {
      // O aviso vermelho já explicou; a janela continua como estava.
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
                aria-describedby={[error && `${id}-error`, namesake && `${id}-archived`, `${id}-help`]
                  .filter(Boolean)
                  .join(' ')}
                onChange={(event) => setName(event.target.value)}
              />
              {error && (
                <p id={`${id}-error`} className={styles.error}>
                  {error}
                </p>
              )}
              {namesake && (
                <div className={styles.archived}>
                  <p id={`${id}-archived`}>“{namesake.name}” está arquivado, com os dias que você já marcou.</p>
                  <button
                    type="button"
                    className="button button-outline"
                    title={hint(`Voltar a acompanhar “${namesake.name}”, em vez de criar outro`)}
                    disabled={busy !== null}
                    onClick={() => void run('unarchiving', onUnarchive(namesake), close)}
                  >
                    {busy === 'unarchiving' ? 'Reativando…' : 'Reativar hábito'}
                  </button>
                </div>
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
              {goalChanges && (
                <p className={styles.hint}>
                  Vale desta semana em diante. As que já passaram{' '}
                  {manyGoals ? 'ficam com a meta que tinham' : `continuam com ${times(oldGoal)}`}.
                </p>
              )}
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
              <p className={styles.alternative}>Para só parar de acompanhar, arquive: os dias ficam guardados.</p>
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
                onClick={() => void run('removing', onRemove(habit), close)}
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
              {habit && (
                <button
                  type="button"
                  className="button button-outline"
                  title={hint(`Tirar “${habit.name}” do calendário, sem perder os dias marcados`)}
                  disabled={busy !== null}
                  onClick={() => void run('archiving', onArchive(habit), close)}
                >
                  {busy === 'archiving' ? 'Arquivando…' : 'Arquivar'}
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
