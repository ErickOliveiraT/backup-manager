import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
import { CloudCheck } from 'lucide-react'
import { Navbar } from './components/Navbar'
import { Dashboard } from './pages/Dashboard'
import { DevicesPage } from './pages/DevicesPage'
import { TasksPage } from './pages/TasksPage'
import { EventsPage } from './pages/EventsPage'
import { LoginPage } from './pages/LoginPage'
import { SettingsPage } from './pages/SettingsPage'
import { WebhooksPage } from './pages/WebhooksPage'
import { LastUpdatedProvider } from './context/LastUpdatedContext'
import { useEffect, useState } from 'react'
import { waitForAuth } from './services/auth'

function AppFooter() {
  return (
    <footer className="border-t border-line px-6 py-4 flex flex-col sm:flex-row gap-2 items-center justify-between text-xs text-gray-600 max-w-[1600px] w-full mx-auto">
      <span>Status is calculated based on the last event received for each task.</span>
      <div className="flex items-center gap-2">
        <CloudCheck size={13} className="text-blue-400/70" />
        <span>Backup Manager v2.0.0</span>
      </div>
    </footer>
  )
}

function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-app text-gray-100 flex flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      <AppFooter />
    </div>
  )
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<'loading' | 'in' | 'out'>('loading')
  useEffect(() => {
    void waitForAuth().then((u) => setState(u ? 'in' : 'out'))
  }, [])
  if (state === 'loading') return <div className="min-h-screen bg-app" />
  if (state === 'out') return <Navigate to="/login" replace />
  return <>{children}</>
}

const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <Layout>
          <Dashboard />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: '/devices',
    element: (
      <ProtectedRoute>
        <Layout>
          <DevicesPage />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: '/tasks',
    element: (
      <ProtectedRoute>
        <Layout>
          <TasksPage />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: '/events',
    element: (
      <ProtectedRoute>
        <Layout>
          <EventsPage />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: '/webhooks',
    element: (
      <ProtectedRoute>
        <Layout>
          <WebhooksPage />
        </Layout>
      </ProtectedRoute>
    ),
  },
  {
    path: '/settings',
    element: (
      <ProtectedRoute>
        <Layout>
          <SettingsPage />
        </Layout>
      </ProtectedRoute>
    ),
  },
])

export default function App() {
  return (
    <LastUpdatedProvider>
      <RouterProvider router={router} />
    </LastUpdatedProvider>
  )
}
