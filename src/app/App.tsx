import { lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { Forbidden, Gate, NotFound, RequireAuth } from './guards'
import LoginPage from '@/features/auth/LoginPage'
import SetupPage from '@/features/auth/SetupPage'
import { ENABLE_FIRST_ADMIN_SETUP, USE_MOCK } from '@/config'

const Dashboard = lazy(() => import('@/features/dashboard/DashboardPage'))
const Pos = lazy(() => import('@/features/pos/PosPage'))
const Documents = lazy(() => import('@/features/documents/DocumentsPage'))
const Returns = lazy(() => import('@/features/returns/ReturnsPage'))
const Products = lazy(() => import('@/features/products/ProductsPage'))
const Suppliers = lazy(() => import('@/features/suppliers/SuppliersPage'))
const Clients = lazy(() => import('@/features/clients/ClientsPage'))
const Credits = lazy(() => import('@/features/credits/CreditsPage'))
const Ledger = lazy(() => import('@/features/ledger/LedgerPage'))
const Expenses = lazy(() => import('@/features/expenses/ExpensesPage'))
const Notifications = lazy(() => import('@/features/notifications/NotificationsPage'))
const Users = lazy(() => import('@/features/users/UsersPage'))
const Settings = lazy(() => import('@/features/settings/SettingsPage'))

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      {/* First-run admin creation (real mode). Turn off with ENABLE_FIRST_ADMIN_SETUP in src/config.ts */}
      {ENABLE_FIRST_ADMIN_SETUP && !USE_MOCK && <Route path="/setup" element={<SetupPage />} />}
      <Route element={<RequireAuth />}>
        <Route index element={<Gate area="dashboard"><Dashboard /></Gate>} />
        <Route path="pos" element={<Gate area="pos"><Pos /></Gate>} />
        <Route path="documents" element={<Gate area="documents"><Documents /></Gate>} />
        <Route path="returns" element={<Gate area="returns"><Returns /></Gate>} />
        <Route path="products" element={<Gate area="productsRead"><Products /></Gate>} />
        <Route path="suppliers" element={<Gate area="suppliers"><Suppliers /></Gate>} />
        <Route path="clients" element={<Gate area="clientsRead"><Clients /></Gate>} />
        <Route path="credits" element={<Gate area="finance"><Credits /></Gate>} />
        <Route path="ledger" element={<Gate area="finance"><Ledger /></Gate>} />
        <Route path="expenses" element={<Gate area="finance"><Expenses /></Gate>} />
        <Route path="notifications" element={<Gate area="notifications"><Notifications /></Gate>} />
        <Route path="users" element={<Gate area="users"><Users /></Gate>} />
        <Route path="settings" element={<Gate area="settings"><Settings /></Gate>} />
        <Route path="forbidden" element={<Forbidden />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      <Route path="/index.html" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
