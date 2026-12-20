import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth'
import { Shell } from './components/Shell'
import { LoginPage, RegisterPage } from './pages/Login'
import { StudentHome } from './pages/student/Home'
import { GroupPage } from './pages/student/GroupPage'
import { AssignmentPage } from './pages/student/AssignmentPage'
import { AdminHome } from './pages/admin/Home'
import { AssignmentForm } from './pages/admin/AssignmentForm'
import { GroupsPage } from './pages/admin/GroupsPage'

function RequireAuth({ role, children }) {
  const { user, ready } = useAuth()
  if (!ready) return <p className="p-8 text-sm text-muted">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (role && user.role !== role) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />
  }
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route
        element={
          <RequireAuth role="student">
            <Shell />
          </RequireAuth>
        }
      >
        <Route path="/" element={<StudentHome />} />
        <Route path="/groups/:id" element={<GroupPage />} />
        <Route path="/assignments/:id" element={<AssignmentPage />} />
      </Route>
      <Route
        element={
          <RequireAuth role="admin">
            <Shell />
          </RequireAuth>
        }
      >
        <Route path="/admin" element={<AdminHome />} />
        <Route path="/admin/groups" element={<GroupsPage />} />
        <Route path="/admin/assignments/new" element={<AssignmentForm />} />
        <Route path="/admin/assignments/:id" element={<AssignmentPage />} />
        <Route path="/admin/assignments/:id/edit" element={<AssignmentForm />} />
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
