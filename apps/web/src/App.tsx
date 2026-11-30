import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { LoginPage } from '@/features/auth/components/login-page.tsx'
import { RegisterPage } from '@/features/auth/components/register-page.tsx'
import { LandingPage } from '@/features/landing/components/landing-page.tsx'
import { AppShell } from '@/shared/components/layout/app-shell.tsx'

// Cada área baixa o próprio código quando é aberta: o mapa (MapLibre e three.js) não pesa nas outras telas.
const telas = {
  dashboard: () => import('@/features/dashboard/components/dashboard-page.tsx'),
  atividades: () => import('@/features/activities/components/activities-page.tsx'),
  alertas: () => import('@/features/weather/components/weather-alerts-page.tsx'),
  noticias: () => import('@/features/news/components/news-page.tsx'),
  evidencias: () => import('@/features/evidence/components/evidence-page.tsx'),
  mensagens: () => import('@/features/messages/components/messages-page.tsx'),
  perfil: () => import('@/features/auth/components/profile-page.tsx'),
}

const DashboardPage = lazy(() => telas.dashboard().then((m) => ({ default: m.DashboardPage })))
const ActivitiesPage = lazy(() => telas.atividades().then((m) => ({ default: m.ActivitiesPage })))
const WeatherAlertsPage = lazy(() => telas.alertas().then((m) => ({ default: m.WeatherAlertsPage })))
const NewsPage = lazy(() => telas.noticias().then((m) => ({ default: m.NewsPage })))
const EvidencePage = lazy(() => telas.evidencias().then((m) => ({ default: m.EvidencePage })))
const MessagesPage = lazy(() => telas.mensagens().then((m) => ({ default: m.MessagesPage })))
const ProfilePage = lazy(() => telas.perfil().then((m) => ({ default: m.ProfilePage })))

// Depois que a primeira tela abre, as outras baixam em segundo plano. O service worker guarda os
// arquivos, e a pessoa consegue abrir Mensagens sem internet mesmo que nunca tenha passado por lá.
if (import.meta.env.PROD && typeof window !== 'undefined') {
  window.addEventListener('load', () => {
    window.setTimeout(() => {
      for (const carregar of Object.values(telas)) void carregar().catch(() => {})
    }, 3000)
  })
}

function Carregando() {
  return <p className="p-6 text-lg text-nevoa">Carregando…</p>
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<Carregando />}>
        <Routes>
          <Route path="/apresentacao" element={<LandingPage />} />
          <Route path="/entrar" element={<LoginPage />} />
          <Route path="/cadastrar" element={<RegisterPage />} />
          <Route element={<AppShell />}>
            <Route index element={<DashboardPage />} />
            <Route path="atividades" element={<ActivitiesPage />} />
            <Route path="alertas" element={<WeatherAlertsPage />} />
            <Route path="noticias" element={<NewsPage />} />
            <Route path="evidencias" element={<EvidencePage />} />
            <Route path="mensagens" element={<MessagesPage />} />
            <Route path="perfil" element={<ProfilePage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
