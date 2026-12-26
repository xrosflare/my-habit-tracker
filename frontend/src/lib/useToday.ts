import { useEffect, useState } from 'react'
import { toDay } from './calendar'

/** O dia de hoje, que vira sozinho à meia-noite numa aba deixada aberta. */
export function useToday(): string {
  const [today, setToday] = useState(() => toDay(new Date()))

  useEffect(() => {
    const update = () => setToday(toDay(new Date()))
    const timer = window.setInterval(update, 60_000)
    // O navegador segura o relógio de abas em segundo plano: confere ao voltar.
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

  return today
}
