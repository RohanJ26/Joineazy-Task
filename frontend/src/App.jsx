import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './auth'
import { Shell } from './components/Shell'
import { PageLoader } from './components/ui'
import { LoginPage, RegisterPage } from './pages/Auth'
import { GroupPage } from './pages/GroupPage'
import { StudentDashboard } from './pages/student/Dashboard'
import { StudentAssignments } from './pages/student/Assignments'
import { StudentCoursePage } from './pages/student/CoursePage'
import { StudentAssignmentPage } from './pages/student/AssignmentPage'
import { ProfessorDashboard } from './pages/professor/Dashboard'
import { ProfessorAssignments } from './pages/professor/Assignments'
import { ProfessorCoursePage } from './pages/professor/CoursePage'
import { ProfessorAssignmentPage } from './pages/professor/AssignmentDetail'
import { AssignmentForm } from './pages/professor/AssignmentForm'
import { CourseForm } from './pages/professor/CourseForm'

function RequireAuth({ role, children }) {
  const { user, ready } = useAuth()
  const location = useLocation()

  if (!ready) return <PageLoader />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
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
        <Route path="/" element={<StudentDashboard />} />
        <Route path="/assignments" element={<StudentAssignments />} />
        <Route path="/courses/:id" element={<StudentCoursePage />} />
        <Route path="/assignments/:id" element={<StudentAssignmentPage />} />
        <Route path="/groups/:id" element={<GroupPage />} />
      </Route>

      <Route
        element={
          <RequireAuth role="admin">
            <Shell />
          </RequireAuth>
        }
      >
        <Route path="/admin" element={<ProfessorDashboard />} />
        <Route path="/admin/assignments" element={<ProfessorAssignments />} />
        <Route path="/admin/assignments/new" element={<AssignmentForm />} />
        <Route path="/admin/assignments/:id" element={<ProfessorAssignmentPage />} />
        <Route path="/admin/assignments/:id/edit" element={<AssignmentForm />} />
        <Route path="/admin/courses/new" element={<CourseForm />} />
        <Route path="/admin/courses/:id" element={<ProfessorCoursePage />} />
        <Route path="/admin/courses/:id/edit" element={<CourseForm />} />
        <Route path="/admin/groups/:id" element={<GroupPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
