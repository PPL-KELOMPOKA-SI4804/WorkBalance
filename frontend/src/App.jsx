import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { PersistentAppShell } from './components/AppShell';
import { KeepAliveRoutes } from './components/KeepAliveRoutes';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider, getDefaultRouteForRole, useAuth } from './context/AuthContext';
import RoleRouteGuard from './context/RoleRouteGuard';
import { WorkspaceShellProvider } from './context/WorkspaceShellContext';
import LoginPage from './pages/LoginPage';
import DepartmentsPage from './pages/admin/DepartmentsPage';
import EmployeesPage from './pages/admin/EmployeesPage';
import PositionsPage from './pages/admin/PositionsPage';
import TrainingParticipationsPage from './pages/admin/TrainingParticipationsPage';
import TrainingsPage from './pages/admin/TrainingsPage';
import CompetenciesPage from './pages/employee/CompetenciesPage';
import EmployeeDashboardPage from './pages/employee/EmployeeDashboardPage';
import SafetyIncidentsPage from './pages/employee/SafetyIncidentsPage';
import SurveysPage from './pages/employee/SurveysPage';
import WorkLogsPage from './pages/employee/WorkLogsPage';
import WorkplaceIssuesPage from './pages/employee/WorkplaceIssuesPage';
import AnalyticsTrendsPage from './pages/manager/AnalyticsTrendsPage';
import ManagerDashboardPage from './pages/manager/ManagerDashboardPage';
import RecommendationsAndActionsPage from './pages/manager/RecommendationsAndActionsPage';
import TaskAssignmentsPage from './pages/manager/TaskAssignmentsPage';
import TasksPage from './pages/manager/TasksPage';
import WorkConditionReportsPage from './pages/manager/WorkConditionReportsPage';
import WorkloadRiskPage from './pages/manager/WorkloadRiskPage';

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
    key: 'admin-recommendations',
    path: '/admin/recommendations',
    allowedRoles: ['admin'],
    element: <RecommendationsAndActionsPage initialTab="recommendations" />,
  },
  {
    key: 'admin-improvement-actions',
    path: '/admin/improvement-actions',
    allowedRoles: ['admin'],
    element: <RecommendationsAndActionsPage initialTab="actions" />,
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
    key: 'manager-recommendations',
    path: '/manager/recommendations',
    allowedRoles: ['manager'],
    element: <RecommendationsAndActionsPage initialTab="recommendations" />,
  },
  {
    key: 'manager-improvement-actions',
    path: '/manager/improvement-actions',
    allowedRoles: ['manager'],
    element: <RecommendationsAndActionsPage initialTab="actions" />,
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
              <Route path="/login" element={<LoginPage />} />
              <Route path="/*" element={<AuthenticatedWorkspace />} />
            </Routes>
          </BrowserRouter>
          <Toaster position="top-right" richColors closeButton />
        </AuthProvider>
      </TooltipProvider>
    </ThemeProvider>
  );
}
