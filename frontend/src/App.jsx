import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, getDefaultRouteForRole, useAuth } from './context/AuthContext';
import RoleRouteGuard from './context/RoleRouteGuard';

// Pages are code-split so each role only downloads the screens it opens.
const LoginPage = lazy(() => import('./pages/LoginPage'));
const DepartmentsPage = lazy(() => import('./pages/admin/DepartmentsPage'));
const EmployeesPage = lazy(() => import('./pages/admin/EmployeesPage'));
const PositionsPage = lazy(() => import('./pages/admin/PositionsPage'));
const TrainingParticipationsPage = lazy(() => import('./pages/admin/TrainingParticipationsPage'));
const TrainingsPage = lazy(() => import('./pages/admin/TrainingsPage'));
const CompetenciesPage = lazy(() => import('./pages/employee/CompetenciesPage'));
const EmployeeDashboardPage = lazy(() => import('./pages/employee/EmployeeDashboardPage'));
const SafetyIncidentsPage = lazy(() => import('./pages/employee/SafetyIncidentsPage'));
const SurveysPage = lazy(() => import('./pages/employee/SurveysPage'));
const WorkLogsPage = lazy(() => import('./pages/employee/WorkLogsPage'));
const WorkplaceIssuesPage = lazy(() => import('./pages/employee/WorkplaceIssuesPage'));
const AnalyticsTrendsPage = lazy(() => import('./pages/manager/AnalyticsTrendsPage'));
const ManagerDashboardPage = lazy(() => import('./pages/manager/ManagerDashboardPage'));
const RecommendationsAndActionsPage = lazy(() => import('./pages/manager/RecommendationsAndActionsPage'));
const TaskAssignmentsPage = lazy(() => import('./pages/manager/TaskAssignmentsPage'));
const TasksPage = lazy(() => import('./pages/manager/TasksPage'));
const WorkConditionReportsPage = lazy(() => import('./pages/manager/WorkConditionReportsPage'));
const WorkloadRiskPage = lazy(() => import('./pages/manager/WorkloadRiskPage'));

function PageFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background" role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <span className="size-5 animate-spin rounded-full border-2 border-border border-t-primary" />
        Memuat halaman...
      </div>
    </div>
  );
}

function HomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <TooltipProvider delayDuration={150}>
        <AuthProvider>
          <BrowserRouter>
        <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<HomeRedirect />} />
          <Route path="/login" element={<LoginPage />} />

          <Route
            path="/admin/employees"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <EmployeesPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/dashboard"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <ManagerDashboardPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/departments"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <DepartmentsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/positions"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <PositionsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/tasks"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <TasksPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/task-assignments"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <TaskAssignmentsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/trainings"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <TrainingsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/training-participations"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <TrainingParticipationsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/competencies"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <CompetenciesPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/surveys"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <SurveysPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/workplace-issues"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <WorkplaceIssuesPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/safety-incidents"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <SafetyIncidentsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/work-logs"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <WorkLogsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/workload-risk"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <WorkloadRiskPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/analytics-trends"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <AnalyticsTrendsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/reports"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <WorkConditionReportsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/recommendations"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <RecommendationsAndActionsPage initialTab="recommendations" />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/admin/improvement-actions"
            element={
              <RoleRouteGuard allowedRoles={['admin']}>
                <RecommendationsAndActionsPage initialTab="actions" />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/employees"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <EmployeesPage readOnly />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/dashboard"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <ManagerDashboardPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/departments"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <DepartmentsPage readOnly />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/positions"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <PositionsPage readOnly />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/tasks"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <TasksPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/task-assignments"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <TaskAssignmentsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/trainings"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <TrainingsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/training-participations"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <TrainingParticipationsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/competencies"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <CompetenciesPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/surveys"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <SurveysPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/workplace-issues"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <WorkplaceIssuesPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/safety-incidents"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <SafetyIncidentsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/work-logs"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <WorkLogsPage readOnly />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/workload-risk"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <WorkloadRiskPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/analytics-trends"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <AnalyticsTrendsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/reports"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <WorkConditionReportsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/recommendations"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <RecommendationsAndActionsPage initialTab="recommendations" />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/manager/improvement-actions"
            element={
              <RoleRouteGuard allowedRoles={['manager']}>
                <RecommendationsAndActionsPage initialTab="actions" />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/employee/dashboard"
            element={
              <RoleRouteGuard allowedRoles={['employee']}>
                <EmployeeDashboardPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/employee/tasks"
            element={
              <RoleRouteGuard allowedRoles={['employee']}>
                <TasksPage readOnly />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/employee/task-assignments"
            element={
              <RoleRouteGuard allowedRoles={['employee']}>
                <TaskAssignmentsPage readOnly />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/employee/training-participations"
            element={
              <RoleRouteGuard allowedRoles={['employee']}>
                <TrainingParticipationsPage readOnly />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/employee/competencies"
            element={
              <RoleRouteGuard allowedRoles={['employee']}>
                <CompetenciesPage readOnly />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/employee/surveys"
            element={
              <RoleRouteGuard allowedRoles={['employee']}>
                <SurveysPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/employee/workplace-issues"
            element={
              <RoleRouteGuard allowedRoles={['employee']}>
                <WorkplaceIssuesPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/employee/safety-incidents"
            element={
              <RoleRouteGuard allowedRoles={['employee']}>
                <SafetyIncidentsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/employee/work-logs"
            element={
              <RoleRouteGuard allowedRoles={['employee']}>
                <WorkLogsPage />
              </RoleRouteGuard>
            }
          />

          <Route
            path="/employee/workload-risk"
            element={
              <RoleRouteGuard allowedRoles={['employee']}>
                <WorkloadRiskPage />
              </RoleRouteGuard>
            }
          />

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster position="top-right" richColors closeButton />
    </AuthProvider>
    </TooltipProvider>
    </ThemeProvider>
  );
}
