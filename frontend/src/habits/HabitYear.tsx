import { useId, useState } from 'react'
import type { Habit } from '../api/types'
import { formatFullDay } from '../lib/calendar'
import { times } from '../lib/text'
import { describeExcused } from './excuses'
import { PauseMark, SwapMark } from './Marks'
import { Stamp } from './Stamp'
import { describeStreak, type Streak } from './streak'
import { YearBars } from './YearBars'
import type { YearSummary } from './yearSummary'
import styles from './HabitYear.module.css'

interface HabitYearProps {
  habit: Habit
  year: string
  summary: YearSummary
  streak: Streak
  /** Volta a acompanhar um hábito arquivado. Rejeita se a API recusar. */
  onUnarchive: (habit: Habit) => Promise<void>
}

/** Um hábito na visão do ano: quando começou, quantas vezes foi feito e mês a mês. */
export function HabitYear({ habit, year, summary, streak, onUnarchive }: HabitYearProps) {
  const nameId = useId()
  const [busy, setBusy] = useState(false)
  // Um hábito arquivado não está em sequência nenhuma: fica o recorde.
  const streakText = describeStreak(summary.archivedOn ? { ...streak, current: 0 } : streak)

  function handleUnarchive() {
    setBusy(true)
    // Se falhar, o aviso vermelho já explicou, e o botão volta.
    void onUnarchive(habit)
      .catch(() => {})
      .finally(() => setBusy(false))
  }

  return (
    <article className={styles.habit} aria-labelledby={nameId}>
      <div className={styles.about}>
        <Stamp
          name={habit.name}
          color={habit.color}
          icon={habit.icon}
          size="lg"
          title={`Carimbo de “${habit.name}” no calendário`}
        />
        <div className={styles.text}>
          <h2 id={nameId} className={styles.name}>
            {habit.name}
          </h2>
          <p className={styles.created}>Criado em {formatFullDay(summary.createdOn)}</p>
          {summary.archivedOn && (
            <p className={styles.created}>Arquivado em {formatFullDay(summary.archivedOn)}</p>
          )}
          <p className={styles.counts}>
            {times(summary.inYear)} em {year}, {summary.total} no total
          </p>
          {streakText && <p>{streakText}</p>}
          {/* Com os sinais ao lado, a frase é também a legenda deles. */}
          {summary.excused > 0 && (
            <p className={styles.excused} data-color={habit.color}>
              <span title="No calendário, a pausa marca um dia justificado">
                <PauseMark /> {describeExcused(summary.excused, 0)} em {year}
              </span>
              {summary.swapped > 0 && (
                <span title="No calendário, as setas marcam um dia justificado e trocado por outra atividade">
                  <SwapMark /> {summary.swapped} {summary.swapped === 1 ? 'troca' : 'trocas'}
                </span>
              )}
            </p>
          )}
          {summary.archivedOn && (
            <button
              type="button"
              className={`button button-outline ${styles.unarchive}`}
              title={
                busy
                  ? `Espere: “${habit.name}” está sendo reativado`
                  : `Voltar a acompanhar “${habit.name}”, com os dias que já tinha`
              }
              disabled={busy}
              onClick={handleUnarchive}
            >
              {busy ? 'Reativando…' : 'Reativar'} <span className="visually-hidden">{habit.name}</span>
            </button>
          )}
        </div>
      </div>
      <YearBars habit={habit} months={summary.months} />
    </article>
  )
}
