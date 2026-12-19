import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Award, ClipboardCheck, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { markWorkspaceMutated } from '@/context/WorkspaceShellContext';
import { useRefetchOnFocus } from '@/hooks/useRefetchOnFocus';
import { formatScore, toApiDate, toISODateLocal } from '@/lib/format';
import { extractApiError } from '@/services/api';
import { surveyService } from '@/services/surveyService';
import { taskAssignmentService } from '@/services/taskAssignmentService';
import { trainingParticipationService } from '@/services/trainingParticipationService';
import { workloadRiskService } from '@/services/workloadRiskService';
import { workLogService } from '@/services/workLogService';
import {
  buildRecentDailyChartData,
  getDeadlineBadge,
} from './dashboardUtils';

export function useEmployeeDashboard({ employee }) {
  const normalWeeklyHours = Number(employee?.employment_type?.normal_weekly_hours || 40);
  const workDaysPerWeek = Number(employee?.employment_type?.work_days_per_week || 5);
  const dailyLimit = workDaysPerWeek >= 6 ? 7 : 8;

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [workLogs, setWorkLogs] = useState([]);
  const [logSummary, setLogSummary] = useState({});
  const [assignments, setAssignments] = useState([]);
  const [riskRow, setRiskRow] = useState(null);
  const [trainingsCount, setTrainingsCount] = useState(0);
  const [pendingSurveysCount, setPendingSurveysCount] = useState(0);

  const [logSheetOpen, setLogSheetOpen] = useState(false);
  const [logSubmitting, setLogSubmitting] = useState(false);
  const [logFormError, setLogFormError] = useState('');
  const [logForm, setLogForm] = useState({
    task_assignment_id: '',
    work_date: toISODateLocal(),
    hours_spent: '2',
    activity_description: '',
  });

  const loadWorkspace = useCallback(async (options) => {
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoading(true);
      setErrorMsg('');
    }

    try {
      const [logsRes, assignRes, riskRes, trainingRes, surveyRes] = await Promise.allSettled([
        workLogService.getWorkLogs(),
        taskAssignmentService.getTaskAssignments(),
        workloadRiskService.getWorkloadRisks(),
        trainingParticipationService.getTrainingParticipations(),
        surveyService.getSurveys(),
      ]);

      const allFailed = [logsRes, assignRes, riskRes].every((r) => r.status === 'rejected');
      if (allFailed) {
        if (!silent) {
          setErrorMsg(
            extractApiError(logsRes.reason, 'Gagal memuat ringkasan ruang kerja pegawai.').message
          );
        }
        return;
      }

      if (logsRes.status === 'fulfilled' && logsRes.value) {
        setWorkLogs(logsRes.value.work_logs || []);
        setLogSummary(logsRes.value.summary || {});
      }

      if (assignRes.status === 'fulfilled' && assignRes.value) {
        setAssignments(assignRes.value.assignments || []);
      }

      if (riskRes.status === 'fulfilled' && riskRes.value) {
        const list = riskRes.value.workload_risks || [];
        setRiskRow(list[0] || null);
      }

      if (trainingRes.status === 'fulfilled' && trainingRes.value) {
        const participations =
          trainingRes.value.participations ||
          trainingRes.value.training_participations ||
          [];
        setTrainingsCount(participations.length);
      }

      if (surveyRes.status === 'fulfilled' && surveyRes.value) {
        const surveys = surveyRes.value.surveys || [];
        const summaryPending = surveyRes.value.summary?.my_pending_count;
        const pending =
          typeof summaryPending === 'number'
            ? summaryPending
            : surveys.filter((s) => s.is_active && !s.my_response).length;
        setPendingSurveysCount(pending);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  useRefetchOnFocus(() => loadWorkspace({ silent: true }));

  const activeAssignments = useMemo(
    () => assignments.filter((a) => a.status !== 'completed' && a.status !== 'cancelled'),
    [assignments]
  );

  const urgentAssignmentsCount = useMemo(
    () => activeAssignments.filter((a) => Boolean(getDeadlineBadge(a.deadline, a.status))).length,
    [activeAssignments]
  );

  const dailyChartData = useMemo(
    () => buildRecentDailyChartData(workLogs, dailyLimit),
    [workLogs, dailyLimit]
  );

  const currentWeekHours = Number(
    riskRow?.metrics?.weekly_hours_total ?? logSummary.current_week_hours ?? 0
  );
  const weeklyHoursPct = Math.min(100, Math.round((currentWeekHours / normalWeeklyHours) * 100));

  const heroMetrics = useMemo(
    () => [
      {
        key: 'week-hours',
        label: 'Jam Minggu Ini',
        value: formatScore(currentWeekHours || 0, '0.0', 1),
        unit: `/ ${normalWeeklyHours}j`,
        icon: Clock,
        status:
          currentWeekHours >= 55
            ? 'high'
            : currentWeekHours > normalWeeklyHours
              ? 'medium'
              : 'low',
        statusLabel:
          currentWeekHours >= 55
            ? 'Melebihi PP 35'
            : currentWeekHours > normalWeeklyHours
              ? 'Ada lembur'
              : 'Batas sehat',
        hint: `${weeklyHoursPct}%`,
      },
      {
        key: 'my-risk',
        label: 'Workload Risk Saya',
        value: riskRow ? formatScore(riskRow.final_score || 0, '0.0', 1) : '-',
        unit: riskRow ? '/ 100' : undefined,
        icon: Activity,
        status: riskRow?.risk_category || 'neutral',
        statusLabel: riskRow ? undefined : 'Belum dihitung',
      },
      {
        key: 'active-tasks',
        label: 'Penugasan Aktif',
        value: activeAssignments.length,
        unit: 'tugas',
        icon: ClipboardCheck,
        hint:
          urgentAssignmentsCount > 0
            ? `${urgentAssignmentsCount} tenggat dekat`
            : 'Tenggat terkendali',
      },
      {
        key: 'trainings',
        label: 'Pelatihan',
        value: trainingsCount,
        unit: 'diikuti',
        icon: Award,
        hint:
          pendingSurveysCount > 0
            ? `${pendingSurveysCount} survei belum diisi`
            : 'Semua survei terisi',
      },
    ],
    [
      currentWeekHours,
      normalWeeklyHours,
      weeklyHoursPct,
      riskRow,
      activeAssignments.length,
      urgentAssignmentsCount,
      trainingsCount,
      pendingSurveysCount,
    ]
  );

  const subIndicators = useMemo(
    () =>
      riskRow
        ? [
            { label: 'Waktu Kerja', score: riskRow.weekly_hours_score },
            { label: 'Lembur', score: riskRow.overtime_score },
            { label: 'Beban Tugas', score: riskRow.task_load_score },
            { label: 'Tekanan Tenggat', score: riskRow.deadline_pressure_score },
          ]
        : [],
    [riskRow]
  );

  const openQuickLogSheet = useCallback((assignment = null) => {
    setLogFormError('');
    setLogForm({
      task_assignment_id: assignment?.id ? String(assignment.id) : '',
      work_date: toISODateLocal(),
      hours_spent: '2',
      activity_description: assignment?.task?.title
        ? `Pengerjaan: ${assignment.task.title}`
        : '',
    });
    setLogSheetOpen(true);
  }, []);

  const handleQuickLogSubmit = useCallback(
    async (event) => {
      event.preventDefault();
      setLogFormError('');

      if (!logForm.work_date) {
        setLogFormError('Tanggal kerja wajib diisi.');
        return;
      }

      setLogSubmitting(true);

      try {
        await workLogService.createWorkLog({
          employee_id: employee?.id,
          task_assignment_id: logForm.task_assignment_id
            ? Number(logForm.task_assignment_id)
            : null,
          work_date: toApiDate(logForm.work_date),
          hours_spent: Number(logForm.hours_spent),
          activity_description: logForm.activity_description.trim(),
        });
        toast.success('Log kerja tersimpan.');
        setLogSheetOpen(false);
        markWorkspaceMutated('work-logs');
        await loadWorkspace({ silent: true });
      } catch (err) {
        setLogFormError(
          extractApiError(err, 'Gagal menyimpan log kerja. Periksa isian Anda.').message
        );
      } finally {
        setLogSubmitting(false);
      }
    },
    [employee?.id, loadWorkspace, logForm]
  );

  return {
    normalWeeklyHours,
    workDaysPerWeek,
    dailyLimit,
    loading,
    errorMsg,
    workLogs,
    riskRow,
    activeAssignments,
    dailyChartData,
    heroMetrics,
    subIndicators,
    loadWorkspace,
    logSheetOpen,
    setLogSheetOpen,
    logSubmitting,
    logFormError,
    logForm,
    setLogForm,
    openQuickLogSheet,
    handleQuickLogSubmit,
  };
}
