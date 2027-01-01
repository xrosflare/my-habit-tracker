import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { habitsApi } from '../api/client'
import type { Habit, HabitExcuse, HabitHistory } from '../api/types'
import { Sheet, SheetArrow } from '../components/Sheet'
import sheet from '../components/Sheet.module.css'
import { unarchiveMessages } from '../habits/archive'
import { HabitYear } from '../habits/HabitYear'
import { streakOf } from '../habits/streak'
import { firstYear, summarizeYear } from '../habits/yearSummary'
import { addYears, parseYear, yearOf } from '../lib/calendar'
import { useDocumentTitle } from '../lib/useDocumentTitle'
import { useToday } from '../lib/useToday'
import { useToast } from '../toast/context'
import styles from './YearPage.module.css'

/** Visão do ano (`/ano?ano=2025`): o resumo de cada hábito, um embaixo do outro. */
export function YearPage() {
  const today = useToday()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [habits, setHabits] = useState<HabitHistory[] | 'loading' | 'error'>('loading')
  const [excuses, setExcuses] = useState<HabitExcuse[]>([])
  const [attempt, setAttempt] = useState(0)

  // Ano inválido ou que ainda não chegou na URL: mostra o atual.
  const currentYear = yearOf(today)
  const requested = parseYear(params.get('ano'))
  const year = requested && requested < currentYear ? requested : currentYear
  useDocumentTitle(`Visão de ${year}`)

  useEffect(() => {
    let cancelled = false
    Promise.all([habitsApi.history(), habitsApi.excuses()]).then(
      ([history, saved]) => {
        if (cancelled) return
        setHabits(history)
        setExcuses(saved)
      },
      () => {
        if (!cancelled) setHabits('error')
      },
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  function retry() {
    setHabits('loading')
    setAttempt((value) => value + 1)
  }

  async function unarchive(habit: Habit) {
    await toast.action(habitsApi.unarchive(habit.id), unarchiveMessages(habit))
    setHabits((current) =>
      Array.isArray(current)
        ? current.map((item) => (item.id === habit.id ? { ...item, archivedAt: null } : item))
        : current,
    )
  }

  const goTo = (next: string) => setParams(next === currentYear ? {} : { ano: next })

  const loaded = Array.isArray(habits) ? habits : []
  // Os arquivados ficam no fim, e continuam em todos os anos: é aqui que se reativa.
  const ordered = [...loaded.filter((habit) => !habit.archivedAt), ...loaded.filter((habit) => habit.archivedAt)]
  const summaries = ordered.flatMap((habit) => {
    const summary = summarizeYear(habit, excuses, year, today)
    return summary ? [{ habit, summary }] : []
  })

  const isFirst = year <= firstYear(loaded, currentYear)
  let previousHint = `Ver o ano de ${addYears(year, -1)}`
  if (isFirst) previousHint = `Nenhum hábito começou antes de ${year}`
  if (!Array.isArray(habits)) previousHint = 'Os hábitos ainda não carregaram'

  return (
    <main className={styles.page}>
      <Sheet
        label={`Visão de ${year}`}
        busy={habits === 'loading'}
        title={year}
        nav={
          <>
            <Link to="/" className={sheet.text} title="Abrir o calendário para marcar os dias">
              Voltar ao mês
            </Link>
            <SheetArrow
              direction="left"
              label="Ano anterior"
              title={previousHint}
              disabled={isFirst}
              onClick={() => goTo(addYears(year, -1))}
            />
            <SheetArrow
              direction="right"
              label="Próximo ano"
              title={
                year === currentYear
                  ? 'Este é o ano atual: o próximo ainda não chegou'
                  : `Ver o ano de ${addYears(year, 1)}`
              }
              disabled={year === currentYear}
              onClick={() => goTo(addYears(year, 1))}
            />
          </>
        }
      >
        {habits === 'loading' && <p className="page-status">Carregando o ano…</p>}

        {habits === 'error' && (
          <div className={styles.error} role="alert">
            <p>Não foi possível carregar a visão do ano.</p>
            <button
              type="button"
              className="button button-outline"
              title="Carregar de novo a visão do ano"
              onClick={retry}
            >
              Tentar de novo
            </button>
          </div>
        )}

        {Array.isArray(habits) && summaries.length === 0 && (
          <p className="page-status">
            {habits.length === 0
              ? 'Nenhum hábito ainda. Volte ao mês e cadastre o primeiro.'
              : `Nenhum hábito tinha começado em ${year}.`}
          </p>
        )}

        {summaries.map(({ habit, summary }) => (
          <HabitYear
            key={habit.id}
            habit={habit}
            year={year}
            summary={summary}
            streak={streakOf(habit, habit.days, excuses, today)}
            onUnarchive={unarchive}
          />
        ))}
      </Sheet>
    </main>
  )
}
