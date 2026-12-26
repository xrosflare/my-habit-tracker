import { useEffect } from 'react'

/** Título da aba do navegador: "Usuários | Hábitos", ou só "Hábitos". */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | Hábitos` : 'Hábitos'
  }, [title])
}
