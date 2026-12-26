import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { CalendarPage } from './pages/CalendarPage'
import { Home } from './pages/Home'
import { YearPage } from './pages/YearPage'
import { ToastProvider } from './toast/ToastProvider'

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Home />}>
              <Route index element={<CalendarPage />} />
              <Route path="ano" element={<YearPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  )
}
