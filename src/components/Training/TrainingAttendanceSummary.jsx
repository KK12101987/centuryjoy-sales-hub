import React, { useState, useMemo } from 'react';
import { useData } from '../../context/DataContext';
import { ROLES, isDeveloperUser } from '../../utils/auth';
import { normalizeBatch, normalizeTeamName, calcRecordAttendance, isSundayDate, getWeekdayLabel } from '../../utils/trainingHelpers';
import { canonicalNameKey } from '../../utils/attendanceHelpers';
import { GraduationCap, CalendarDays } from 'lucide-react';

function normalizeSummaryRmKey(name = '') {
  const c = canonicalNameKey(name);
  if (c === 'shreyadiwanji') return 'sreyadiwanji';
  return c || String(name || '').toLowerCase().trim();
}

const ATT_PILL = {
  P: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40',
  HD: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40',
  A: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40',
  WO: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40',
  '': 'bg-slate-100 dark:bg-slate-800/60 text-slate-400 border-slate-200 dark:border-slate-700',
};

export default function TrainingAttendanceSummary({ scopedManager = '', scopedPod = null }) {
  const { trainingBatches, rmDirectory, currentUser } = useData();
  const [selectedBatchId, setSelectedBatchId] = useState(null);

  const isAdmin = currentUser?.role === ROLES.ADMIN || isDeveloperUser(currentUser);
  const isCaptain = currentUser?.role === ROLES.CAPTAIN;
  const isManager = currentUser?.role === ROLES.MANAGER;

  const podCap = scopedPod?.captain || scopedPod?.captainName || '';
  const podTeam = scopedPod?.team || scopedPod?.teamName || '';

  const allowedRmSet = useMemo(() => {
    const set = new Set();
    const normPodTeam = normalizeTeamName(podTeam).toLowerCase();
    const normPodCap = String(podCap || '').toLowerCase().trim();
    const normScopedMgr = String(scopedManager || '').toLowerCase().trim();
    const normUserCap = String(currentUser?.captainKey || '').toLowerCase().trim();
    const normUserTeam = normalizeTeamName(currentUser?.teamName || '').toLowerCase();
    const normUserMgr = String(currentUser?.managerKey || '').toLowerCase().trim();

    (rmDirectory || []).forEach((r) => {
      const name = normalizeSummaryRmKey(r.rm_name);
      if (!name) return;
      const rCap = String(r.captain_name || '').toLowerCase().trim();
      const rTeam = normalizeTeamName(r.team_name || '').toLowerCase();
      const rMgr = String(r.manager_name || '').toLowerCase().trim();

      if (normPodCap || normPodTeam) {
        const capMatch = normPodCap && rCap === normPodCap;
        const teamMatch = normPodTeam && rTeam === normPodTeam;
        if (capMatch || teamMatch) set.add(name);
      } else if (isCaptain) {
        if ((normUserCap && rCap === normUserCap) || (normUserTeam && rTeam === normUserTeam)) {
          set.add(name);
        }
      } else if (isManager) {
        if (normUserMgr && rMgr === normUserMgr) {
          set.add(name);
        }
      } else if (normScopedMgr && normScopedMgr !== 'all divisions') {
        if (rMgr === normScopedMgr) set.add(name);
      } else if (isAdmin) {
        set.add(name);
      }
    });
    return set;
  }, [rmDirectory, podCap, podTeam, scopedManager, isCaptain, isManager, isAdmin, currentUser]);

  const scopedBatches = useMemo(() => {
    const normPodTeam = normalizeTeamName(podTeam).toLowerCase();
    const normPodCap = String(podCap || '').toLowerCase().trim();
    const normScopedMgr = String(scopedManager || '').toLowerCase().trim();
    const normUserCap = String(currentUser?.captainKey || '').toLowerCase().trim();
    const normUserTeam = normalizeTeamName(currentUser?.teamName || '').toLowerCase();
    const normUserMgr = String(currentUser?.managerKey || '').toLowerCase().trim();

    return (trainingBatches || [])
      .map(normalizeBatch)
      .map((batch) => {
        const scopedRecords = batch.records.filter((rec) => {
          if (isAdmin && !scopedPod && (!scopedManager || scopedManager === 'All Divisions')) {
            return true;
          }
          const recName = normalizeSummaryRmKey(rec.rmName);
          if (recName && allowedRmSet.has(recName)) return true;

          const recTeam = normalizeTeamName(rec.team || '').toLowerCase();
          const recCap = String(rec.captain || '').toLowerCase().trim();
          const recMgr = String(rec.manager || '').toLowerCase().trim();

          if (normPodCap || normPodTeam) {
            return (
              (normPodCap && recCap === normPodCap) ||
              (normPodTeam && recTeam === normPodTeam)
            );
          }
          if (isCaptain) {
            return (
              (normUserCap && recCap === normUserCap) ||
              (normUserTeam && recTeam === normUserTeam)
            );
          }
          if (isManager) {
            return Boolean(normUserMgr && recMgr === normUserMgr);
          }
          if (normScopedMgr && normScopedMgr !== 'all divisions') {
            return recMgr === normScopedMgr;
          }
          return false;
        });
        return { ...batch, records: scopedRecords };
      })
      .filter((b) => b.records.length > 0 || (isAdmin && !scopedPod && (!scopedManager || scopedManager === 'All Divisions')))
      .sort((a, b) => new Date(b.createdAt || b.startDate) - new Date(a.createdAt || a.startDate));
  }, [trainingBatches, allowedRmSet, isAdmin, isCaptain, isManager, scopedPod, podCap, podTeam, scopedManager, currentUser]);

  const activeBatch = useMemo(() => {
    if (scopedBatches.length === 0) return null;
    return scopedBatches.find((b) => b.id === selectedBatchId) || scopedBatches[0];
  }, [scopedBatches, selectedBatchId]);

  return (
    <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-orange-500/10 border border-orange-200 dark:border-orange-800 flex items-center justify-center text-orange-600 dark:text-orange-400">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Training Batch Attendance (Team View)</span>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-300">
                {scopedBatches.length} {scopedBatches.length === 1 ? 'Batch' : 'Batches'}
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Per-day training attendance marked by HR / Trainer for your division &amp; calling team
            </p>
          </div>
        </div>

        {scopedBatches.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            {scopedBatches.map((b) => (
              <button
                key={b.id}
                onClick={() => setSelectedBatchId(b.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  activeBatch?.id === b.id
                    ? 'bg-orange-600 text-white border-orange-600'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-orange-400'
                }`}
              >
                <span className="font-mono mr-1.5">{b.batchNo}</span>
                <span>{b.batchName}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {!activeBatch ? (
        <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
          <CalendarDays className="w-8 h-8 mx-auto mb-2 text-slate-300 dark:text-slate-600" />
          No training attendance records found for this team scope yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <th className="px-3 py-2.5 text-left font-bold">RM Name</th>
                <th className="px-3 py-2.5 text-left font-semibold">Emp ID</th>
                <th className="px-3 py-2.5 text-left font-semibold">Team</th>
                {activeBatch.days.map((d, idx) => {
                  const isSun = isSundayDate(d);
                  const wk = getWeekdayLabel(d);
                  return (
                  <th key={d} className={`px-2.5 py-2 text-center font-semibold whitespace-nowrap ${isSun ? 'bg-sky-50/80 dark:bg-sky-950/30' : ''}`}>
                    <div>Day {idx + 1}{wk ? ` · ${wk}` : ''}</div>
                    <div className="text-[10px] font-mono text-slate-400">{d}</div>
                    {isSun ? (
                      <div className="text-[9px] font-bold text-sky-600 dark:text-sky-400">Week Off</div>
                    ) : activeBatch.dayTrainers?.[d] ? (
                      <div className="text-[9px] font-medium text-orange-600 dark:text-orange-400">
                        {activeBatch.dayTrainers[d].split(' ')[0]}
                      </div>
                    ) : null}
                  </th>
                  );
                })}
                <th className="px-3 py-2.5 text-center font-bold">Attended</th>
                <th className="px-3 py-2.5 text-center font-bold">Attendance %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {activeBatch.records.length === 0 ? (
                <tr>
                  <td colSpan={5 + activeBatch.days.length} className="px-4 py-6 text-center text-slate-500">
                    No trainees from this team in {activeBatch.batchNo}.
                  </td>
                </tr>
              ) : (
                activeBatch.records.map((rec) => {
                  const stats = calcRecordAttendance(rec, activeBatch.days);
                  return (
                    <tr key={rec.rmName} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">{rec.rmName}</td>
                      <td className="px-3 py-2.5 font-mono text-slate-500">{rec.employeeId || '—'}</td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">{rec.team || '—'}</td>
                      {activeBatch.days.map((d) => {
                        const code = rec.attendanceByDate?.[d] || '';
                        return (
                          <td key={d} className="px-2 py-2 text-center">
                            <span className={`inline-flex items-center justify-center w-8 h-6 rounded-md border font-bold text-[11px] ${ATT_PILL[code] || ATT_PILL['']}`}>
                              {code || '—'}
                            </span>
                          </td>
                        );
                      })}
                      <td className="px-3 py-2.5 text-center font-bold text-slate-800 dark:text-slate-200">
                        {stats.attendedDays} / {stats.totalDays}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`px-2 py-0.5 rounded-full font-bold ${
                          stats.pct >= 80
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : stats.pct >= 50
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        }`}>
                          {stats.pct}%
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
