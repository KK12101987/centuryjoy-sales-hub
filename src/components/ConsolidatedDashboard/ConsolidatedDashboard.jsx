import React, { useMemo } from 'react';
import { useData } from '../../context/DataContext';
import { formatINR, nf, fmtDuration } from '../../utils/formatters';
import { getPermittedModules } from '../../utils/auth';
import { 
  CreditCard, 
  PhoneCall, 
  CheckCircle2, 
  Award, 
  Activity,
  ChevronRight,
  IndianRupee,
  Ticket,
  ShieldCheck
} from 'lucide-react';

export default function ConsolidatedDashboard() {
  const { 
    tickets, 
    scopedTickets,
    telephony, 
    scopedTelephony,
    qaAudits, 
    scopedQaAudits,
    switchModule, 
    scopeFilter, 
    setScopeFilter,
    hierarchy,
    currentUser,
    publicModulesConfig,
    selectedMonth
  } = useData();

  const permittedModules = useMemo(
    () => getPermittedModules(currentUser, publicModulesConfig),
    [currentUser, publicModulesConfig]
  );

  // Filtered Datasets strictly scoped to user role, division, stream & selected month
  const filteredTickets = useMemo(() => {
    let base = scopedTickets || tickets;
    if (selectedMonth && selectedMonth !== 'all') {
      base = base.filter((t) => (t.l2ApprovedDate || t.createdDate || '').startsWith(selectedMonth));
    }
    return base.filter((t) => {
      if (scopeFilter?.manager && scopeFilter.manager !== 'all' && t.manager !== scopeFilter.manager) return false;
      if (scopeFilter?.captain && scopeFilter.captain !== 'all') {
        const sc = scopeFilter.captain.toLowerCase();
        const capMatch = (t.captain || '').toLowerCase() === sc || (t.team || '').toLowerCase() === sc;
        if (!capMatch) return false;
      }
      if (scopeFilter?.stream === 'digital' && t.isPhysical) return false;
      if (scopeFilter?.stream === 'physical' && !t.isPhysical) return false;
      return true;
    });
  }, [scopedTickets, tickets, scopeFilter, selectedMonth]);

  const filteredTelephony = useMemo(() => {
    if (scopeFilter?.stream === 'physical') return [];
    let base = scopedTelephony || telephony;
    if (selectedMonth && selectedMonth !== 'all') {
      base = base.filter((r) => (r.d || '').startsWith(selectedMonth));
    }
    return base.filter((rec) => {
      if (scopeFilter?.manager && scopeFilter.manager !== 'all' && rec.m !== scopeFilter.manager) return false;
      if (scopeFilter?.captain && scopeFilter.captain !== 'all') {
        const sc = scopeFilter.captain.toLowerCase();
        const capMatch = (rec.c || '').toLowerCase() === sc || (rec.a || '').toLowerCase() === sc;
        if (!capMatch) return false;
      }
      return true;
    });
  }, [scopedTelephony, telephony, scopeFilter, selectedMonth]);

  const filteredQa = useMemo(() => {
    if (scopeFilter?.stream === 'physical') return [];
    let base = scopedQaAudits || qaAudits;
    if (selectedMonth && selectedMonth !== 'all') {
      base = base.filter((a) => (a.audit_date || a.call_date || a.created_at || '').startsWith(selectedMonth));
    }
    return base.filter((a) => {
      if (scopeFilter?.manager && scopeFilter.manager !== 'all' && a.manager_name !== scopeFilter.manager) return false;
      if (scopeFilter?.captain && scopeFilter.captain !== 'all') {
        const sc = scopeFilter.captain.toLowerCase();
        const capMatch = (a.captain_name || '').toLowerCase() === sc || (a.team_name || '').toLowerCase() === sc;
        if (!capMatch) return false;
      }
      return true;
    });
  }, [scopedQaAudits, qaAudits, scopeFilter, selectedMonth]);

  // Aggregate Metrics
  // 1. Financial (L2)
  const totalAmount = useMemo(() => {
    return filteredTickets.reduce((sum, t) => sum + (Number(t.finalTotalAmount) || 0), 0);
  }, [filteredTickets]);

  const auditableTickets = useMemo(() => {
    return filteredTickets.filter((t) => (t.invType || t.inv_type || 'Auditable') !== 'Non-Auditable');
  }, [filteredTickets]);

  // Digital vs. Physical revenue split computed over month/stream/manager-scoped filteredTickets
  const { digitalRevenue, physicalRevenue } = useMemo(() => {
    let digital = 0;
    let physical = 0;
    for (const t of filteredTickets) {
      const amt = Number(t.finalTotalAmount) || 0;
      if (t.isPhysical) {
        physical += amt;
      } else {
        digital += amt;
      }
    }
    return { digitalRevenue: digital, physicalRevenue: physical };
  }, [filteredTickets]);

  // Distinct active Relationship Managers contributing to the currently filtered ticket set
  const uniqueRmCount = useMemo(() => {
    return new Set(filteredTickets.map((t) => t.relationshipManager).filter(Boolean)).size;
  }, [filteredTickets]);

  // Share of filtered L2 tickets eligible for audit; defaults to '0.0' on empty datasets to avoid NaN
  const auditCoveragePct = filteredTickets.length > 0
    ? ((auditableTickets.length / filteredTickets.length) * 100).toFixed(1)
    : '0.0';

  // 2. Productivity (Telephony)
  const totalDials = useMemo(() => {
    return filteredTelephony.reduce((sum, r) => sum + (r.t ?? r.n ?? 0), 0);
  }, [filteredTelephony]);

  const totalConnected = useMemo(() => {
    return filteredTelephony.reduce((sum, r) => sum + (r.conn ?? r.k ?? 0), 0);
  }, [filteredTelephony]);

  const totalDuration = useMemo(() => {
    return filteredTelephony.reduce((sum, r) => sum + (r.dur ?? r.h ?? 0), 0);
  }, [filteredTelephony]);

  const connectivityRate = totalDials > 0 ? ((totalConnected / totalDials) * 100).toFixed(1) : '0.0';
  const avgTalkTimeSec = totalConnected > 0 ? Math.round(totalDuration / totalConnected) : 0;

  // 3. QA Audits
  const avgQaScore = useMemo(() => {
    if (filteredQa.length === 0) return '0.0';
    const valid = filteredQa.filter((a) => !a.is_fatal);
    if (valid.length === 0) return '0.0';
    const sum = valid.reduce((s, a) => s + (Number(a.overall_score) || 0), 0);
    return (sum / valid.length).toFixed(1);
  }, [filteredQa]);

  const fatalCount = useMemo(() => {
    return filteredQa.filter((a) => a.is_fatal).length;
  }, [filteredQa]);

  const fatalRate = filteredQa.length > 0 ? ((fatalCount / filteredQa.length) * 100).toFixed(1) : '0.0';

  // Senior Managers Cross-Comparison Breakdown scoped to user hierarchy & active filters
  const effectiveManagerKey = currentUser?.managerKey || (currentUser?.role === 'manager' ? currentUser?.name : null);
  const allDynamicManagers = useMemo(() => {
    const base = new Set(['Surajit Laha', 'Niladri Bhadra', 'Arijit Nath', 'Amit Singal']);
    for (const m of Object.keys(hierarchy?.tree || {})) {
      if (m && m !== 'all') base.add(m);
    }
    for (const t of scopedTickets || []) {
      if (t.manager && t.manager !== 'Unassigned / Other') base.add(t.manager);
    }
    return Array.from(base);
  }, [hierarchy, scopedTickets]);

  const managers = useMemo(() => {
    if (currentUser?.role === 'manager' && effectiveManagerKey && effectiveManagerKey !== 'all') {
      return [effectiveManagerKey];
    }
    if (currentUser?.role === 'captain') {
      return [currentUser.teamName || currentUser.captainKey || currentUser.name];
    }
    if (scopeFilter?.manager && scopeFilter.manager !== 'all') {
      return [scopeFilter.manager];
    }
    return allDynamicManagers;
  }, [currentUser, effectiveManagerKey, scopeFilter, allDynamicManagers]);

  const managerComparison = useMemo(() => {
    const isCaptainView = currentUser?.role === 'captain';

    return managers.map((mgr) => {
      const isPhysical = !isCaptainView && (mgr === 'Amit Singal' || (typeof mgr === 'string' && mgr.toLowerCase().includes('singal')));
      const mgrTickets = isCaptainView ? filteredTickets : filteredTickets.filter((t) => t.manager === mgr);
      const mgrFin = mgrTickets.reduce((sum, t) => sum + (Number(t.finalTotalAmount) || 0), 0);
      const mgrTele = isCaptainView ? filteredTelephony : filteredTelephony.filter((r) => r.m === mgr);
      const dials = mgrTele.reduce((sum, r) => sum + (r.t ?? r.n ?? 0), 0);
      const conn = mgrTele.reduce((sum, r) => sum + (r.conn ?? r.k ?? 0), 0);
      const connRate = dials > 0 ? ((conn / dials) * 100).toFixed(1) : '0.0';

      const mgrQa = isCaptainView ? filteredQa : filteredQa.filter((a) => a.manager_name === mgr);
      const qaValid = mgrQa.filter((a) => !a.is_fatal);
      const qaScore = qaValid.length > 0 ? (qaValid.reduce((sum, a) => sum + (Number(a.overall_score) || 0), 0) / qaValid.length).toFixed(1) : '0.0';

      let status = 'Balanced';
      let statusColor = 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300';
      if (isPhysical) {
        status = 'Physical Operations • Active';
        statusColor = 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300';
      } else if (dials === 0 && mgrQa.length === 0) {
        status = 'Awaiting Data';
        statusColor = 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300';
      } else if (Number(qaScore) >= 88 && Number(connRate) >= 48) {
        status = 'High Performer';
        statusColor = 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300';
      } else if (Number(qaScore) < 82 || Number(connRate) < 42) {
        status = 'Needs Review';
        statusColor = 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300';
      }

      return {
        manager: mgr,
        isPhysical,
        ticketsCount: mgrTickets.length,
        financialVolume: mgrFin,
        dials,
        connected: conn,
        connRate,
        qaScore,
        auditsCount: mgrQa.length,
        status,
        statusColor,
      };
    });
  }, [managers, currentUser, filteredTickets, filteredTelephony, filteredQa]);

  // Team-wise bifurcation for the 3 Command Center KPI cards
  const teamBreakdown = useMemo(() => {
    const normalizeTeam = (raw) => {
      const s = String(raw || '').trim();
      if (!s) return null;
      const sl = s.toLowerCase();
      if (sl === 'unity - 1' || sl === 'unity-1' || sl === 'unity_process') return 'Unity-I';
      if (sl === 'unity-2' || sl === 'vibrant') return 'Unity-II';
      if (sl === 'catalyst_process' || sl === 'catalyst-1') return 'Catlyst-I';
      if (sl === 'catalyst-2') return 'Catlyst-II';
      return s;
    };

    const l2Map = new Map();
    for (const t of filteredTickets) {
      const team = normalizeTeam(t.teamDisplay || t.team) || 'Field / Direct';
      l2Map.set(team, (l2Map.get(team) || 0) + (Number(t.finalTotalAmount) || 0));
    }

    const telMap = new Map();
    for (const r of filteredTelephony) {
      const team = normalizeTeam(r.a);
      if (!team) continue;
      const cur = telMap.get(team) || { dials: 0, conn: 0 };
      cur.dials += Number(r.t ?? r.n ?? 0) || 0;
      cur.conn += Number(r.conn ?? r.k ?? 0) || 0;
      telMap.set(team, cur);
    }

    const qaMap = new Map();
    for (const a of filteredQa) {
      const team = normalizeTeam(a.team_name);
      if (!team) continue;
      const cur = qaMap.get(team) || { sum: 0, validCount: 0, totalCount: 0 };
      cur.totalCount += 1;
      if (!a.is_fatal) {
        cur.sum += Number(a.overall_score) || 0;
        cur.validCount += 1;
      }
      qaMap.set(team, cur);
    }

    const l2Rows = Array.from(l2Map.entries())
      .map(([team, amount]) => ({ team, amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
    const maxL2 = Math.max(1, ...l2Rows.map((x) => x.amount));

    const telRows = Array.from(telMap.entries())
      .map(([team, v]) => ({
        team,
        dials: v.dials,
        conn: v.conn,
        connRate: v.dials > 0 ? ((v.conn / v.dials) * 100).toFixed(1) : '0.0',
      }))
      .sort((a, b) => b.dials - a.dials)
      .slice(0, 6);
    const maxDials = Math.max(1, ...telRows.map((x) => x.dials));

    const qaRows = Array.from(qaMap.entries())
      .map(([team, v]) => ({
        team,
        score: v.validCount > 0 ? Number((v.sum / v.validCount).toFixed(1)) : 0,
        count: v.totalCount,
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    return { l2Rows, maxL2, telRows, maxDials, qaRows };
  }, [filteredTickets, filteredTelephony, filteredQa]);

  return (
    <div className="space-y-6">
      
      {/* Executive Welcome & Filter Banner */}
      <div className="bg-gradient-to-r from-slate-50 via-indigo-50/60 to-slate-100 dark:from-slate-900 dark:via-indigo-950 dark:to-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 sm:p-8 text-slate-900 dark:text-white shadow-sm dark:shadow-2xl relative overflow-hidden transition-colors">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 bg-brand-500/10 dark:bg-brand-500/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-brand-50 border border-brand-200 text-brand-700 dark:bg-brand-500/20 dark:border-brand-400/30 dark:text-brand-300 text-xs font-semibold">
              <Activity className="w-3.5 h-3.5" />
              <span>
                {currentUser?.role === 'manager'
                  ? `${currentUser.managerKey} Division Overview`
                  : currentUser?.role === 'captain'
                  ? `${currentUser.teamName || currentUser.captainKey} Team Overview`
                  : 'Consolidated Enterprise Command Center'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Century Joy Command Center
            </h1>
            <p className="text-slate-600 dark:text-slate-300 text-sm max-w-2xl">
              {currentUser?.role === 'manager'
                ? `Executive synthesis for ${currentUser.managerKey} Division, reconciling L2 financial disbursements, agent dialer productivity, and QA compliance.`
                : currentUser?.role === 'captain'
                ? `Operational team performance for ${currentUser.teamName || currentUser.captainKey} Team, tracking disbursements, talk time, and QA audits.`
                : `Cross-functional synthesis reconciling ${formatINR(totalAmount)} in L2 financial disbursements with ${nf.format(totalDials)} agent dials and 41-checkpoint quality audits.`}
            </p>
          </div>

          {/* Quick Filters */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Stream Filter (hidden for single-stream Captains and Physical-only Managers) */}
            {!currentUser?.isPhysicalOnly && currentUser?.role !== 'captain' && (
            <div className="bg-white/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 rounded-xl p-1 flex items-center text-xs shadow-sm">
              <button
                onClick={() => setScopeFilter((prev) => ({ ...prev, stream: 'all' }))}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                  scopeFilter?.stream === 'all' ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                All Streams
              </button>
              <button
                onClick={() => setScopeFilter((prev) => ({ ...prev, stream: 'digital' }))}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                  scopeFilter?.stream === 'digital' ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Digital Teams
              </button>
              <button
                onClick={() => setScopeFilter((prev) => ({ ...prev, stream: 'physical' }))}
                className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                  scopeFilter?.stream === 'physical' ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Physical Field
              </button>
            </div>
            )}

            {/* Manager Filter / Badge */}
            {currentUser?.role === 'manager' ? (
              <div className="bg-white/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-brand-700 dark:text-brand-300 shadow-sm">
                Division: {currentUser.managerKey}
              </div>
            ) : currentUser?.role === 'captain' ? (
              <div className="bg-white/90 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 shadow-sm">
                Team: {currentUser.teamName || currentUser.captainKey}
              </div>
            ) : (
              <select
                value={scopeFilter?.manager || 'all'}
                onChange={(e) => setScopeFilter((prev) => ({ ...prev, manager: e.target.value }))}
                className="bg-white dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-brand-500 shadow-sm"
              >
                <option value="all">All Senior Managers</option>
                {managers.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Executive Key Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
        {/* Key Metric 1: Total Revenue */}
        <div
          data-testid="metric-card-total-revenue"
          role={permittedModules.includes('l2') ? 'button' : undefined}
          tabIndex={permittedModules.includes('l2') ? 0 : undefined}
          onClick={() => permittedModules.includes('l2') && switchModule('l2')}
          onKeyDown={
            permittedModules.includes('l2')
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    switchModule('l2');
                  }
                }
              : undefined
          }
          className={`group bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all relative overflow-hidden flex flex-col justify-between ${
            permittedModules.includes('l2')
              ? 'hover:border-indigo-500/50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500'
              : ''
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Total Revenue
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {formatINR(totalAmount)}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-100 dark:border-indigo-900/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0 group-hover:scale-105 transition-transform">
              <IndianRupee className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="min-w-0 leading-relaxed">
              Digital <span className="font-semibold text-slate-700 dark:text-slate-200">{formatINR(digitalRevenue)}</span>
              {' • '}
              Physical <span className="font-semibold text-slate-700 dark:text-slate-200">{formatINR(physicalRevenue)}</span>
            </span>
          </div>
        </div>

        {/* Key Metric 2: Tickets */}
        <div
          data-testid="metric-card-tickets"
          role={permittedModules.includes('l2') ? 'button' : undefined}
          tabIndex={permittedModules.includes('l2') ? 0 : undefined}
          onClick={() => permittedModules.includes('l2') && switchModule('l2')}
          onKeyDown={
            permittedModules.includes('l2')
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    switchModule('l2');
                  }
                }
              : undefined
          }
          className={`group bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all relative overflow-hidden flex flex-col justify-between ${
            permittedModules.includes('l2')
              ? 'hover:border-blue-500/50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500'
              : ''
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Tickets
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {nf.format(filteredTickets.length)}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-100 dark:border-blue-900/60 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0 group-hover:scale-105 transition-transform">
              <Ticket className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="min-w-0 leading-relaxed">
              <span className="font-semibold text-slate-700 dark:text-slate-200">{nf.format(auditableTickets.length)}</span> Auditable
              {' • '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">{nf.format(filteredTickets.length - auditableTickets.length)}</span> Non-Auditable
            </span>
            <span className="font-semibold text-slate-700 dark:text-slate-300 shrink-0">
              {nf.format(uniqueRmCount)} RMs
            </span>
          </div>
        </div>

        {/* Key Metric 3: Audit Coverage */}
        <div
          data-testid="metric-card-audit-coverage"
          role={permittedModules.includes('qa') ? 'button' : undefined}
          tabIndex={permittedModules.includes('qa') ? 0 : undefined}
          onClick={() => permittedModules.includes('qa') && switchModule('qa')}
          onKeyDown={
            permittedModules.includes('qa')
              ? (e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    switchModule('qa');
                  }
                }
              : undefined
          }
          className={`group bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all relative overflow-hidden flex flex-col justify-between ${
            permittedModules.includes('qa')
              ? 'hover:border-emerald-500/50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500'
              : ''
          }`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Audit Coverage
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {auditCoveragePct}%
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-100 dark:border-emerald-900/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0 group-hover:scale-105 transition-transform">
              <ShieldCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="min-w-0 leading-relaxed">
                <span className="font-semibold text-slate-700 dark:text-slate-200">{nf.format(auditableTickets.length)}</span>
                {' / '}
                {nf.format(filteredTickets.length)} L2 auditable
              </span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400 min-w-0 leading-relaxed">
                {currentUser?.isPhysicalOnly || scopeFilter?.stream === 'physical'
                  ? 'Field Ops (QA Exempt)'
                  : `${nf.format(filteredQa.length)} QA call audits (${avgQaScore}% avg)`}
              </span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, Number(auditCoveragePct))}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Tri-Factor Team-Bifurcated KPI Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Card 1: Business Given (L2 Approved) */}
        <div 
          onClick={() => permittedModules.includes('l2') && switchModule('l2')}
          className={`group bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm transition-all relative overflow-hidden flex flex-col justify-between ${permittedModules.includes('l2') ? 'hover:shadow-xl hover:border-brand-500/50 cursor-pointer' : ''}`}
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-100 dark:border-indigo-900/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400 group-hover:scale-110 transition-transform">
                <CreditCard className="w-6 h-6" />
              </div>
              {permittedModules.includes('l2') && (
                <span className="flex items-center text-xs font-semibold text-brand-600 dark:text-brand-400 group-hover:translate-x-1 transition-transform">
                  <span>Inspect L2</span>
                  <ChevronRight className="w-4 h-4 ml-0.5" />
                </span>
              )}
            </div>

            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Business Given (L2 Approved)</span>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                {formatINR(totalAmount)}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Across <span className="font-semibold text-slate-700 dark:text-slate-300">{nf.format(filteredTickets.length)}</span> approved tickets
              </p>
            </div>

            {/* Team-wise L2 Bifurcation */}
            {teamBreakdown.l2Rows.length > 0 && (
              <div className="mt-4 space-y-2">
                {teamBreakdown.l2Rows.map((item) => (
                  <div key={item.team} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 truncate pr-2">{item.team}</span>
                      <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 shrink-0">{formatINR(item.amount)}</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 rounded-full transition-all"
                        style={{ width: `${Math.max(6, (item.amount / teamBreakdown.maxL2) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500">Auditable Ratio</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400">
              {filteredTickets.length > 0 ? ((auditableTickets.length / filteredTickets.length) * 100).toFixed(1) : 0}% Share
            </span>
          </div>
        </div>

        {/* Card 2: Dialer Usage */}
        <div 
          onClick={() => permittedModules.includes('productivity') && switchModule('productivity')}
          className={`group bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm transition-all relative overflow-hidden flex flex-col justify-between ${permittedModules.includes('productivity') ? 'hover:shadow-xl hover:border-emerald-500/50 cursor-pointer' : ''}`}
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-100 dark:border-emerald-900/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform">
                <PhoneCall className="w-6 h-6" />
              </div>
              {permittedModules.includes('productivity') && (
                <span className="flex items-center text-xs font-semibold text-emerald-600 dark:text-emerald-400 group-hover:translate-x-1 transition-transform">
                  <span>View Telephony</span>
                  <ChevronRight className="w-4 h-4 ml-0.5" />
                </span>
              )}
            </div>

            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Dialer Usage</span>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                {currentUser?.isPhysicalOnly || scopeFilter?.stream === 'physical' ? (
                  <span className="text-lg font-semibold text-slate-400">Field Ops (No Dialer)</span>
                ) : (
                  <>{nf.format(totalDials)} <span className="text-lg font-normal text-slate-400">Calls Dialed</span></>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {currentUser?.isPhysicalOnly || scopeFilter?.stream === 'physical' ? (
                  <span>Direct field visits without dialer queue</span>
                ) : (
                  <>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">{nf.format(totalConnected)} Connected</span>
                    {' • '}
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">{connectivityRate}% Connectivity</span>
                  </>
                )}
              </p>
            </div>

            {/* Team-wise Dialer Bifurcation */}
            {!(currentUser?.isPhysicalOnly || scopeFilter?.stream === 'physical') && teamBreakdown.telRows.length > 0 && (
              <div className="mt-4 space-y-2">
                {teamBreakdown.telRows.map((item) => (
                  <div key={item.team} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 truncate pr-2">{item.team}</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                        {nf.format(item.dials)} ({item.connRate}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all"
                        style={{ width: `${Math.max(6, (item.dials / teamBreakdown.maxDials) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500">Avg Call Talk Time</span>
            <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
              {currentUser?.isPhysicalOnly || scopeFilter?.stream === 'physical' ? '—' : fmtDuration(avgTalkTimeSec)}
            </span>
          </div>
        </div>

        {/* Card 3: Quality Score */}
        <div 
          onClick={() => permittedModules.includes('qa') && switchModule('qa')}
          className={`group bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800/80 rounded-2xl p-6 shadow-sm transition-all relative overflow-hidden flex flex-col justify-between ${permittedModules.includes('qa') ? 'hover:shadow-xl hover:border-amber-500/50 cursor-pointer' : ''}`}
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-100 dark:border-amber-900/60 flex items-center justify-center text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              {permittedModules.includes('qa') && (
                <span className="flex items-center text-xs font-semibold text-amber-600 dark:text-amber-400 group-hover:translate-x-1 transition-transform">
                  <span>Explore QA</span>
                  <ChevronRight className="w-4 h-4 ml-0.5" />
                </span>
              )}
            </div>

            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Quality Score</span>
              <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
                {currentUser?.isPhysicalOnly || scopeFilter?.stream === 'physical' ? (
                  <span className="text-lg font-semibold text-slate-400">Field Ops (QA Exempt)</span>
                ) : (
                  <>{avgQaScore}% <span className="text-lg font-normal text-slate-400">Total Avg Score</span></>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {currentUser?.isPhysicalOnly || scopeFilter?.stream === 'physical' ? (
                  <span>Not applicable to field stream</span>
                ) : (
                  <>Across <span className="font-semibold text-slate-700 dark:text-slate-300">{nf.format(filteredQa.length)}</span> audited calls</>
                )}
              </p>
            </div>

            {/* Team-wise Quality Score Bifurcation */}
            {!(currentUser?.isPhysicalOnly || scopeFilter?.stream === 'physical') && teamBreakdown.qaRows.length > 0 && (
              <div className="mt-4 space-y-2">
                {teamBreakdown.qaRows.map((item) => (
                  <div key={item.team} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 truncate pr-2">{item.team}</span>
                      <span className={`font-mono font-bold shrink-0 ${item.score >= 85 ? 'text-emerald-600 dark:text-emerald-400' : item.score >= 70 ? 'text-amber-600 dark:text-amber-400' : 'text-rose-500'}`}>
                        {item.score.toFixed(1)}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${item.score >= 85 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                        style={{ width: `${Math.min(100, Math.max(4, item.score))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500">Fatal Call Rate</span>
            <span className={`font-bold ${Number(fatalRate) > 5 ? 'text-rose-500' : 'text-emerald-500'}`}>
              {fatalRate}% ({fatalCount} Fatalities)
            </span>
          </div>
        </div>

      </div>

      {/* Cross-Performance Senior Management Matrix */}
      <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800/80 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
              <Award className="w-4 h-4 text-brand-500" />
              <span>Senior Management Cross-Functional Performance Matrix</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Side-by-side comparison of Financial Disbursals, Telephony Volume, and Call Quality Audits
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-400">
            {currentUser?.role === 'manager'
              ? `${currentUser.managerKey} Division`
              : currentUser?.role === 'captain'
              ? `${currentUser.teamName || currentUser.captainKey} Team`
              : `${managerComparison.length} Senior Leadership Executives`}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 font-semibold uppercase tracking-wider">
                <th className="py-3 px-4">{currentUser?.role === 'captain' ? 'Team' : 'Senior Manager'}</th>
                <th className="py-3 px-4">L2 Financial Vol</th>
                <th className="py-3 px-4">Tickets</th>
                <th className="py-3 px-4">Total Dials</th>
                <th className="py-3 px-4">Connectivity %</th>
                <th className="py-3 px-4">Avg QA Score</th>
                <th className="py-3 px-4">Audits</th>
                <th className="py-3 px-4">Performance Index</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {managerComparison.map((row) => (
                <tr key={row.manager} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                    {row.manager}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-indigo-600 dark:text-indigo-400">
                    {formatINR(row.financialVolume)}
                  </td>
                  <td className="py-3.5 px-4 font-medium text-slate-700 dark:text-slate-300">
                    {nf.format(row.ticketsCount)}
                  </td>
                  <td className="py-3.5 px-4 font-medium text-slate-700 dark:text-slate-300">
                    {row.isPhysical && row.dials === 0 ? (
                      <span className="text-slate-400 italic font-normal">— (Field)</span>
                    ) : (
                      nf.format(row.dials)
                    )}
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-emerald-600 dark:text-emerald-400">
                    {row.isPhysical && row.dials === 0 ? (
                      <span className="text-slate-400 italic font-normal">— (Field)</span>
                    ) : (
                      `${row.connRate}%`
                    )}
                  </td>
                  <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                    {row.isPhysical && row.auditsCount === 0 ? (
                      <span className="text-slate-400 italic font-normal">— (Exempt)</span>
                    ) : (
                      `${row.qaScore}%`
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-slate-500">
                    {row.isPhysical && row.auditsCount === 0 ? (
                      <span className="text-slate-400 italic font-normal">— (No Dialer)</span>
                    ) : (
                      `${row.auditsCount} audits`
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className={`px-2.5 py-1 rounded-full font-semibold text-[11px] ${row.statusColor}`}>
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
