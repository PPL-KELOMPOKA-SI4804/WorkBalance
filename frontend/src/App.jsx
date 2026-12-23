import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { PersistentAppShell } from './components/AppShell';
import { KeepAliveRoutes } from './components/KeepAliveRoutes';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, getDefaultRouteForRole, useAuth } from './context/AuthContext';
import { WorkspaceShellProvider } from './context/WorkspaceShellContext';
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

const WORKSPACE_ROUTES = [
  // Admin routes
  { key: 'admin-employees', path: '/admin/employees', allowedRoles: ['admin'], element: <EmployeesPage /> },
  { key: 'admin-dashboard', path: '/admin/dashboard', allowedRoles: ['admin'], element: <ManagerDashboardPage /> },
  { key: 'admin-departments', path: '/admin/departments', allowedRoles: ['admin'], element: <DepartmentsPage /> },
  { key: 'admin-positions', path: '/admin/positions', allowedRoles: ['admin'], element: <PositionsPage /> },
  { key: 'admin-tasks', path: '/admin/tasks', allowedRoles: ['admin'], element: <TasksPage /> },
  { key: 'admin-task-assignments', path: '/admin/task-assignments', allowedRoles: ['admin'], element: <TaskAssignmentsPage /> },
  { key: 'admin-trainings', path: '/admin/trainings', allowedRoles: ['admin'], element: <TrainingsPage /> },
  { key: 'admin-training-participations', path: '/admin/training-participations', allowedRoles: ['admin'], element: <TrainingParticipationsPage /> },
  { key: 'admin-competencies', path: '/admin/competencies', allowedRoles: ['admin'], element: <CompetenciesPage /> },
  { key: 'admin-surveys', path: '/admin/surveys', allowedRoles: ['admin'], element: <SurveysPage /> },
  { key: 'admin-workplace-issues', path: '/admin/workplace-issues', allowedRoles: ['admin'], element: <WorkplaceIssuesPage /> },
  { key: 'admin-safety-incidents', path: '/admin/safety-incidents', allowedRoles: ['admin'], element: <SafetyIncidentsPage /> },
  { key: 'admin-work-logs', path: '/admin/work-logs', allowedRoles: ['admin'], element: <WorkLogsPage /> },
  { key: 'admin-workload-risk', path: '/admin/workload-risk', allowedRoles: ['admin'], element: <WorkloadRiskPage /> },
  { key: 'admin-analytics-trends', path: '/admin/analytics-trends', allowedRoles: ['admin'], element: <AnalyticsTrendsPage /> },
  { key: 'admin-reports', path: '/admin/reports', allowedRoles: ['admin'], element: <WorkConditionReportsPage /> },
  {
    key: 'admin-recommendations-actions',
    paths: ['/admin/recommendations', '/admin/improvement-actions'],
    allowedRoles: ['admin'],
    element: <RecommendationsAndActionsPage />,
  },

  // Manager routes
  { key: 'manager-employees', path: '/manager/employees', allowedRoles: ['manager'], element: <EmployeesPage readOnly /> },
  { key: 'manager-dashboard', path: '/manager/dashboard', allowedRoles: ['manager'], element: <ManagerDashboardPage /> },
  { key: 'manager-departments', path: '/manager/departments', allowedRoles: ['manager'], element: <DepartmentsPage readOnly /> },
  { key: 'manager-positions', path: '/manager/positions', allowedRoles: ['manager'], element: <PositionsPage readOnly /> },
  { key: 'manager-tasks', path: '/manager/tasks', allowedRoles: ['manager'], element: <TasksPage /> },
  { key: 'manager-task-assignments', path: '/manager/task-assignments', allowedRoles: ['manager'], element: <TaskAssignmentsPage /> },
  { key: 'manager-trainings', path: '/manager/trainings', allowedRoles: ['manager'], element: <TrainingsPage /> },
  { key: 'manager-training-participations', path: '/manager/training-participations', allowedRoles: ['manager'], element: <TrainingParticipationsPage /> },
  { key: 'manager-competencies', path: '/manager/competencies', allowedRoles: ['manager'], element: <CompetenciesPage /> },
  { key: 'manager-surveys', path: '/manager/surveys', allowedRoles: ['manager'], element: <SurveysPage /> },
  { key: 'manager-workplace-issues', path: '/manager/workplace-issues', allowedRoles: ['manager'], element: <WorkplaceIssuesPage /> },
  { key: 'manager-safety-incidents', path: '/manager/safety-incidents', allowedRoles: ['manager'], element: <SafetyIncidentsPage /> },
  { key: 'manager-work-logs', path: '/manager/work-logs', allowedRoles: ['manager'], element: <WorkLogsPage readOnly /> },
  { key: 'manager-workload-risk', path: '/manager/workload-risk', allowedRoles: ['manager'], element: <WorkloadRiskPage /> },
  { key: 'manager-analytics-trends', path: '/manager/analytics-trends', allowedRoles: ['manager'], element: <AnalyticsTrendsPage /> },
  { key: 'manager-reports', path: '/manager/reports', allowedRoles: ['manager'], element: <WorkConditionReportsPage /> },
  {
    key: 'manager-recommendations-actions',
    paths: ['/manager/recommendations', '/manager/improvement-actions'],
    allowedRoles: ['manager'],
    element: <RecommendationsAndActionsPage />,
  },

  // Employee routes
  { key: 'employee-dashboard', path: '/employee/dashboard', allowedRoles: ['employee'], element: <EmployeeDashboardPage /> },
  { key: 'employee-tasks', path: '/employee/tasks', allowedRoles: ['employee'], element: <TasksPage readOnly /> },
  { key: 'employee-task-assignments', path: '/employee/task-assignments', allowedRoles: ['employee'], element: <TaskAssignmentsPage readOnly /> },
  { key: 'employee-training-participations', path: '/employee/training-participations', allowedRoles: ['employee'], element: <TrainingParticipationsPage readOnly /> },
  { key: 'employee-competencies', path: '/employee/competencies', allowedRoles: ['employee'], element: <CompetenciesPage readOnly /> },
  { key: 'employee-surveys', path: '/employee/surveys', allowedRoles: ['employee'], element: <SurveysPage /> },
  { key: 'employee-workplace-issues', path: '/employee/workplace-issues', allowedRoles: ['employee'], element: <WorkplaceIssuesPage /> },
  { key: 'employee-safety-incidents', path: '/employee/safety-incidents', allowedRoles: ['employee'], element: <SafetyIncidentsPage /> },
  { key: 'employee-work-logs', path: '/employee/work-logs', allowedRoles: ['employee'], element: <WorkLogsPage /> },
  { key: 'employee-workload-risk', path: '/employee/workload-risk', allowedRoles: ['employee'], element: <WorkloadRiskPage /> },
];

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

function AuthenticatedWorkspace() {
  return (
    <RoleRouteGuard allowedRoles={['admin', 'manager', 'employee']}>
      <WorkspaceShellProvider>
        <PersistentAppShell>
          <KeepAliveRoutes routes={WORKSPACE_ROUTES} fallback={<HomeRedirect />} />
        </PersistentAppShell>
      </WorkspaceShellProvider>
    </RoleRouteGuard>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <TooltipProvider delayDuration={150}>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<HomeRedirect />} />
              <Route
                path="/login"
                element={
                  <Suspense fallback={<PageFallback />}>
                    <LoginPage />
                  </Suspense>
                }
              />
              <Route path="/*" element={<AuthenticatedWorkspace />} />
            </Routes>
          </BrowserRouter>
          <Toaster position="top-right" richColors closeButton />
        </AuthProvider>
      </TooltipProvider>
    </ThemeProvider>
  );
}
