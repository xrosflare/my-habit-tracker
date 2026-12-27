import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { CalendarPage } from './pages/CalendarPage'
import { ChooseUserPage } from './pages/ChooseUserPage'
import { Home } from './pages/Home'
import { LoginProblemPage } from './pages/LoginProblemPage'
import { SignedOutPage } from './pages/SignedOutPage'
import { YearPage } from './pages/YearPage'
import { ToastProvider } from './toast/ToastProvider'

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          {/* Públicas e fora do AuthProvider: ele mandaria de volta para o login. */}
          <Route path="saiu" element={<SignedOutPage />} />
          <Route path="nao-entrou" element={<LoginProblemPage />} />
          <Route path="entrar" element={<ChooseUserPage />} />
          <Route
            element={
              <AuthProvider>
                <Home />
              </AuthProvider>
            }
          >
            <Route index element={<CalendarPage />} />
            <Route path="ano" element={<YearPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  )
}
