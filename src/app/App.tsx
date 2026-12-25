import { Component, type ErrorInfo, type ReactNode } from 'react'
import { HashRouter, Link, Route, Routes } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { ThemeProvider } from '@aws-amplify/ui-react'
import { mediVaultAmplifyTheme } from '../ui/amplifyTheme'
import { ClockProvider } from './ClockContext'
import { ProfileProvider } from './ProfileContext'
import { SessionProvider } from './SessionContext'
import { AppShell } from './AppShell'
import { OverviewPage } from '../features/overview/OverviewPage'
import { RecordsPage } from '../features/records/RecordsPage'
import { RecordViewerPage } from '../features/records/RecordViewerPage'
import { TrackingPage } from '../features/tracking/TrackingPage'
import { TimelinePage } from '../features/timeline/TimelinePage'
import { SharingPage } from '../features/sharing/SharingPage'
import { PackDetailPage } from '../features/sharing/PackDetailPage'
import { RemindersProvider } from '../features/reminders/RemindersContext'
import { RemindersPage } from '../features/reminders/RemindersPage'
import { AuthPage } from '../features/auth/AuthPage'
import { Button, EmptyState } from '../ui/primitives'

interface ErrorBoundaryState {
  hasError: boolean
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    void _error
    void _info
    // Keep error handling local; never send reports externally
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F4F7FB] p-6">
          <EmptyState
            icon={<AlertTriangle className="h-5 w-5" aria-hidden="true" />}
            title="Something went wrong"
            description="Reload the page to continue."
            action={
              <Button variant="primary" onClick={() => window.location.reload()}>
                Reload page
              </Button>
            }
          />
        </div>
      )
    }
    return this.props.children
  }
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/auth" element={<AuthPage initialMode="login" />} />
      <Route path="/login" element={<AuthPage initialMode="login" />} />
      <Route path="/signup" element={<AuthPage initialMode="signup" />} />
      <Route
        path="*"
        element={
          <AppShell>
            <Routes>
              <Route path="/" element={<OverviewPage />} />
              <Route path="/records" element={<RecordsPage />} />
              <Route path="/records/:regionId" element={<RecordsPage />} />
              <Route path="/records/:regionId/:categoryId" element={<RecordsPage />} />
              <Route path="/record/:id" element={<RecordViewerPage />} />
              <Route path="/tracking" element={<TrackingPage />} />
              <Route path="/timeline" element={<TimelinePage />} />
              <Route path="/visit-pack" element={<SharingPage />} />
              <Route path="/sharing" element={<SharingPage />} />
              <Route path="/reminders" element={<RemindersPage />} />
              <Route path="/pack/:id" element={<PackDetailPage />} />
              <Route
                path="*"
                element={
                  <EmptyState
                    title="Page not found"
                    description="The page you followed could not be found."
                    action={
                      <Link to="/">
                        <Button variant="primary">Return to Overview</Button>
                      </Link>
                    }
                  />
                }
              />
            </Routes>
          </AppShell>
        }
      />
    </Routes>
  )
}

export function App() {
  return (
    <ThemeProvider theme={mediVaultAmplifyTheme}>
      <AppErrorBoundary>
        <ClockProvider>
          <ProfileProvider>
            <SessionProvider initialMode="sample">
              <RemindersProvider>
                <HashRouter>
                  <AppRoutes />
                </HashRouter>
              </RemindersProvider>
            </SessionProvider>
          </ProfileProvider>
        </ClockProvider>
      </AppErrorBoundary>
    </ThemeProvider>
  )
}
export default App
