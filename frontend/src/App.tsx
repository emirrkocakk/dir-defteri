import { Route, Routes } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { GuestOnly, RequireAuth } from './components/RouteGuards'
import { DashboardPage } from './pages/DashboardPage'
import { DeclarationExportPage } from './pages/DeclarationExportPage'
import { HomePage } from './pages/HomePage'
import { InviteAcceptPage } from './pages/InviteAcceptPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RecordDetailPage } from './pages/RecordDetailPage'
import { RecordFormPage } from './pages/RecordFormPage'
import { RegisterPage } from './pages/RegisterPage'
import { ReviewQueuePage } from './pages/ReviewQueuePage'
import { ScorePage } from './pages/ScorePage'
import { TaskPage } from './pages/TaskPage'
import { TeamPage } from './pages/TeamPage'

export function App() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/giris" element={<LoginPage />} />
        <Route path="/kayit" element={<RegisterPage />} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="/gorevler/:taskId" element={<TaskPage />} />
          <Route path="/gorevler/:taskId/kayit/yeni" element={<RecordFormPage />} />
          <Route path="/kayitlar/:recordId" element={<RecordDetailPage />} />
          <Route path="/kayitlar/:recordId/puanla" element={<ScorePage />} />
          <Route path="/ekipler/:teamId" element={<TeamPage />} />
          <Route path="/ekipler/:teamId/onay" element={<ReviewQueuePage />} />
          <Route path="/ekipler/:teamId/pano" element={<DashboardPage />} />
          <Route path="/ekipler/:teamId/beyan" element={<DeclarationExportPage />} />
          <Route path="/davet/:token" element={<InviteAcceptPage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
