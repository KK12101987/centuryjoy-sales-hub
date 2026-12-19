import React, { useState } from 'react';
import { useData } from '../../context/DataContext';
import { Building2, ChevronDown, ChevronUp, ShieldCheck, ShieldAlert } from 'lucide-react';

function formatINR(val) {
  if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
  if (val >= 100000) return `₹${(val / 100000).toFixed(2)} L`;
  return `₹${Math.round(val).toLocaleString('en-IN')}`;
}

export default function PhysicalTeamsSection() {
  const { filteredTickets, selectedCaptain, setSelectedCaptain, currentUser, hierarchy, rmDirectory } = useData();
  const [expandedTeam, setExpandedTeam] = useState(null);

  const physicalTeams = React.useMemo(() => {
    const treeManagers = Object.keys(hierarchy?.tree || {});
    const seedManagers = treeManagers.length > 0
      ? treeManagers
      : ['Niladri Bhadra', 'Surajit Laha', 'Arijit Nath', 'Amit Singal'];
    const managers = currentUser?.role === 'manager' && currentUser?.managerKey
      ? [currentUser.managerKey]
      : seedManagers;

    const map = {};
    const physicalRmByName = new Map();

    for (const m of managers) {
      map[m] = {
        name: `${m} - Physical Team`,
        manager: m,
        count: 0,
        amount: 0,
        auditableAmount: 0,
        auditableCount: 0,
        nonAuditableAmount: 0,
        nonAuditableCount: 0,
        rms: {}
      };
    }

    for (const r of rmDirectory || []) {
      const isPhys = Boolean(r.isPhysical) || String(r.pool || '').toLowerCase().includes('physical');
      if (!isPhys || r.status === 'inactive') continue;
      const m = r.manager_name || 'Unassigned';
      if (currentUser?.role === 'manager' && currentUser?.managerKey && m !== currentUser.managerKey) continue;
      physicalRmByName.set(String(r.rm_name || '').trim().toLowerCase(), { rmName: r.rm_name, manager: m });
      if (!map[m]) {
        map[m] = {
          name: `${m} - Physical Team`,
          manager: m,
          count: 0,
          amount: 0,
          auditableAmount: 0,
          auditableCount: 0,
          nonAuditableAmount: 0,
          nonAuditableCount: 0,
          rms: {}
        };
      }
      if (!map[m].rms[r.rm_name]) {
        map[m].rms[r.rm_name] = {
          name: r.rm_name,
          count: 0,
          amount: 0,
          auditableAmount: 0,
          auditableCount: 0,
          nonAuditableAmount: 0,
          nonAuditableCount: 0
        };
      }
    }

    for (const t of filteredTickets) {
      const rmKey = String(t.relationshipManager || '').trim().toLowerCase();
      const physMeta = physicalRmByName.get(rmKey);
      if (!t.isPhysical && !physMeta) continue; // Only Physical Teams

      const m = physMeta?.manager || t.manager || 'Unassigned';
      if (!map[m]) {
        if (currentUser?.role === 'manager') continue;
        map[m] = {
          name: `${m} - Physical Team`,
          manager: m,
          count: 0,
          amount: 0,
          auditableAmount: 0,
          auditableCount: 0,
          nonAuditableAmount: 0,
          nonAuditableCount: 0,
          rms: {}
        };
      }

      map[m].count += 1;
      map[m].amount += t.finalTotalAmount || 0;

      const isNonAud = t.invType === 'Non-Auditable';
      if (isNonAud) {
        map[m].nonAuditableCount += 1;
        map[m].nonAuditableAmount += t.finalTotalAmount || 0;
      } else {
        map[m].auditableCount += 1;
        map[m].auditableAmount += t.finalTotalAmount || 0;
      }

      const rm = t.relationshipManager || 'Unknown';
      if (!map[m].rms[rm]) {
        map[m].rms[rm] = { 
          name: rm, 
          count: 0, 
          amount: 0,
          auditableAmount: 0,
          auditableCount: 0,
          nonAuditableAmount: 0,
          nonAuditableCount: 0
        };
      }
      map[m].rms[rm].count += 1;
      map[m].rms[rm].amount += t.finalTotalAmount || 0;
      if (isNonAud) {
        map[m].rms[rm].nonAuditableCount += 1;
        map[m].rms[rm].nonAuditableAmount += t.finalTotalAmount || 0;
      } else {
        map[m].rms[rm].auditableCount += 1;
        map[m].rms[rm].auditableAmount += t.finalTotalAmount || 0;
      }
    }

    return Object.values(map)
      .filter(pt => pt.count > 0 || Object.keys(pt.rms).length > 0)
      .map(pt => {
        const audShare = pt.amount > 0 ? (pt.auditableAmount / pt.amount) * 100 : 0;
        const nonAudShare = pt.amount > 0 ? (pt.nonAuditableAmount / pt.amount) * 100 : 0;
        const rmList = Object.values(pt.rms)
          .map(rm => ({
            ...rm,
            audShare: rm.amount > 0 ? (rm.auditableAmount / rm.amount) * 100 : 0,
            nonAudShare: rm.amount > 0 ? (rm.nonAuditableAmount / rm.amount) * 100 : 0
          }))
          .sort((a, b) => b.amount - a.amount);

        return {
          ...pt,
          audShare,
          nonAudShare,
          rmList,
          monogram: String(pt.manager || 'UN').split(' ').filter(Boolean).map(n => n[0]).join('').substring(0, 2).toUpperCase()
        };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [filteredTickets, currentUser, hierarchy]);

  const toggleExpand = (teamName, e) => {
    e.stopPropagation();
    setExpandedTeam(expandedTeam === teamName ? null : teamName);
  };

  if (physicalTeams.length === 0) return null;

  return (
    <div className="bg-white dark:bg-[#0f172a] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-700 dark:bg-slate-300"></span>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-slate-700 dark:text-slate-300" />
              Physical Teams • Direct Manager Supervision
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
              {physicalTeams.length} Direct Field {physicalTeams.length === 1 ? 'Team' : 'Teams'} • NO CAPTAINS
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Physical teams have <strong>no captains</strong>. Field executives report directly to the Senior Manager.
          </p>
        </div>
        {selectedCaptain !== 'all' && (
          <button
            onClick={() => setSelectedCaptain('all')}
            className="text-xs text-[#e31e24] dark:text-red-400 font-bold hover:underline cursor-pointer"
          >
            Clear Team Filter
          </button>
        )}
      </div>

      <div className={`grid gap-3.5 ${physicalTeams.length <= 2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'}`}>
        {physicalTeams.map((team) => {
          const isSelected = selectedCaptain === team.name;
          const isExpanded = expandedTeam === team.name;

          return (
            <div
              key={team.name}
              onClick={() => setSelectedCaptain(isSelected ? 'all' : team.name)}
              className={`p-4 rounded-xl border transition-all cursor-pointer relative group flex flex-col justify-between ${
                isSelected
                  ? 'bg-slate-100 dark:bg-slate-800 border-slate-700 ring-2 ring-slate-400/20 shadow-md'
                  : 'bg-slate-50/70 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                      isSelected ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}>
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-black text-slate-900 dark:text-white group-hover:text-red-500 transition-colors">
                        {team.name}
                      </h3>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        Senior Manager: {team.manager}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={(e) => toggleExpand(team.name, e)}
                    className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    title="Expand RM List"
                  >
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>

                <div className="mt-3 flex items-baseline justify-between">
                  <span className="text-lg font-black text-slate-900 dark:text-white">
                    {formatINR(team.amount)}
                  </span>
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    {team.count} <span className="font-normal text-slate-400">tickets</span>
                  </span>
                </div>
              </div>

              {/* Audit Split Pills with Exact Percentages */}
              <div className="mt-3 pt-2.5 border-t border-slate-200/80 dark:border-slate-800/80 space-y-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-extrabold">
                    <ShieldCheck className="w-3 h-3" /> Aud: {team.audShare.toFixed(0)}% ({team.auditableCount} tix)
                  </span>
                  <span className="flex items-center gap-1 text-amber-700 dark:text-amber-400 font-extrabold">
                    <ShieldAlert className="w-3 h-3" /> Non-Aud: {team.nonAudShare.toFixed(0)}% ({team.nonAuditableCount} tix)
                  </span>
                  <span className="text-slate-400 font-semibold text-[10px]">
                    {team.rmList.length} Field RMs
                  </span>
                </div>
                {/* Visual Ratio Bar */}
                <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-1 flex overflow-hidden">
                  <div className="bg-emerald-500 h-1" style={{ width: `${team.audShare}%` }} title={`Auditable: ${team.audShare.toFixed(1)}%`} />
                  <div className="bg-amber-500 h-1" style={{ width: `${team.nonAudShare}%` }} title={`Non-Auditable: ${team.nonAudShare.toFixed(1)}%`} />
                </div>
              </div>

              {/* Expandable RM Drawer with Individual Auditable & Non-Auditable % */}
              {isExpanded && (
                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5 max-h-48 overflow-y-auto">
                  <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                    Direct Field RMs ({team.rmList.length}):
                  </div>
                  {team.rmList.map(rm => (
                    <div key={rm.name} className="flex justify-between items-center text-[11px] p-2 rounded-lg bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 shadow-2xs">
                      <div>
                        <span className="font-bold text-slate-800 dark:text-slate-200 block truncate max-w-[130px]">{rm.name}</span>
                        <span className="text-[10px] text-slate-400 font-medium">{formatINR(rm.amount)} ({rm.count} tix)</span>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] font-bold">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60">
                          Aud: {rm.audShare.toFixed(0)}%
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60">
                          Non-Aud: {rm.nonAudShare.toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
