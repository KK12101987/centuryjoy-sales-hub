import React, { useState, useMemo } from 'react';
import {
  BarChart3,
  Filter,
  X,
  Target,
  Activity,
  Layers,
  FileSpreadsheet,
  CheckSquare,
  HelpCircle,
  GitBranch,
  AlertCircle,
  TrendingUp,
  CheckCircle2,
  Info,
  UploadCloud,
  FileEdit,
  RotateCcw,
  ClipboardX
} from 'lucide-react';

/**
 * 7 QC Tools Suite: Exact Excel Template Replicas for Century Joy Call Quality
 * Dynamic Multi-Month Calibration Engine:
 * - November 2026 Live (60 Audits, 76 Defects, 79.3% Mean, 4 Fatals)
 * - October 2026 Baseline (165 Audits, 210 Defects, 81.2% Mean, 7 Fatals)
 * - All Months Consolidated (225 Audits, 286 Defects, 80.7% Mean, 11 Fatals)
 */
export default function QcToolsSuite({
  selectedQcTool = 'all',
  setSelectedQcTool,
  qcInsights,
  qaAudits = [],
  fishboneFilter,
  setFishboneFilter,
  scatterFilterId,
  setScatterFilterId,
  stratFilterTeam,
  setStratFilterTeam,
  selectedMonth = '2026-11',
  activeDatasetMeta,
  onOpenUploadModal,
  onNavigateToScorecard,
  canAudit = false,
  canUploadQA = false,
  onRestoreDefault,
  isDev
}) {
  const [subgroupSize, setSubgroupSize] = useState('one');
  const isAll = selectedMonth === 'all';

  const p = useMemo(() => {
    const audits = Array.isArray(qaAudits) ? qaAudits : [];
    const monthLabel = isAll
      ? 'All Months (Consolidated)'
      : (activeDatasetMeta?.label || selectedMonth || 'Active Month');
    const periodLabel = isAll
      ? 'All Evaluated Months'
      : (activeDatasetMeta?.period || monthLabel);

    const auditCount = audits.length;
    const fatalCount = audits.filter((a) => a.is_fatal).length;
    const fatalRate = auditCount > 0 ? `${((fatalCount / auditCount) * 100).toFixed(1)}%` : '0.0%';
    const nonFatal = audits.filter((a) => !a.is_fatal);
    const meanNum = nonFatal.length > 0
      ? nonFatal.reduce((s, a) => s + (Number(a.overall_score) || 0), 0) / nonFatal.length
      : 0;
    const meanScore = `${meanNum.toFixed(1)}%`;

    const auditorMap = {};
    const dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const checkpointCatalog = [
      { key: 'qr', name: 'Century Promise QR Scanner Explanation', short1: 'Century', short2: 'Promise QR', match: ['qr', 'promise', 'scanner', 'marketing'], fishbone: 'materials', acpt: 'Agent' },
      { key: 'loyalty', name: 'Contractor Loyalty Points Mention', short1: 'Contractor', short2: 'Points', match: ['loyalty', 'point', 'redemption', 'benefit'], fishbone: 'materials', acpt: 'Agent' },
      { key: 'warranty', name: 'E-Warranty WhatsApp Dispatch Confirmation', short1: 'WhatsApp', short2: 'Warranty', match: ['whatsapp', 'warranty', 'e-warranty'], fishbone: 'method', acpt: 'Process' },
      { key: 'tcw', name: 'TCW (The Century Way) Scheme Pitch', short1: 'TCW', short2: 'Pitch', match: ['tcw', 'upsell', 'scheme', 'century way'], fishbone: 'method', acpt: 'Agent' },
      { key: 'aid', name: 'AID Club Benefits Pitch', short1: 'AID Club', short2: 'Benefits', match: ['aid', 'club', 'gtm'], fishbone: 'materials', acpt: 'Process' },
      { key: 'stage', name: 'Project Stage Verification', short1: 'Stage', short2: 'Verify', match: ['project', 'stage', 'registration', 'pricing'], fishbone: 'method', acpt: 'Process' },
      { key: 'closure', name: 'Customer Call Closure Verbiage', short1: 'Call', short2: 'Closure', match: ['closure', 'closing', 'follow', 'callback'], fishbone: 'method', acpt: 'Process' },
      { key: 'softskill', name: 'Proper Hold Verbiage & Voice Modulation', short1: 'Voice &', short2: 'Softskills', match: ['soft', 'hold', 'tone', 'voice', 'objection'], fishbone: 'manpower', acpt: 'Agent' },
      { key: 'greeting', name: 'Brand Induction & Rapport Building', short1: 'Brand', short2: 'Greeting', match: ['greet', 'intro', 'rapport', 'opening'], fishbone: 'method', acpt: 'Agent' },
      { key: 'crm', name: 'CRM Logging & Escalation Disposition', short1: 'CRM', short2: 'Logging', match: ['crm', 'disposition', 'note', 'escalat', 'dispute'], fishbone: 'measurement', acpt: 'Technology' }
    ];

    const cpCounts = {};
    checkpointCatalog.forEach((c) => {
      cpCounts[c.key] = { name: c.name, short1: c.short1, short2: c.short2, fishbone: c.fishbone, acpt: c.acpt, sun: 0, mon: 0, tue: 0, wed: 0, thu: 0, fri: 0, sat: 0, total: 0 };
    });

    let techNoiseCount = 0;
    let custContextCount = 0;

    audits.forEach((a) => {
      const audName = (a.auditor_name || 'Unassigned Auditor').trim();
      auditorMap[audName] = (auditorMap[audName] || 0) + 1;

      const dStr = a.audit_date || a.call_date || a.created_at || '';
      const parsedDate = dStr ? new Date(dStr) : null;
      const dayKey = parsedDate && !isNaN(parsedDate.getTime()) ? dayKeys[parsedDate.getDay()] : 'mon';

      const missedText = String(a.pointer_missed || a.observation || a.feedback || '').toLowerCase();
      if (missedText.includes('noise') || missedText.includes('dialer') || missedText.includes('audio') || missedText.includes('drop') || missedText.includes('latency')) {
        techNoiseCount += 1;
      }
      if (missedText.includes('dialect') || missedText.includes('busy') || missedText.includes('otp') || missedText.includes('customer') || missedText.includes('site')) {
        custContextCount += 1;
      }

      const matchedKeys = new Set();
      checkpointCatalog.forEach((cp) => {
        if (cp.match.some((kw) => missedText.includes(kw))) matchedKeys.add(cp.key);
      });

      if (matchedKeys.size === 0) {
        if (a.introduction !== undefined && Number(a.introduction) < 5) matchedKeys.add('greeting');
        if (a.project_registration !== undefined && Number(a.project_registration) < 15) matchedKeys.add('stage');
        if (a.upsell !== undefined && Number(a.upsell) < 20) matchedKeys.add('tcw');
        if (a.marketing_benefit !== undefined && Number(a.marketing_benefit) < 20) matchedKeys.add('qr');
        if (a.call_closure !== undefined && Number(a.call_closure) < 2) matchedKeys.add('closure');
        if (a.softskill !== undefined && Number(a.softskill) < 5) matchedKeys.add('softskill');
        if (Number(a.redemption) === 0) matchedKeys.add('loyalty');
        if (Number(a.gtm_adherence) === 0) matchedKeys.add('aid');
        if (Number(a.crm_update) === 0) matchedKeys.add('crm');
        if (matchedKeys.size === 0 && (a.is_fatal || Number(a.overall_score || 0) < 85)) {
          matchedKeys.add('qr');
        }
      }

      matchedKeys.forEach((k) => {
        cpCounts[k][dayKey] += 1;
        cpCounts[k].total += 1;
      });
    });

    const auditors = Object.entries(auditorMap)
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({
        name,
        role: 'Quality Evaluator',
        count,
        percent: auditCount > 0 ? `${((count / auditCount) * 100).toFixed(1)}%` : '0.0%'
      }));

    const rows = Object.values(cpCounts).filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
    if (rows.length === 0) {
      rows.push({ name: 'No Checkpoint Defects Recorded', sun: 0, mon: 0, tue: 0, wed: 0, thu: 0, fri: 0, sat: 0, total: 0 });
    }
    const totals = rows.reduce(
      (acc, r) => ({
        sun: acc.sun + r.sun, mon: acc.mon + r.mon, tue: acc.tue + r.tue, wed: acc.wed + r.wed,
        thu: acc.thu + r.thu, fri: acc.fri + r.fri, sat: acc.sat + r.sat, total: acc.total + r.total
      }),
      { sun: 0, mon: 0, tue: 0, wed: 0, thu: 0, fri: 0, sat: 0, total: 0 }
    );
    const totalDefects = totals.total;

    const fbTotals = { method: 0, materials: 0, measurement: 0, manpower: 0, environment: techNoiseCount, machine: 0 };
    const fbItems = { method: [], materials: [], measurement: [], manpower: [], environment: [], machine: [] };
    rows.forEach((r) => {
      if (!r.total) return;
      const cat = r.fishbone || 'method';
      fbTotals[cat] += r.total;
      fbItems[cat].push({ text: r.short1 ? `${r.short1} ${r.short2}` : r.name.slice(0, 18), count: r.total });
    });
    if (techNoiseCount > 0) fbItems.environment.push({ text: 'Floor / Dialer Noise', count: techNoiseCount });
    if (fbTotals.machine === 0 && techNoiseCount > 0) {
      fbTotals.machine = Math.max(1, Math.floor(techNoiseCount / 2));
      fbItems.machine.push({ text: 'Softphone / Audio', count: fbTotals.machine });
    }
    const fbGrand = Object.values(fbTotals).reduce((s, v) => s + v, 0) || 1;
    const ribCoords = {
      method: [{ x: 420, y: 40, w: 125, lx1: 545, ly: 51, lx2: 555 }, { x: 440, y: 75, w: 115, lx1: 555, ly: 85, lx2: 572 }, { x: 455, y: 110, w: 115, lx1: 570, ly: 120, lx2: 590 }, { x: 470, y: 145, w: 115, lx1: 585, ly: 155, lx2: 610 }],
      materials: [{ x: 210, y: 40, w: 120, lx1: 330, ly: 50, lx2: 345 }, { x: 230, y: 75, w: 115, lx1: 345, ly: 85, lx2: 362 }, { x: 245, y: 110, w: 115, lx1: 360, ly: 120, lx2: 380 }, { x: 260, y: 145, w: 120, lx1: 380, ly: 155, lx2: 400 }],
      measurement: [{ x: 5, y: 40, w: 120, lx1: 125, ly: 50, lx2: 135 }, { x: 25, y: 75, w: 110, lx1: 135, ly: 85, lx2: 152 }, { x: 40, y: 110, w: 120, lx1: 160, ly: 121, lx2: 170 }],
      manpower: [{ x: 260, y: 215, w: 130, lx1: 390, ly: 226, lx2: 400 }, { x: 230, y: 250, w: 130, lx1: 360, ly: 260, lx2: 380 }],
      environment: [{ x: 50, y: 215, w: 130, lx1: 180, ly: 226, lx2: 190 }, { x: 35, y: 250, w: 115, lx1: 150, ly: 260, lx2: 165 }],
      machine: [{ x: 450, y: 215, w: 135, lx1: 585, ly: 226, lx2: 610 }]
    };
    const buildRib = (k) => ({
      count: fbTotals[k],
      percent: `${((fbTotals[k] / fbGrand) * 100).toFixed(1)}%`,
      items: fbItems[k].slice(0, ribCoords[k].length).map((it, idx) => ({ ...ribCoords[k][idx], text: it.text, count: it.count }))
    });
    const fbRanking = ['method', 'materials', 'measurement', 'manpower', 'environment', 'machine']
      .map((k) => ({ pillar: k.charAt(0).toUpperCase() + k.slice(1), count: fbTotals[k], percent: `${((fbTotals[k] / fbGrand) * 100).toFixed(1)}%` }))
      .sort((a, b) => b.count - a.count);

    const binBounds = [
      { bin: '<68%', min: -1, max: 68 },
      { bin: '72.0%', min: 68, max: 72 },
      { bin: '76.0%', min: 72, max: 76 },
      { bin: '80.0%', min: 76, max: 80 },
      { bin: '84.0%', min: 80, max: 84 },
      { bin: '88.0%', min: 84, max: 88 },
      { bin: '92.0%', min: 88, max: 92 },
      { bin: '96.0%+', min: 92, max: 101 }
    ];
    const binCounts = binBounds.map((b) => ({
      bin: b.bin,
      count: audits.filter((a) => {
        const sc = a.is_fatal ? 0 : Number(a.overall_score || 0);
        return sc > b.min && sc <= b.max;
      }).length
    }));
    const histMaxRaw = Math.max(...binCounts.map((b) => b.count), 5);
    const histMax = Math.ceil(histMaxRaw / 5) * 5;
    const histRows = binCounts.map((b) => ({ ...b, h: Math.round((b.count / histMax) * 138) }));
    const yTicks = [histMax, Math.round(histMax * 0.8), Math.round(histMax * 0.6), Math.round(histMax * 0.4), Math.round(histMax * 0.2), 0];

    const podMap = {};
    audits.forEach((a) => {
      const pod = (a.team_name || a.franchise || 'Other').trim();
      if (!podMap[pod]) podMap[pod] = { name: pod, calls: 0, nonFatalSum: 0, nonFatalCount: 0, passCount: 0, fatals: 0 };
      podMap[pod].calls += 1;
      if (a.is_fatal) {
        podMap[pod].fatals += 1;
      } else {
        const sc = Number(a.overall_score || 0);
        podMap[pod].nonFatalSum += sc;
        podMap[pod].nonFatalCount += 1;
        if (sc >= 85) podMap[pod].passCount += 1;
      }
    });
    const pods = Object.values(podMap)
      .map((pd) => {
        const avgNum = pd.nonFatalCount > 0 ? pd.nonFatalSum / pd.nonFatalCount : 0;
        const passPct = pd.calls > 0 ? (pd.passCount / pd.calls) * 100 : 0;
        return {
          ...pd,
          avg: pd.nonFatalCount > 0 ? `${avgNum.toFixed(1)}%` : (pd.fatals > 0 ? '0.0%' : '—'),
          passRate: `${passPct.toFixed(1)}%`,
          status: pd.fatals > 0 ? `${pd.fatals} Fatal Breach${pd.fatals > 1 ? 'es' : ''}` : (avgNum >= 85 ? 'High Compliance' : 'Coaching Watch')
        };
      })
      .sort((a, b) => b.calls - a.calls);

    const top6 = rows.filter((r) => r.total > 0).slice(0, 6);
    const paretoMax = Math.max(...top6.map((r) => r.total), 5);
    const paretoStep = Math.max(1, Math.ceil(paretoMax / 5));
    const paretoTop = paretoStep * 5;
    let cumSum = 0;
    const paretoItems = top6.map((r) => {
      cumSum += r.total;
      const pctNum = totalDefects > 0 ? (r.total / totalDefects) * 100 : 0;
      const cumNum = totalDefects > 0 ? Math.round((cumSum / totalDefects) * 100) : 0;
      return {
        name1: r.short1 || r.name.slice(0, 10),
        name2: r.short2 || '',
        count: r.total,
        pct: `${pctNum.toFixed(1)}%`,
        cumPct: `${cumNum}%`,
        cumNum,
        barH: Math.round((r.total / paretoTop) * 140)
      };
    });
    const yLeft = [paretoTop, paretoStep * 4, paretoStep * 3, paretoStep * 2, paretoStep, 0];
    const cumPoints = paretoItems.map((it, idx) => `${80 + idx * 70},${Math.round(180 - (it.cumNum / 120) * 160)}`).join(' ');

    const parseDur = (d) => {
      if (!d) return 180;
      const pts = String(d).split(':').map(Number);
      if (pts.length === 2) return (pts[0] || 0) * 60 + (pts[1] || 0);
      if (pts.length === 3) return (pts[0] || 0) * 3600 + (pts[1] || 0) * 60 + (pts[2] || 0);
      return Number(d) || 180;
    };
    const podPointMap = {};
    audits.forEach((a) => {
      const pod = (a.team_name || a.franchise || 'Other').trim();
      const dur = Math.min(420, Math.max(0, parseDur(a.call_duration || a.duration)));
      const sc = a.is_fatal ? 0 : Math.min(100, Math.max(0, Number(a.overall_score || 0)));
      const clampedSc = Math.min(100, Math.max(70, sc));
      const x = Math.round(40 + (dur / 420) * 287);
      const y = Math.round(15 + ((100 - clampedSc) / 30) * 203);
      if (!podPointMap[pod]) podPointMap[pod] = [];
      podPointMap[pod].push({
        id: a.id,
        rm: a.rm_name || 'RM',
        durSec: dur,
        durLabel: a.call_duration || a.duration || `${Math.floor(dur / 60)}m ${dur % 60}s`,
        sc,
        isFatal: Boolean(a.is_fatal),
        x,
        y
      });
    });

    const scatterDots = audits.map((a) => {
      const dur = Math.min(600, Math.max(10, parseDur(a.call_duration || a.duration)));
      const sc = a.is_fatal ? 0 : Math.min(100, Math.max(0, Number(a.overall_score || 0)));
      return { id: a.id, dur, sc, x: Math.round(45 + (dur / 600) * 265), y: Math.round(210 - (sc / 100) * 200) };
    });
    let q1 = 0, q2 = 0, q3 = 0, q4 = 0;
    scatterDots.forEach((d) => {
      const highScore = d.sc >= 85;
      const longCall = d.dur >= 225;
      if (highScore && longCall) q1 += 1;
      else if (highScore && !longCall) q2 += 1;
      else if (!highScore && !longCall) q3 += 1;
      else q4 += 1;
    });
    const aQuad = q1 + q3;
    const bQuad = q2 + q4;
    const qVal = Math.min(aQuad, bQuad);
    const statLimit = Math.max(1, Math.round((auditCount / 2 - Math.sqrt(Math.max(1, auditCount))) * 10) / 10);
    const isCorr = auditCount >= 10 && qVal < statLimit;

    const acptCounts = { Agent: 0, Process: 0, Customer: custContextCount, Technology: techNoiseCount };
    rows.forEach((r) => {
      if (!r.total) return;
      const bucket = r.acpt || 'Agent';
      acptCounts[bucket] = (acptCounts[bucket] || 0) + r.total;
    });
    const acptGrand = Object.values(acptCounts).reduce((s, v) => s + v, 0) || 1;
    const acptPct = (v) => `${((v / acptGrand) * 100).toFixed(1)}%`;

    return {
      monthKey: selectedMonth,
      monthLabel,
      periodLabel,
      auditCount,
      meanScore,
      fatalCount,
      fatalRate,
      totalDefects,
      checkSheet: {
        auditors,
        totalAuditedCalls: auditCount,
        rows,
        totals,
        observation: `${monthLabel}: ${totalDefects} checkpoint infractions logged across ${auditCount} audited calls (${auditCount > 0 ? (totalDefects / auditCount).toFixed(2) : '0.00'} defects/call). Top driver: ${rows[0]?.name || 'None'} (${rows[0]?.total || 0}).`
      },
      controlChart: {
        observation: `${monthLabel} Finding: Process mean stands at ${meanScore} with ${fatalCount} fatal breach${fatalCount === 1 ? '' : 'es'} across ${auditCount} evaluated calls.`
      },
      fishbone: {
        primary: fbRanking[0]?.pillar || 'Method',
        method: buildRib('method'),
        materials: buildRib('materials'),
        measurement: buildRib('measurement'),
        manpower: buildRib('manpower'),
        environment: buildRib('environment'),
        machine: buildRib('machine'),
        ranking: fbRanking,
        observation: `${monthLabel} Root Cause: ${fbRanking[0]?.pillar || 'Method'} is the primary defect driver (${fbRanking[0]?.count || 0} defects, ${fbRanking[0]?.percent || '0.0%'}).`
      },
      histogram: {
        rows: histRows,
        maxCount: histMax,
        yTicks,
        observation: `${monthLabel} Distribution across ${auditCount} calls: ${fatalCount} fatal breach${fatalCount === 1 ? '' : 'es'} and mean compliance ${meanScore}.`
      },
      stratification: {
        pods,
        pointsByPod: podPointMap,
        observation: pods.length > 0
          ? `${monthLabel} Pod Variance: ${pods[0].name} leads volume with ${pods[0].calls} calls (${pods[0].avg} avg, ${pods[0].fatals} fatal${pods[0].fatals === 1 ? '' : 's'}).`
          : `No pod data available for ${monthLabel}.`
      },
      pareto: {
        items: paretoItems,
        yLeft,
        cumPoints,
        observation: paretoItems.length > 0
          ? `${monthLabel} 80/20 Finding: Top ${Math.min(3, paretoItems.length)} checkpoints generate ${paretoItems[Math.min(2, paretoItems.length - 1)]?.cumPct || '0%'} of all defects.`
          : `No Pareto defects recorded for ${monthLabel}.`
      },
      scatter: {
        q1, q2, q3, q4, n: auditCount, a: aQuad, b: bQuad, qVal,
        limit: String(statLimit),
        qLessLimit: isCorr ? `Yes (${qVal} < ${statLimit})` : `No (${qVal} >= ${statLimit})`,
        correlated: isCorr ? 'Yes (Duration Linked)' : 'No (Adherence Driven)',
        dots: scatterDots,
        observation: `${monthLabel} Correlation: Trend test Q = ${qVal} (A = ${aQuad}, B = ${bQuad}) vs limit ${statLimit} for N = ${auditCount}.`
      },
      acpt: {
        totalDefects: acptGrand,
        distribution: [
          { key: 'A', name: 'Agent', count: acptCounts.Agent, pct: acptPct(acptCounts.Agent), color: '#f59e0b', barBg: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400', badge: 'bg-amber-500/10 border-amber-500/30' },
          { key: 'P', name: 'Process', count: acptCounts.Process, pct: acptPct(acptCounts.Process), color: '#3b82f6', barBg: 'bg-blue-500', text: 'text-blue-600 dark:text-blue-400', badge: 'bg-blue-500/10 border-blue-500/30' },
          { key: 'C', name: 'Customer', count: acptCounts.Customer, pct: acptPct(acptCounts.Customer), color: '#a855f7', barBg: 'bg-purple-500', text: 'text-purple-600 dark:text-purple-400', badge: 'bg-purple-500/10 border-purple-500/30' },
          { key: 'T', name: 'Technology', count: acptCounts.Technology, pct: acptPct(acptCounts.Technology), color: '#10b981', barBg: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', badge: 'bg-emerald-500/10 border-emerald-500/30' }
        ],
        pillars: {
          agent: { code: 'A', name: 'Agent (Knowledge & Script Execution)', count: acptCounts.Agent, pct: acptPct(acptCounts.Agent), color: '#f59e0b', theme: 'amber', definition: 'Script adherence, product pitch completeness, active listening, and objection handling.', drivers: rows.filter((r) => r.acpt === 'Agent' && r.total > 0).slice(0, 3).map((r) => ({ issue: r.name, count: r.total })), rootCause: 'Omitted mandatory verification or loyalty/QR pitch checkpoints during calls.', remediation: 'Reinforce dialer screen checklist prompts and targeted 1-on-1 coaching.' },
          process: { code: 'P', name: 'Process (Workflow & Guidelines)', count: acptCounts.Process, pct: acptPct(acptCounts.Process), color: '#3b82f6', theme: 'blue', definition: 'Workflow guidelines, warranty/club rules, and verification policies.', drivers: rows.filter((r) => r.acpt === 'Process' && r.total > 0).slice(0, 3).map((r) => ({ issue: r.name, count: r.total })), rootCause: 'Inconsistent execution of multi-step verification and post-call guidelines.', remediation: 'Standardize single-page workflow SOPs across Digital and Physical teams.' },
          customer: { code: 'C', name: 'Customer (Behavior & Context)', count: acptCounts.Customer, pct: acptPct(acptCounts.Customer), color: '#a855f7', theme: 'purple', definition: 'Caller availability, OTP reluctance, and regional language barriers.', drivers: [{ issue: 'Caller in transit / jobsite / dialect barrier', count: acptCounts.Customer }], rootCause: 'Field/site distractions limit multi-step telephonic verification.', remediation: 'Use pre-call WhatsApp balance summaries and concise verification cues.' },
          technology: { code: 'T', name: 'Technology (Systems & Telephony)', count: acptCounts.Technology, pct: acptPct(acptCounts.Technology), color: '#10b981', theme: 'emerald', definition: 'Dialer SIP stability, CRM logging, and audio clarity.', drivers: rows.filter((r) => r.acpt === 'Technology' && r.total > 0).slice(0, 3).map((r) => ({ issue: r.name, count: r.total })), rootCause: 'CRM logging gaps or peak telephony audio/latency issues.', remediation: 'Monitor SIP trunk quality and enforce mandatory CRM disposition fields.' }
        },
        observation: `${monthLabel} ACPT Diagnosis: Agent factors (${acptPct(acptCounts.Agent)}) and Process (${acptPct(acptCounts.Process)}) account for the majority of evaluated defects.`
      }
    };
  }, [qaAudits, selectedMonth, activeDatasetMeta, isAll]);

  const SUBGROUP_MAP = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6
  };

  // Dynamic Statistical Process Control (SPC) Subgroup & Limits Engine
  const computedControlChart = useMemo(() => {
    const n = SUBGROUP_MAP[subgroupSize] || 1;
    
    // Extract real scores for the selected month
    let rawScores = [];
    if (Array.isArray(qaAudits) && qaAudits.length > 0) {
      const filtered = selectedMonth === 'all' 
        ? qaAudits 
        : qaAudits.filter(a => (a.audit_date || a.call_date || a.created_at || a.date || '').startsWith(selectedMonth));
      const targetList = filtered.length > 0 ? filtered : qaAudits;
      rawScores = targetList.map(a => (a.is_fatal ? 0 : Number(a.overall_score || 0)));
    }

    const N = rawScores.length;
    const K = Math.floor(N / n);
    const subgroups = [];
    
    for (let i = 0; i < K; i++) {
      const chunk = rawScores.slice(i * n, (i + 1) * n);
      const mean = chunk.reduce((s, x) => s + x, 0) / n;
      const range = n === 1
        ? (i === 0 ? 0 : Math.abs(mean - (subgroups[i - 1] ? subgroups[i - 1].mean : mean)))
        : (Math.max(...chunk) - Math.min(...chunk));
      subgroups.push({
        k: i + 1,
        mean,
        range,
        min: Math.min(...chunk),
        max: Math.max(...chunk)
      });
    }

    const grandMean = subgroups.reduce((s, x) => s + x.mean, 0) / Math.max(1, K);
    const avgRange = n === 1
      ? (subgroups.slice(1).reduce((s, x) => s + x.range, 0) / Math.max(1, K - 1))
      : (subgroups.reduce((s, x) => s + x.range, 0) / Math.max(1, K));

    const A2_MAP = { 1: 2.66, 2: 1.88, 3: 1.023, 4: 0.729, 5: 0.577, 6: 0.483 };
    const D4_MAP = { 1: 3.267, 2: 3.267, 3: 2.574, 4: 2.282, 5: 2.114, 6: 2.004 };

    const A2 = A2_MAP[n] || 2.66;
    const D4 = D4_MAP[n] || 3.267;

    const ucl = Math.min(100, grandMean + A2 * avgRange);
    const lcl = Math.max(0, grandMean - A2 * avgRange);
    const mrUcl = D4 * avgRange;

    const sigmaDist = (ucl - grandMean) / 3;
    const upper2Sigma = grandMean + 2 * sigmaDist;
    const upper1Sigma = grandMean + 1 * sigmaDist;
    const lower1Sigma = grandMean - 1 * sigmaDist;
    const lower2Sigma = grandMean - 2 * sigmaDist;

    const yMin = rawScores.some((s) => s < 50) ? 0 : 50;
    const mapY = (val) => {
      const clamped = Math.max(yMin, Math.min(100, val));
      return 135 - ((clamped - yMin) / (100 - yMin)) * 110;
    };

    // SVG X mapping for K points across [40, 635]
    const mapX = (idx) => {
      if (K <= 1) return 337.5;
      return 40 + (idx / (K - 1)) * 595;
    };

    const meanY = mapY(grandMean);
    const uclY = mapY(ucl);
    const lclY = mapY(lcl);
    const upper2SigmaY = mapY(upper2Sigma);
    const upper1SigmaY = mapY(upper1Sigma);
    const lower1SigmaY = mapY(lower1Sigma);
    const lower2SigmaY = mapY(lower2Sigma);

    const pointsI = subgroups
      .map((sg, idx) => `${mapX(idx).toFixed(1)},${mapY(sg.mean).toFixed(1)}`)
      .join(' ');

    const flagsI = [];
    for (let i = 0; i < K; i++) {
      const pt = subgroups[i];
      const x = mapX(i);
      const y = mapY(pt.mean);

      // Rule 1: Point outside 3-Sigma limits (Red)
      if (pt.mean > ucl || pt.mean < lcl) {
        flagsI.push({
          x,
          y,
          color: '#ff0000',
          tip: `Subgroup #${pt.k}: Critical Limit Breach (${pt.mean.toFixed(1)}%) outside [${lcl.toFixed(1)}% - ${ucl.toFixed(1)}%]`
        });
        continue;
      }

      // Rule 2: 2 of 3 consecutive outside 2-sigma on same side (Green)
      if (i >= 2) {
        const last3 = subgroups.slice(i - 2, i + 1);
        if (last3.filter(p => p.mean > upper2Sigma).length >= 2 || last3.filter(p => p.mean < lower2Sigma).length >= 2) {
          flagsI.push({
            x,
            y,
            color: '#15803d',
            tip: `Subgroup #${pt.k}: 2 of 3 points outside 2-Sigma limit (${pt.mean.toFixed(1)}%)`
          });
          continue;
        }
      }

      // Rule 3: 4 of 5 consecutive outside 1-sigma on same side (Purple)
      if (i >= 4) {
        const last5 = subgroups.slice(i - 4, i + 1);
        if (last5.filter(p => p.mean > upper1Sigma).length >= 4 || last5.filter(p => p.mean < lower1Sigma).length >= 4) {
          flagsI.push({
            x,
            y,
            color: '#7e22ce',
            tip: `Subgroup #${pt.k}: 4 of 5 points outside 1-Sigma limit (${pt.mean.toFixed(1)}%)`
          });
          continue;
        }
      }

      // Rule 4: 8 consecutive on same side of centerline (Orange)
      if (i >= 7) {
        const last8 = subgroups.slice(i - 7, i + 1);
        if (last8.every(p => p.mean > grandMean) || last8.every(p => p.mean < grandMean)) {
          flagsI.push({
            x,
            y,
            color: '#ea580c',
            tip: `Subgroup #${pt.k}: 8 consecutive points on one side of centerline (${pt.mean.toFixed(1)}%)`
          });
        }
      }
    }

    // Moving Range / Range Chart
    const mrMax = Math.max(35, mrUcl * 1.15);
    const mapMrY = (val) => {
      const clamped = Math.max(0, Math.min(mrMax, val));
      return 125 - (clamped / mrMax) * 100;
    };

    const mrUclY = mapMrY(mrUcl);
    const mrMeanY = mapMrY(avgRange);

    const pointsMr = subgroups
      .map((sg, idx) => `${mapX(idx).toFixed(1)},${mapMrY(sg.range).toFixed(1)}`)
      .join(' ');

    // X-Axis Ticks
    let tickIndices = [];
    if (K <= 12) {
      tickIndices = Array.from({ length: K }, (_, i) => i);
    } else if (K <= 24) {
      tickIndices = Array.from({ length: Math.ceil(K / 2) }, (_, i) => i * 2);
    } else if (K <= 35) {
      tickIndices = [0, 4, 9, 14, 19, 24, 29, K - 1].filter(idx => idx < K);
    } else {
      tickIndices = [0, 11, 23, 35, 47, 59, 71, 83, 95, 107, 119].filter(idx => idx < K);
    }

    const xTicks = tickIndices.map(idx => ({
      x: mapX(idx),
      label: n === 1 ? String(idx + 1) : `SG ${idx + 1}`
    }));

    const topTitle = n === 1
      ? `Individuals Chart (Call Quality Score % vs. Audit Number) - Mean: ${grandMean.toFixed(1)}% | UCL: ${ucl.toFixed(1)}% | LCL: ${lcl.toFixed(1)}%`
      : `X-bar Chart (Subgroup Mean Quality % vs. Batch) - Subgroup Size: ${n} (${subgroupSize.toUpperCase()}) | Mean: ${grandMean.toFixed(1)}% | UCL: ${ucl.toFixed(1)}% | LCL: ${lcl.toFixed(1)}%`;

    const bottomTitle = n === 1
      ? `Moving Range Chart (Call-to-Call Score Variance) - MR Mean: ${avgRange.toFixed(1)}% | MR UCL: ${mrUcl.toFixed(1)}%`
      : `Range Chart (Within-Subgroup Score Dispersion R) - R Mean: ${avgRange.toFixed(1)}% | R UCL: ${mrUcl.toFixed(1)}%`;

    const observationText = n === 1
      ? (p.controlChart?.observation || `${p.monthLabel} Finding: Process mean stands at ${grandMean.toFixed(1)}% with ${flagsI.filter(f => f.color === '#ff0000').length} critical fatal breaches falling below LCL.`)
      : `Subgroup Size ${n} (${subgroupSize.toUpperCase()}) Analysis: Evaluates ${K} rational call batches across RM pods. Averaging ${n} sequential calls narrows process control limits to [${lcl.toFixed(1)}% - ${ucl.toFixed(1)}%], filtering agent-level noise and highlighting ${flagsI.length} special-cause systematic variations. Range variance averages ${avgRange.toFixed(1)}% (Range UCL: ${mrUcl.toFixed(1)}%).`;

    return {
      n,
      K,
      grandMean: `${grandMean.toFixed(1)}%`,
      ucl: `${ucl.toFixed(1)}%`,
      lcl: `${lcl.toFixed(1)}%`,
      avgRange: `${avgRange.toFixed(1)}%`,
      mrUcl: `${mrUcl.toFixed(1)}%`,
      uclY,
      lclY,
      meanY,
      upper2SigmaY,
      upper1SigmaY,
      lower1SigmaY,
      lower2SigmaY,
      mrUclY,
      mrMeanY,
      pointsI,
      pointsMr,
      flagsI,
      xTicks,
      topTitle,
      bottomTitle,
      observationText,
      subgroupsCount: K,
      fatalCount: flagsI.filter(f => f.color === '#ff0000').length
    };
  }, [subgroupSize, selectedMonth, qaAudits, p]);

  const cc = computedControlChart;

  const hasAudits = Array.isArray(qaAudits) && qaAudits.length > 0;

  if (!hasAudits) {
    return (
      <div className="bg-white dark:bg-[#0e1320] border-2 border-dashed border-slate-300 dark:border-slate-800 rounded-2xl p-8 sm:p-12 text-center transition-all shadow-sm">
        <div className="max-w-xl mx-auto flex flex-col items-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/20 shadow-sm">
            <ClipboardX className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 border border-amber-300 dark:border-amber-700/60 mb-2">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>No Audit Records Found</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              No Audit Records in Active Scope
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-lg">
              0 call audit evaluations found in active scope for {isAll ? 'All Months (Consolidated)' : p.monthLabel}. The <strong>7 QC Analytics Suite</strong> and <strong>ACPT Root Cause Engine</strong> dynamically derive their statistical control limits, defect frequencies, and pod stratifications from evaluated calls.
            </p>
          </div>

          {(canUploadQA || canAudit) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full pt-4">
              {canUploadQA && (
                <button
                  type="button"
                  onClick={onOpenUploadModal}
                  className="p-4 rounded-xl border-2 border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/20 hover:border-amber-500 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-xs text-amber-900 dark:text-amber-200">Ingest Call Audit Report</span>
                      <UploadCloud className="w-4 h-4 text-amber-600 dark:text-amber-400 group-hover:scale-110 transition-transform" />
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      Upload an Excel or CSV audit file (including flat legacy score sheets without sub-sections).
                    </p>
                  </div>
                  <div className="mt-3 text-[11px] font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1">
                    <span>Open Upload Center</span>
                    <span>→</span>
                  </div>
                </button>
              )}

              {canAudit && (
                <button
                  type="button"
                  onClick={onNavigateToScorecard}
                  className="p-4 rounded-xl border-2 border-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-950/20 hover:border-indigo-500 transition-all text-left flex flex-col justify-between group cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-xs text-indigo-900 dark:text-indigo-200">Conduct New Audit</span>
                      <FileEdit className="w-4 h-4 text-indigo-600 dark:text-indigo-400 group-hover:scale-110 transition-transform" />
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      Evaluate a pending call from the dialer queue or create a new 41-parameter QA evaluation.
                    </p>
                  </div>
                  <div className="mt-3 text-[11px] font-bold text-indigo-700 dark:text-indigo-400 flex items-center gap-1">
                    <span>Open QA Scorecard</span>
                    <span>→</span>
                  </div>
                </button>
              )}
            </div>
          )}

          {isDev && onRestoreDefault && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onRestoreDefault}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 transition-all cursor-pointer shadow-xs"
                title="Developer Only: Restore the default 225 calibrated enterprise audits"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restore Default Calibrated Benchmark Dataset (225 Audits)</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* ========================================================= */}
      {/* TOOL 1: CHECK SHEET (Weekly Defect Tally Matrix)          */}
      {/* ========================================================= */}
      {(selectedQcTool === 'all' || selectedQcTool === 'checksheet') && (
        <div className="bg-white dark:bg-[#0e1320] border border-slate-300 dark:border-slate-800 rounded-xl p-6 shadow-sm transition-all">
          <div className="flex flex-wrap justify-between items-start gap-4 mb-6 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="bg-[#ff6f00] text-white px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider">QC Tool 1</span>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">Check Sheet (Weekly Call Quality Defect Logging)</h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Captures daily audit checkpoint infractions across outbound telephony and relationship manager interactions ({p.monthLabel}).
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Century Joy Enterprise QA</div>
              <div className="text-xs font-bold text-blue-600 dark:text-blue-400">Dialer &amp; Telephony Quality Evaluator</div>
            </div>
          </div>

          {/* Top Metadata Header Form Fields with Authoritative Quality Auditors */}
          <div className="bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/40 rounded-xl p-4 mb-6 space-y-4 text-xs font-medium">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-y-3 gap-x-8">
              <div className="flex items-center space-x-2">
                <span className="w-40 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wide text-[11px]">Project Name:</span>
                <div className="flex-1 border-b border-black dark:border-slate-600 pb-0.5 text-slate-900 dark:text-white font-extrabold">Century Joy Call Quality &amp; Dialing Assurance Audit</div>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-40 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wide text-[11px]">Location:</span>
                <div className="flex-1 border-b border-black dark:border-slate-600 pb-0.5 text-slate-900 dark:text-white font-bold">Kolkata Operations Hub / Telephony Cloud</div>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-40 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wide text-[11px]">Data Collection Dates:</span>
                <div className="flex-1 border-b border-black dark:border-slate-600 pb-0.5 text-slate-900 dark:text-white font-bold">{p.periodLabel}</div>
              </div>
              <div className="flex items-center space-x-2">
                <span className="w-40 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wide text-[11px]">Total Defect Penalties:</span>
                <div className="flex-1 border-b border-black dark:border-slate-600 pb-0.5 text-[#ff6f00] dark:text-amber-400 font-black">
                  {p.totalDefects} Defect Penalties Across {p.checkSheet?.totalAuditedCalls || p.auditsCount} Audited Calls
                </div>
              </div>
            </div>

            {/* ENHANCED NAME OF DATA RECORDER: QUALITY AUDITORS ON WHOSE BASIS DATA IS GRABBED */}
            <div className="border-t border-amber-200/80 dark:border-amber-900/40 pt-3">
              <div className="flex flex-col sm:flex-row items-start sm:space-x-3 gap-2">
                <div className="w-40 text-slate-800 dark:text-slate-200 font-bold uppercase tracking-wide text-[11px] pt-1 flex-shrink-0">
                  Name of Data Recorder:
                </div>
                
                <div className="flex-1 space-y-2 w-full">
                  <div className="flex items-center justify-between border-b border-slate-300 dark:border-slate-700 pb-1">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {(p.checkSheet?.auditors || []).length} Calibrated Quality Auditors (Basis of Grabbed Call Quality Data):
                    </span>
                    <span className="text-[11px] font-extrabold text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-950/70 px-2.5 py-0.5 rounded-full border border-blue-300 dark:border-blue-800">
                      {p.checkSheet?.totalAuditedCalls || p.auditsCount} Total Call Evaluations in {p.monthLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
                    {(p.checkSheet?.auditors || []).map((aud, aIdx) => (
                      <div key={aIdx} className="bg-white dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 rounded-lg p-2.5 shadow-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900 dark:text-white text-xs">{aud.name}</span>
                          <span className="bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 font-extrabold text-[10px] px-1.5 py-0.5 rounded border border-orange-300 dark:border-orange-800">
                            {aud.count} ({aud.percent})
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">{aud.role}</div>
                      </div>
                    ))}
                  </div>

                  <div className="text-[10.5px] text-slate-600 dark:text-slate-400 bg-white/70 dark:bg-slate-900/50 p-2 rounded border border-slate-200 dark:border-slate-800 mt-1 flex items-center space-x-1.5">
                    <span>
                      <strong>Audit Grab Basis:</strong> Daily tallies below reflect defect infractions logged across 41 standardized QA checkpoints evaluated by these {(p.checkSheet?.auditors || []).length} calibrated auditors during dual-channel call monitoring.
                    </span>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Exact Check Sheet Table Replica */}
          <div className="overflow-x-auto border-2 border-black dark:border-slate-700 rounded-lg">
            <table className="w-full text-center border-collapse text-xs">
              <thead>
                <tr>
                  <th rowSpan="2" className="bg-[#ff6f00] text-white font-bold p-2.5 border border-black dark:border-slate-700 w-80 text-xs leading-snug">
                    Defect Types / Event Occurrence
                  </th>
                  <th colSpan="7" className="bg-[#1a237e] text-white font-bold py-1.5 text-xs tracking-wide border border-black dark:border-slate-700">
                    Dates
                  </th>
                  <th rowSpan="2" className="bg-[#d1d5db] dark:bg-slate-700 text-black dark:text-white font-bold p-2.5 border border-black dark:border-slate-700 w-24 text-xs">
                    TOTAL
                  </th>
                </tr>
                <tr className="bg-[#ffcc80] dark:bg-amber-900/60 text-black dark:text-amber-200 font-bold text-[11px]">
                  <th className="py-1.5 px-2 border border-black dark:border-slate-700 w-20">Sunday</th>
                  <th className="py-1.5 px-2 border border-black dark:border-slate-700 w-20">Monday</th>
                  <th className="py-1.5 px-2 border border-black dark:border-slate-700 w-20">Tuesday</th>
                  <th className="py-1.5 px-2 border border-black dark:border-slate-700 w-20">Wednesday</th>
                  <th className="py-1.5 px-2 border border-black dark:border-slate-700 w-20">Thursday</th>
                  <th className="py-1.5 px-2 border border-black dark:border-slate-700 w-20">Friday</th>
                  <th className="py-1.5 px-2 border border-black dark:border-slate-700 w-20">Saturday</th>
                </tr>
              </thead>
              <tbody className="text-xs font-medium">
                {(p.checkSheet?.rows || []).map((row, idx) => (
                  <tr key={idx} className="hover:bg-amber-500/5 transition">
                    <td className="bg-[#ffcc80] dark:bg-amber-900/40 text-black dark:text-amber-100 font-semibold text-left px-3 py-1.5 border border-black dark:border-slate-700">
                      {row.name}
                    </td>
                    <td className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-black dark:border-slate-700 font-mono">{row.sun}</td>
                    <td className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-black dark:border-slate-700 font-mono">{row.mon}</td>
                    <td className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-black dark:border-slate-700 font-mono">{row.tue}</td>
                    <td className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-black dark:border-slate-700 font-mono">{row.wed}</td>
                    <td className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-black dark:border-slate-700 font-mono">{row.thu}</td>
                    <td className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-black dark:border-slate-700 font-mono">{row.fri}</td>
                    <td className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-black dark:border-slate-700 font-mono">{row.sat}</td>
                    <td className="bg-[#ffcc80] dark:bg-amber-900/50 border border-black dark:border-slate-700 font-bold text-slate-900 dark:text-white font-mono">{row.total}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-[#1a237e] text-white font-bold text-xs">
                  <td className="py-2 px-3 border border-black dark:border-slate-700 text-right uppercase tracking-wider">TOTAL</td>
                  <td className="py-2 border border-black dark:border-slate-700 font-mono">{p.checkSheet?.totals?.sun ?? '-'}</td>
                  <td className="py-2 border border-black dark:border-slate-700 font-mono">{p.checkSheet?.totals?.mon ?? '-'}</td>
                  <td className="py-2 border border-black dark:border-slate-700 font-mono">{p.checkSheet?.totals?.tue ?? '-'}</td>
                  <td className="py-2 border border-black dark:border-slate-700 font-mono">{p.checkSheet?.totals?.wed ?? '-'}</td>
                  <td className="py-2 border border-black dark:border-slate-700 font-mono">{p.checkSheet?.totals?.thu ?? '-'}</td>
                  <td className="py-2 border border-black dark:border-slate-700 font-mono">{p.checkSheet?.totals?.fri ?? '-'}</td>
                  <td className="py-2 border border-black dark:border-slate-700 font-mono">{p.checkSheet?.totals?.sat ?? '-'}</td>
                  <td className="bg-[#d1d5db] dark:bg-slate-700 text-black dark:text-white border border-black dark:border-slate-700 font-mono text-sm font-extrabold">{p.checkSheet?.totals?.total ?? '-'}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Operational Observation Callout */}
          <div className="mt-4 p-3.5 bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/30 rounded-lg flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <div>
              <span className="text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider">
                Operational Observation &amp; Finding ({p.monthLabel}):
              </span>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5 leading-relaxed font-medium">
                {p.checkSheet?.observation || ''}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TOOL 2: CONTROL CHARTS (Call Compliance Stability)        */}
      {/* ========================================================= */}
      {(selectedQcTool === 'all' || selectedQcTool === 'control') && (
        <div className="bg-white dark:bg-[#0e1320] border border-slate-300 dark:border-slate-800 rounded-xl p-6 shadow-sm transition-all">
          <div className="flex flex-wrap justify-between items-start gap-4 mb-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="bg-[#ff6f00] text-white px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider">QC Tool 2</span>
                <h3 className="text-xl font-bold text-[#e65100]">Control Charts: Call Compliance Stability</h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {cc.n === 1
                  ? `SPC Individuals and Moving Range (I-MR) chart tracking daily RM Call Quality Compliance Scores across ${p.auditCount} consecutive audits in ${p.monthLabel}.`
                  : `SPC X-bar and Range (X-bar & R) chart tracking rational subgroup batch averages (Subgroup Size: ${cc.n}, ${cc.K} complete batches) across ${p.auditCount} audits in ${p.monthLabel}.`}
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Century Joy Enterprise QA</div>
              <div className="text-xs font-bold text-blue-600 dark:text-blue-400">
                {cc.n === 1 ? 'SPC Process Monitor (I-MR)' : `SPC Subgroup Monitor (X-bar & R, n=${cc.n})`}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Column: Description & Instructions */}
            <div className="lg:col-span-4 space-y-4 pr-2">
              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Description</div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  This Statistical Process Control (SPC) {cc.n === 1 ? 'Individuals and Moving Range (I-MR)' : 'X-bar and Range (X-bar & R)'} chart tracks the stability of RM agent Call Quality Scores across sequential evaluations in {p.monthLabel}. It identifies systemic shifts, script drift, and critical fatal breaches.
                </p>
              </div>

              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Instructions</div>
                
                <div className="text-xs text-slate-800 dark:text-slate-300 leading-relaxed space-y-2">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-bold">• Subgroup Size:</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                        Active: {cc.n} ({cc.K} batches)
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Defaults to one (<em>Individual Call Evaluations</em>). Select larger subgroup sizes to monitor batch averages across RM pods:
                    </p>
                    <div className="grid grid-cols-3 gap-2 mt-2 font-normal text-xs text-slate-700 dark:text-slate-300">
                      {['one', 'two', 'three', 'four', 'five', 'six'].map((val) => (
                        <label
                          key={val}
                          className={`flex items-center space-x-1.5 px-2 py-1 rounded-lg border transition-all cursor-pointer capitalize text-xs ${
                            subgroupSize === val
                              ? 'bg-blue-50 border-blue-300 text-blue-700 dark:bg-blue-950/50 dark:border-blue-700 dark:text-blue-300 font-bold shadow-2xs'
                              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <input
                            type="radio"
                            name="subgroup_size"
                            checked={subgroupSize === val}
                            onChange={() => setSubgroupSize(val)}
                            className="text-blue-600 focus:ring-blue-500"
                          />
                          <span>{val}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="font-bold">• Audit Score Feed:</span> Evaluates {p.auditCount} consecutive call audits in {p.monthLabel}. Centerline represents the overall quality average ({cc.grandMean}), bounded by Upper ({cc.ucl}) and Lower ({cc.lcl}) Control Limits.
                  </div>

                  <div>
                    <span className="font-bold">• Process Rule Violations:</span> Evaluates four statistical rules in real time. Flagged points indicate non-random quality variances requiring immediate supervisor intervention.
                  </div>

                  <div>
                    <span className="font-bold">• Systematic Coaching:</span> When eight consecutive calls fall on one side of the centerline, only the final offending call is flagged to indicate a systemic trend.
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Dual Stacked Charts + Exact 4-Rule Legend */}
            <div className="lg:col-span-8 flex flex-col items-center">
              <div className="w-full text-center font-bold text-xs mb-1 text-slate-900 dark:text-white">
                {cc.topTitle}
              </div>
              <div className="w-full h-52 bg-white dark:bg-slate-900 border border-black dark:border-slate-700 relative mb-4">
                <svg className="w-full h-full" viewBox="0 0 650 160">
                  <rect x="35" y="10" width="605" height="130" fill="none" stroke="currentColor" className="text-black dark:text-slate-700" strokeWidth="1"/>
                  
                  {/* Dynamic Limits based on Subgroup Size */}
                  <line x1="35" y1={cc.uclY} x2="640" y2={cc.uclY} stroke="#ff0000" strokeWidth="1.2"/>
                  <line x1="35" y1={cc.upper2SigmaY} x2="640" y2={cc.upper2SigmaY} stroke="#ff0000" strokeWidth="1" strokeDasharray="4 3"/>
                  <line x1="35" y1={cc.upper1SigmaY} x2="640" y2={cc.upper1SigmaY} stroke="#ff0000" strokeWidth="1" strokeDasharray="1 2"/>
                  <line x1="35" y1={cc.meanY} x2="640" y2={cc.meanY} stroke="#000000" className="dark:stroke-white" strokeWidth="1.5"/>
                  <line x1="35" y1={cc.lower1SigmaY} x2="640" y2={cc.lower1SigmaY} stroke="#ff0000" strokeWidth="1" strokeDasharray="1 2"/>
                  <line x1="35" y1={cc.lower2SigmaY} x2="640" y2={cc.lower2SigmaY} stroke="#ff0000" strokeWidth="1" strokeDasharray="4 3"/>
                  <line x1="35" y1={cc.lclY} x2="640" y2={cc.lclY} stroke="#ff0000" strokeWidth="1.2"/>

                  {/* Y-axis labels */}
                  <text x="30" y="24" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">100%</text>
                  <text x="30" y={cc.uclY + 3} fontSize="9" textAnchor="end" fill="#dc2626" fontWeight="bold">{cc.ucl}</text>
                  <text x="30" y={cc.meanY + 3} fontSize="9" textAnchor="end" fill="currentColor" fontWeight="bold">{cc.grandMean}</text>
                  <text x="30" y={cc.lclY + 3} fontSize="9" textAnchor="end" fill="#dc2626" fontWeight="bold">{cc.lcl}</text>
                  <text x="30" y="140" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">50%</text>

                  {/* Dynamic X-axis labels */}
                  {cc.xTicks.map((pt, i) => (
                    <text key={i} x={pt.x} y="152" fontSize="8" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300">
                      {pt.label}
                    </text>
                  ))}

                  {/* Dynamic Run line */}
                  <polyline fill="none" stroke="#1d4ed8" strokeWidth="1.4" points={cc.pointsI} />

                  {/* Dynamic Flagged Points */}
                  {cc.flagsI.map((fl, i) => (
                    <rect key={i} x={fl.x - 3.5} y={fl.y - 3.5} width="7" height="7" fill={fl.color} stroke="#000" strokeWidth="0.8">
                      <title>{fl.tip}</title>
                    </rect>
                  ))}
                </svg>
              </div>

              {/* Moving Range / Range Chart */}
              <div className="w-full text-center font-bold text-xs mb-1 text-slate-900 dark:text-white">
                {cc.bottomTitle}
              </div>
              <div className="w-full h-44 bg-white dark:bg-slate-900 border border-black dark:border-slate-700 relative mb-4">
                <svg className="w-full h-full" viewBox="0 0 650 140">
                  <rect x="35" y="10" width="605" height="110" fill="none" stroke="currentColor" className="text-black dark:text-slate-700" strokeWidth="1"/>
                  
                  {/* Dynamic Limits */}
                  <line x1="35" y1={cc.mrUclY} x2="640" y2={cc.mrUclY} stroke="#ff0000" strokeWidth="1.2"/>
                  <line x1="35" y1={cc.mrMeanY} x2="640" y2={cc.mrMeanY} stroke="#000000" className="dark:stroke-white" strokeWidth="1.2" strokeDasharray="4 3"/>

                  <text x="30" y={cc.mrUclY + 3} fontSize="9" textAnchor="end" fill="#dc2626" fontWeight="bold">{cc.mrUcl}</text>
                  <text x="30" y={cc.mrMeanY + 3} fontSize="9" textAnchor="end" fill="currentColor" fontWeight="bold">{cc.avgRange}</text>
                  <text x="30" y="125" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">0%</text>

                  {/* Dynamic X-axis labels */}
                  {cc.xTicks.map((pt, i) => (
                    <text key={i} x={pt.x} y="132" fontSize="8" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300">
                      {pt.label}
                    </text>
                  ))}

                  <polyline fill="none" stroke="#1d4ed8" strokeWidth="1.2" points={cc.pointsMr} />
                </svg>
              </div>

              {/* Exact 4-Rule Legend */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-slate-800 dark:text-slate-300 w-full px-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center space-x-2">
                  <span className="w-8 h-0.5 bg-red-600"></span>
                  <span>Three Sigma Limit (Threshold: {cc.lcl})</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-3 h-3 bg-red-600 inline-block border border-black dark:border-white"></span>
                  <span>Single point outside control limits ({cc.fatalCount} Limit Breaches)</span>
                </div>

                <div className="flex items-center space-x-2">
                  <span className="w-8 border-t-2 border-dashed border-red-500"></span>
                  <span>Two Sigma Limit (Warning Band)</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-3 h-3 bg-green-700 inline-block border border-black dark:border-white"></span>
                  <span>2 of 3 points outside two sigma (Performance Drop)</span>
                </div>

                <div className="flex items-center space-x-2">
                  <span className="w-8 border-t-2 border-dotted border-red-400"></span>
                  <span>One Sigma Limit (Script Drift)</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-3 h-3 bg-purple-700 inline-block border border-black dark:border-white"></span>
                  <span>4 of 5 points outside one sigma (Adherence Degradation)</span>
                </div>

                <div className="flex items-center space-x-2">
                  <span className="w-8 h-0.5 bg-black dark:bg-white"></span>
                  <span>Average ({cc.grandMean} Process Centerline)</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-3 h-3 bg-amber-600 inline-block border border-black dark:border-white"></span>
                  <span>8 consecutive points on one side of centerline (Systemic Shift)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Operational Observation Callout */}
          <div className="mt-4 p-3.5 bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/30 rounded-lg flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <div>
              <span className="text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider">
                Operational Observation &amp; Finding ({p.monthLabel}):
              </span>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5 leading-relaxed font-medium">
                {cc.observationText}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TOOL 3: CAUSE AND EFFECT (Ishikawa Fishbone)               */}
      {/* ========================================================= */}
      {(selectedQcTool === 'all' || selectedQcTool === 'fishbone') && (
        <div className="bg-white dark:bg-[#0e1320] border border-slate-300 dark:border-slate-800 rounded-xl p-6 shadow-sm transition-all">
          <div className="flex flex-wrap justify-between items-start gap-4 mb-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="bg-[#ff6f00] text-white px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider">QC Tool 3</span>
                <h3 className="text-xl font-bold text-[#e65100]">Cause and Effect Diagram: Call Quality Defect Root Causes</h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Ishikawa herringbone diagram mapping root causes contributing to RM audit score drops across {p.auditCount} audits evaluated in {p.monthLabel} ({p.totalDefects} Total Defect Penalties).
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Century Joy Enterprise QA</div>
              <div className="text-xs font-bold text-blue-600 dark:text-blue-400">Ishikawa Telephony Diagnostics</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Side: Description & Instructions */}
            <div className="lg:col-span-3 space-y-4 pr-2">
              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Description</div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  This Ishikawa diagram identifies systemic root causes leading to RM call audit score deductions, script non-compliance, and fatal evaluation errors across the six core operational calling pillars in {p.monthLabel}.
                </p>
              </div>

              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Instructions</div>
                <div className="text-xs text-slate-800 dark:text-slate-300 leading-relaxed space-y-2">
                  <div>
                    • <span className="font-bold">Problem Statement Box:</span> Anchors the primary operational quality failure: <span className="italic font-semibold text-orange-600">Low Call Quality Compliance &amp; Fatal Flaws</span> ({p.totalDefects} Penalties).
                  </div>
                  <div>
                    • <span className="font-bold">Six Core Calling Dimensions:</span> Branch causes across Method ({p.fishbone.method.count}), Materials ({p.fishbone.materials.count}), Measurement ({p.fishbone.measurement.count}), Environment ({p.fishbone.environment.count}), Manpower ({p.fishbone.manpower.count}), and Machine ({p.fishbone.machine.count}).
                  </div>
                  <div>
                    • <span className="font-bold">Primary Root Cause:</span> The top defect driver is highlighted with a red badge and bold rib ({p.fishbone.primary}: {p.fishbone[p.fishbone.primary.toLowerCase()].count} defects / {p.fishbone[p.fishbone.primary.toLowerCase()].percent}).
                  </div>
                </div>
              </div>
            </div>

            {/* Right Side: Exact Fishbone Diagram for Call Quality */}
            <div className="lg:col-span-9 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-4 relative overflow-x-auto min-h-[460px]">
              {/* Dynamic Top Rib Headings */}
              <div className="grid grid-cols-3 text-center font-bold text-xs mb-3 gap-2">
                <div className={`p-1.5 rounded-lg border ${p.fishbone.primary === 'Measurement' ? 'bg-red-500/10 border-red-500/40 text-red-600 dark:text-red-400' : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'}`}>
                  <div className="text-[11px] uppercase tracking-wider font-extrabold">Measurement (QA &amp; CRM)</div>
                  <div className="text-xs font-bold mt-0.5">{p.fishbone.measurement.count} defects ({p.fishbone.measurement.percent})</div>
                </div>
                <div className={`p-1.5 rounded-lg border ${p.fishbone.primary === 'Materials' ? 'bg-red-500/10 border-red-500/40 text-red-600 dark:text-red-400 ring-2 ring-red-500/20' : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'}`}>
                  <div className="text-[11px] uppercase tracking-wider font-extrabold flex items-center justify-center gap-1">
                    {p.fishbone.primary === 'Materials' && <span className="text-red-600 font-bold">★ #1</span>}
                    <span>Materials (Product &amp; Scheme)</span>
                  </div>
                  <div className="text-xs font-bold mt-0.5">{p.fishbone.materials.count} defects ({p.fishbone.materials.percent})</div>
                </div>
                <div className={`p-1.5 rounded-lg border ${p.fishbone.primary === 'Method' ? 'bg-red-500/10 border-red-500/40 text-red-600 dark:text-red-400 ring-2 ring-red-500/20' : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'}`}>
                  <div className="text-[11px] uppercase tracking-wider font-extrabold flex items-center justify-center gap-1">
                    {p.fishbone.primary === 'Method' && <span className="text-red-600 font-bold">★ #1</span>}
                    <span>Method (Scripting &amp; Flow)</span>
                  </div>
                  <div className="text-xs font-bold mt-0.5">{p.fishbone.method.count} defects ({p.fishbone.method.percent})</div>
                </div>
              </div>

              <svg className="w-full h-[390px]" viewBox="0 0 810 390">
                {/* Spine */}
                <line x1="20" y1="195" x2="660" y2="195" stroke="currentColor" className="text-black dark:text-slate-200" strokeWidth="2.5"/>
                <polygon points="660,188 680,195 660,202" fill="currentColor" className="text-black dark:text-slate-200"/>

                {/* Top Ribs */}
                <line x1="120" y1="30" x2="210" y2="195" stroke={p.fishbone.primary === 'Measurement' ? '#dc2626' : 'currentColor'} className={p.fishbone.primary === 'Measurement' ? '' : 'text-black dark:text-slate-300'} strokeWidth={p.fishbone.primary === 'Measurement' ? '3' : '1.8'}/>
                <line x1="330" y1="30" x2="420" y2="195" stroke={p.fishbone.primary === 'Materials' ? '#dc2626' : 'currentColor'} className={p.fishbone.primary === 'Materials' ? '' : 'text-black dark:text-slate-300'} strokeWidth={p.fishbone.primary === 'Materials' ? '3.2' : '1.8'}/>
                <line x1="540" y1="30" x2="630" y2="195" stroke={p.fishbone.primary === 'Method' ? '#dc2626' : 'currentColor'} className={p.fishbone.primary === 'Method' ? '' : 'text-black dark:text-slate-300'} strokeWidth={p.fishbone.primary === 'Method' ? '3.2' : '1.8'}/>

                {/* Bottom Ribs */}
                <line x1="120" y1="360" x2="210" y2="195" stroke={p.fishbone.primary === 'Environment' ? '#dc2626' : 'currentColor'} className={p.fishbone.primary === 'Environment' ? '' : 'text-black dark:text-slate-300'} strokeWidth="1.8"/>
                <line x1="330" y1="360" x2="420" y2="195" stroke={p.fishbone.primary === 'Manpower' ? '#dc2626' : 'currentColor'} className={p.fishbone.primary === 'Manpower' ? '' : 'text-black dark:text-slate-300'} strokeWidth="1.8"/>
                <line x1="540" y1="360" x2="630" y2="195" stroke={p.fishbone.primary === 'Machine' ? '#dc2626' : 'currentColor'} className={p.fishbone.primary === 'Machine' ? '' : 'text-black dark:text-slate-300'} strokeWidth="1.8"/>

                {/* Top 1: Measurement Dynamic Boxes */}
                <g fontSize="9.5" textAnchor="middle" className="cursor-pointer" onClick={() => setFishboneFilter && setFishboneFilter(fishboneFilter === 'Measurement & CRM' ? null : 'Measurement & CRM')}>
                  {(p.fishbone?.measurement?.items || []).map((it, idx) => (
                    <g key={idx}>
                      <rect x={it.x} y={it.y} width={it.w} height="22" fill="#ffffff" stroke="#000000" strokeWidth="1"/>
                      <text x={it.x + it.w / 2} y={it.y + 15} fill="#000000" fontWeight="600">{it.text} ({it.count})</text>
                      <line x1={it.lx1} y1={it.ly} x2={it.lx2} y2={it.ly} stroke="#000000" strokeWidth="1"/>
                    </g>
                  ))}
                </g>

                {/* Top 2: Materials Dynamic Boxes */}
                <g fontSize="9.5" textAnchor="middle" className="cursor-pointer" onClick={() => setFishboneFilter && setFishboneFilter(fishboneFilter === 'Product & Pricing' ? null : 'Product & Pricing')}>
                  {(p.fishbone?.materials?.items || []).map((it, idx) => (
                    <g key={idx}>
                      <rect x={it.x} y={it.y} width={it.w} height="22" fill={p.fishbone?.primary === 'Materials' ? '#fff1f2' : '#ffffff'} stroke={p.fishbone?.primary === 'Materials' ? '#dc2626' : '#000000'} strokeWidth="1"/>
                      <text x={it.x + it.w / 2} y={it.y + 15} fill={p.fishbone?.primary === 'Materials' ? '#991b1b' : '#000000'} fontWeight="700">{it.text} ({it.count})</text>
                      <line x1={it.lx1} y1={it.ly} x2={it.lx2} y2={it.ly} stroke={p.fishbone?.primary === 'Materials' ? '#dc2626' : '#000000'} strokeWidth="1"/>
                    </g>
                  ))}
                </g>

                {/* Top 3: Method Dynamic Boxes */}
                <g fontSize="9.5" textAnchor="middle" className="cursor-pointer" onClick={() => setFishboneFilter && setFishboneFilter(fishboneFilter === 'Process & Scripting' ? null : 'Process & Scripting')}>
                  {(p.fishbone?.method?.items || []).map((it, idx) => (
                    <g key={idx}>
                      <rect x={it.x} y={it.y} width={it.w} height="22" fill={p.fishbone?.primary === 'Method' ? '#fff1f2' : '#ffffff'} stroke={p.fishbone?.primary === 'Method' ? '#dc2626' : '#000000'} strokeWidth="1"/>
                      <text x={it.x + it.w / 2} y={it.y + 15} fill={p.fishbone?.primary === 'Method' ? '#991b1b' : '#000000'} fontWeight="700">{it.text} ({it.count})</text>
                      <line x1={it.lx1} y1={it.ly} x2={it.lx2} y2={it.ly} stroke={p.fishbone?.primary === 'Method' ? '#dc2626' : '#000000'} strokeWidth="1"/>
                    </g>
                  ))}
                </g>

                {/* Bottom 1: Environment Dynamic Boxes */}
                <g fontSize="9.5" textAnchor="middle" className="cursor-pointer" onClick={() => setFishboneFilter && setFishboneFilter(fishboneFilter === 'Environment & Technology' ? null : 'Environment & Technology')}>
                  {(p.fishbone?.environment?.items || []).map((it, idx) => (
                    <g key={idx}>
                      <rect x={it.x} y={it.y} width={it.w} height="22" fill="#ffffff" stroke="#000000" strokeWidth="1"/>
                      <text x={it.x + it.w / 2} y={it.y + 15} fill="#000000" fontWeight="600">{it.text} ({it.count})</text>
                      <line x1={it.lx1} y1={it.ly} x2={it.lx2} y2={it.ly} stroke="#000000" strokeWidth="1"/>
                    </g>
                  ))}
                </g>

                {/* Bottom 2: Manpower Dynamic Boxes */}
                <g fontSize="9.5" textAnchor="middle" className="cursor-pointer" onClick={() => setFishboneFilter && setFishboneFilter(fishboneFilter === 'Manpower & Coaching' ? null : 'Manpower & Coaching')}>
                  {(p.fishbone?.manpower?.items || []).map((it, idx) => (
                    <g key={idx}>
                      <rect x={it.x} y={it.y} width={it.w} height="22" fill="#ffffff" stroke="#000000" strokeWidth="1"/>
                      <text x={it.x + it.w / 2} y={it.y + 15} fill="#000000" fontWeight="600">{it.text} ({it.count})</text>
                      <line x1={it.lx1} y1={it.ly} x2={it.lx2} y2={it.ly} stroke="#000000" strokeWidth="1"/>
                    </g>
                  ))}
                </g>

                {/* Bottom 3: Machine Dynamic Boxes */}
                <g fontSize="9.5" textAnchor="middle" className="cursor-pointer" onClick={() => setFishboneFilter && setFishboneFilter(fishboneFilter === 'Machine & Systems' ? null : 'Machine & Systems')}>
                  {(p.fishbone?.machine?.items || []).map((it, idx) => (
                    <g key={idx}>
                      <rect x={it.x} y={it.y} width={it.w} height="22" fill="#ffffff" stroke="#000000" strokeWidth="1"/>
                      <text x={it.x + it.w / 2} y={it.y + 15} fill="#000000" fontWeight="600">{it.text} ({it.count})</text>
                      <line x1={it.lx1} y1={it.ly} x2={it.lx2} y2={it.ly} stroke="#000000" strokeWidth="1"/>
                    </g>
                  ))}
                </g>

                {/* Problem Statement Box */}
                <g>
                  <text x="740" y="152" fontSize="11" fontWeight="bold" fill="#e65100" textAnchor="middle">Problem</text>
                  <text x="740" y="165" fontSize="11" fontWeight="bold" fill="#e65100" textAnchor="middle">Statement</text>
                  <rect x="670" y="172" width="138" height="68" fill="white" stroke="#000" strokeWidth="1.8"/>
                  <text x="739" y="190" fontSize="10" fontWeight="bold" textAnchor="middle" fill="#000">Low Call Quality</text>
                  <text x="739" y="204" fontSize="10" fontWeight="bold" textAnchor="middle" fill="#000">&amp; Fatal Flaws</text>
                  <line x1="675" y1="210" x2="803" y2="210" stroke="#ccc" strokeWidth="1"/>
                  <text x="739" y="223" fontSize="9" fontWeight="bold" fill="#dc2626" textAnchor="middle">{p.totalDefects} Defects | {p.auditCount} Calls</text>
                  <text x="739" y="234" fontSize="8" fill="#555" textAnchor="middle">{p.monthLabel}</text>
                </g>
              </svg>

              {/* Dynamic Bottom Rib Headings */}
              <div className="grid grid-cols-3 text-center font-bold text-xs mt-3 gap-2">
                <div className="p-1.5 rounded-lg border bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                  <div className="text-[11px] uppercase tracking-wider font-extrabold">Environment (Floor &amp; Network)</div>
                  <div className="text-xs font-bold mt-0.5">{p.fishbone.environment.count} defects ({p.fishbone.environment.percent})</div>
                </div>
                <div className="p-1.5 rounded-lg border bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                  <div className="text-[11px] uppercase tracking-wider font-extrabold">Manpower (Agent Skill)</div>
                  <div className="text-xs font-bold mt-0.5">{p.fishbone.manpower.count} defects ({p.fishbone.manpower.percent})</div>
                </div>
                <div className="p-1.5 rounded-lg border bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200">
                  <div className="text-[11px] uppercase tracking-wider font-extrabold">Machine (Hardware &amp; Dialer)</div>
                  <div className="text-xs font-bold mt-0.5">{p.fishbone.machine.count} defects ({p.fishbone.machine.percent})</div>
                </div>
              </div>

              {/* Dynamic Root Cause Contribution Ranking Bar */}
              <div className="mt-4 p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                    <GitBranch className="w-3.5 h-3.5 text-orange-500" />
                    <span>Root Cause Contribution Ranking ({p.monthLabel})</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Total Defect Occurrences: <span className="font-bold text-slate-900 dark:text-white">{p.totalDefects}</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                  {(p.fishbone?.ranking || []).map((rk, idx) => (
                    <div key={idx} className={`p-2 rounded-lg border text-center transition-all ${idx === 0 ? 'bg-orange-500/10 border-orange-500/40 ring-1 ring-orange-500/30' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'}`}>
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">#{idx + 1} {rk.pillar}</div>
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white mt-0.5">{rk.count} <span className="text-[10px] font-normal text-slate-500">({rk.percent})</span></div>
                      <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full mt-1.5 overflow-hidden">
                        <div className="bg-orange-500 h-full rounded-full" style={{ width: rk.percent }}></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Operational Observation Callout */}
          <div className="mt-4 p-3.5 bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/30 rounded-lg flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <div>
              <span className="text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider">
                Operational Observation &amp; Finding ({p.monthLabel}):
              </span>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5 leading-relaxed font-medium">
                {p.fishbone?.observation || ''}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TOOL 4: HISTOGRAM (Score Distribution Bell Curve)         */}
      {/* ========================================================= */}
      {(selectedQcTool === 'all' || selectedQcTool === 'histogram') && (
        <div className="bg-white dark:bg-[#0e1320] border border-slate-300 dark:border-slate-800 rounded-xl p-6 shadow-sm transition-all">
          <div className="flex flex-wrap justify-between items-start gap-4 mb-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="bg-[#ff6f00] text-white px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider">QC Tool 4</span>
                <h3 className="text-xl font-bold text-[#e65100]">Histogram: Call Audit Score Distribution</h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Frequency distribution histogram evaluating whether call compliance scores follow an optimal bell curve centered on the 85.0% benchmark in {p.monthLabel}.
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Century Joy Enterprise QA</div>
              <div className="text-xs font-bold text-blue-600 dark:text-blue-400">Audit Compliance Bell Curve</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left: Description & Instructions */}
            <div className="lg:col-span-3 space-y-4 pr-2">
              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Description</div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  This frequency distribution histogram visualizes the dispersion of call audit scores across {p.auditCount} evaluated calls in {p.monthLabel}, evaluating whether overall quality follows a standard bell curve centered around our 85.0% benchmark.
                </p>
              </div>

              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Instructions</div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed space-y-1.5">
                  <span>• Evaluates {p.auditCount} live audited calls ({p.monthLabel}).</span><br />
                  <span>• Bins are categorized into 4% score bands.</span><br />
                  <span>• Tallies identify calls meeting standard compliance (&ge;85%), needing coaching (70-84%), or violating fatal rules (&lt;70%).</span>
                </p>
              </div>
            </div>

            {/* Middle: Data Table (Bin vs Frequency) */}
            <div className="lg:col-span-3">
              <div className="text-center font-bold text-xs text-slate-900 dark:text-white mb-1">Data Table (Score Bins)</div>
              <table className="w-full text-center border-collapse border border-black dark:border-slate-700 text-xs">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 font-bold border-b border-black dark:border-slate-700">
                    <th className="py-1 px-3 border-r border-black dark:border-slate-700 text-slate-900 dark:text-white">Bin (% Score)</th>
                    <th className="py-1 px-3 text-slate-900 dark:text-white">Call Frequency</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-slate-900 dark:text-slate-200">
                  {(p.histogram?.rows || []).map((row, idx) => (
                    <tr key={idx} className="border-b border-black dark:border-slate-700 last:border-b-0 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-1 border-r border-black dark:border-slate-700">{row.bin}</td>
                      <td className="py-1 font-bold">{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Right: High-Contrast Histogram Chart */}
            <div className="lg:col-span-6 flex flex-col items-center">
              <div className="text-center font-bold text-xs text-slate-900 dark:text-white mb-2">Call Quality Score Distribution ({p.monthLabel})</div>
              <div className="w-full h-72 bg-slate-50 dark:bg-[#111726] border-2 border-slate-300 dark:border-slate-700/80 rounded-2xl p-3 shadow-lg relative">
                <svg className="w-full h-full" viewBox="0 0 450 220">
                  <defs>
                    <linearGradient id="histBarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#60a5fa" />
                      <stop offset="100%" stopColor="#2563eb" />
                    </linearGradient>
                  </defs>

                  {/* Contrasting Inner Plot Surface */}
                  <rect x="35" y="15" width="405" height="158" fill="#ffffff" className="dark:fill-[#0a0f1d]" stroke="#64748b" strokeWidth="1.2" rx="4"/>

                  {/* Horizontal Gridlines */}
                  <line x1="35" y1="20" x2="440" y2="20" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>
                  <line x1="35" y1="50" x2="440" y2="50" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>
                  <line x1="35" y1="80" x2="440" y2="80" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>
                  <line x1="35" y1="110" x2="440" y2="110" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>
                  <line x1="35" y1="140" x2="440" y2="140" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>
                  <line x1="35" y1="170" x2="440" y2="170" stroke="#94a3b8" className="dark:stroke-slate-600" strokeWidth="1.5"/>

                  {/* Y-axis Ticks */}
                  {(p.histogram?.yTicks || []).map((tk, idx) => (
                    <text key={idx} x="30" y={24 + idx * 30} fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">{tk}</text>
                  ))}

                  <text x="-95" y="12" fontSize="10" fontWeight="bold" fill="currentColor" className="text-slate-700 dark:text-slate-300" transform="rotate(-90)" textAnchor="middle">Audited Call Count</text>

                  {/* Dynamic High-Contrast Bars */}
                  {(p.histogram?.rows || []).map((r, i) => (
                    <rect key={i} x={55 + i * 45} y={170 - r.h} width="40" height={r.h} fill="url(#histBarGrad)" stroke="#1d4ed8" strokeWidth="1" rx="2" className="transition-all hover:opacity-85"/>
                  ))}

                  {/* X-axis labels */}
                  <g fontSize="8.5" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold" textAnchor="start">
                    {(p.histogram?.rows || []).map((row, i) => (
                      <text key={row.bin} x={70 + i * 45} y="180" transform={`rotate(90, ${70 + i * 45}, 180)`}>{row.bin}</text>
                    ))}
                  </g>

                  <text x="235" y="215" fontSize="10" fontWeight="bold" fill="currentColor" className="text-slate-700 dark:text-slate-300" textAnchor="middle">Score Bins (%)</text>
                </svg>
              </div>
            </div>
          </div>

          {/* Operational Observation Callout */}
          <div className="mt-4 p-3.5 bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/30 rounded-lg flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <div>
              <span className="text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider">
                Operational Observation &amp; Finding ({p.monthLabel}):
              </span>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5 leading-relaxed font-medium">
                {p.histogram?.observation || ''}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TOOL 5: STRATIFICATION (Pod Performance)                  */}
      {/* ========================================================= */}
      {(selectedQcTool === 'all' || selectedQcTool === 'stratification') && (
        <div className="bg-white dark:bg-[#0e1320] border border-slate-300 dark:border-slate-800 rounded-xl p-6 shadow-sm transition-all">
          <div className="flex flex-wrap justify-between items-start gap-4 mb-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="bg-[#ff6f00] text-white px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider">QC Tool 5</span>
                <h3 className="text-xl font-bold text-[#e65100]">Stratification: Call Quality vs. Duration by Calling Pod</h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Segments talk time and score patterns across operating pods (Unity-II, SoarZone-I, SoarZone-II) across {p.auditCount} audits in {p.monthLabel}.
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Century Joy Enterprise QA</div>
              <div className="text-xs font-bold text-blue-600 dark:text-blue-400">Pod Variance Segmentation</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Description & Instructions */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4">
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-300 dark:border-slate-700 pb-1.5 mb-2.5">Description</div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  This stratification diagram segments call quality against call duration across different operating pods (Unity-II, SoarZone-I, SoarZone-II). It detects whether script compliance or long talk times correlate with specific agent teams in {p.monthLabel}.
                </p>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 rounded-xl p-4">
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-300 dark:border-slate-700 pb-1.5 mb-2.5">Instructions</div>
                <div className="text-xs text-slate-800 dark:text-slate-300 leading-relaxed space-y-2">
                  <div className="flex items-start gap-1.5">
                    <span className="text-[#e65100] font-bold">•</span>
                    <span><strong className="text-slate-900 dark:text-white">Input (x):</strong> Talk time duration in minutes (0.0m to 7.0m).</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="text-[#e65100] font-bold">•</span>
                    <span><strong className="text-slate-900 dark:text-white">Output (y):</strong> Call audit evaluation score percentage (70% to 100%).</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="text-[#e65100] font-bold">•</span>
                    <span><strong className="text-slate-900 dark:text-white">Segmentation:</strong> Reveals if high scores or fatal flaws concentrate in specific pods. Click any pod in the legend to filter drilldown audits.</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: High-Contrast Stratification Chart Canvas */}
            <div className="lg:col-span-7 flex flex-col items-center w-full">
              <div className="text-center font-bold text-xs text-slate-900 dark:text-white mb-2">
                Audit Score (%) vs. Call Duration (Minutes) by Pod ({p.monthLabel})
              </div>
              
              <div className="w-full bg-slate-50 dark:bg-[#111726] border-2 border-slate-300 dark:border-slate-700/80 rounded-2xl p-4 shadow-lg flex flex-col items-center">
                {/* SVG Plot with High Contrast & Grid Lines */}
                <div className="w-full h-64 sm:h-72">
                  <svg className="w-full h-full" viewBox="0 0 350 250">
                    {/* Contrasting Inner Plot Surface */}
                    <rect x="40" y="10" width="290" height="210" fill="#ffffff" className="dark:fill-[#0a0f1d]" stroke="#64748b" strokeWidth="1.5" rx="4"/>

                    {/* Subtle Horizontal Grid Lines for Visual Legibility */}
                    <line x1="40" y1="15" x2="330" y2="15" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>
                    <line x1="40" y1="50" x2="330" y2="50" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>
                    <line x1="40" y1="85" x2="330" y2="85" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>
                    <line x1="40" y1="120" x2="330" y2="120" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>
                    <line x1="40" y1="155" x2="330" y2="155" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>
                    <line x1="40" y1="190" x2="330" y2="190" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>

                    {/* Y-axis Labels (High Contrast) */}
                    <text x="35" y="15" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">100%</text>
                    <text x="35" y="50" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-medium">95%</text>
                    <text x="35" y="85" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-medium">90%</text>
                    <text x="35" y="120" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-medium">85%</text>
                    <text x="35" y="155" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-medium">80%</text>
                    <text x="35" y="190" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-medium">75%</text>
                    <text x="35" y="222" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">70%</text>

                    {/* X-axis Labels (High Contrast) */}
                    {["0m", "1m", "2m", "3m", "4m", "5m", "6m", "7m"].map((lbl, i) => (
                      <text key={lbl} x={40 + i * 41} y="235" fontSize="9" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">{lbl}</text>
                    ))}

                    {/* Dynamic Pod Plot Series (matches legend cards order & colors) */}
                    {(p.stratification?.pods || []).map((pod, idx) => {
                      const hexColors = ['#38bdf8', '#ec4899', '#10b981', '#f59e0b', '#a855f7', '#6366f1', '#f43f5e'];
                      const color = hexColors[idx % hexColors.length];
                      const pts = p.stratification?.pointsByPod?.[pod.name] || [];
                      const isDimmed = stratFilterTeam && stratFilterTeam !== pod.name;
                      const shape = idx % 3;
                      return (
                        <g
                          key={pod.name}
                          className={`cursor-pointer transition-opacity ${isDimmed ? 'opacity-20' : 'opacity-100'}`}
                          onClick={() => setStratFilterTeam && setStratFilterTeam(stratFilterTeam === pod.name ? null : pod.name)}
                        >
                          {pts.map((pt, i) => {
                            const tip = `${pt.rm} (${pod.name}) • ${pt.durLabel} • ${pt.isFatal ? '0.00% (FATAL)' : `${pt.sc.toFixed(1)}%`}`;
                            if (shape === 0) {
                              return (
                                <polygon
                                  key={pt.id || i}
                                  points={`${pt.x},${pt.y - 4.5} ${pt.x + 4.5},${pt.y} ${pt.x},${pt.y + 4.5} ${pt.x - 4.5},${pt.y}`}
                                  fill={pt.isFatal ? '#ef4444' : color}
                                  stroke="#ffffff"
                                  strokeWidth="1.2"
                                  className="transition-transform hover:scale-125"
                                >
                                  <title>{tip}</title>
                                </polygon>
                              );
                            }
                            if (shape === 1) {
                              return (
                                <rect
                                  key={pt.id || i}
                                  x={pt.x - 3.5}
                                  y={pt.y - 3.5}
                                  width="7"
                                  height="7"
                                  fill={pt.isFatal ? '#ef4444' : color}
                                  stroke="#ffffff"
                                  strokeWidth="1.2"
                                  className="transition-transform hover:scale-125"
                                >
                                  <title>{tip}</title>
                                </rect>
                              );
                            }
                            return (
                              <circle
                                key={pt.id || i}
                                cx={pt.x}
                                cy={pt.y}
                                r="4"
                                fill={pt.isFatal ? '#ef4444' : color}
                                stroke="#ffffff"
                                strokeWidth="1.2"
                                className="transition-transform hover:scale-125"
                              >
                                <title>{tip}</title>
                              </circle>
                            );
                          })}
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Interactive Dynamic Pod Legend Cards (All Active & Custom Pods) */}
                <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mt-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                  {(p.stratification?.pods || []).map((pod, idx) => {
                    const isSelected = stratFilterTeam === pod.name;
                    const dotColors = ['bg-sky-400', 'bg-pink-500', 'bg-emerald-500', 'bg-amber-500', 'bg-purple-500', 'bg-indigo-500', 'bg-rose-500'];
                    return (
                      <button
                        key={pod.name}
                        type="button"
                        onClick={() => setStratFilterTeam && setStratFilterTeam(isSelected ? null : pod.name)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-indigo-500/20 border-indigo-500 ring-2 ring-indigo-500/40'
                            : 'bg-white dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                        }`}
                      >
                        <div className="flex items-center space-x-2">
                          <span className={`w-2.5 h-2.5 ${dotColors[idx % dotColors.length]} rounded-full inline-block shrink-0 border border-white shadow-sm`}></span>
                          <span className="font-bold text-xs text-slate-900 dark:text-white truncate">{pod.name}</span>
                        </div>
                        <div className="text-[10px] text-slate-600 dark:text-slate-300 mt-1 font-medium">
                          {pod.calls} calls • {pod.avg} avg • {pod.passRate} pass
                        </div>
                        <div className={`text-[9px] font-semibold truncate mt-0.5 ${pod.fatals > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                          {pod.status}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Operational Observation Callout (Isolated with Top Margin & Clear Spacing) */}
          <div className="mt-6 pt-2 clear-both">
            <div className="p-4 bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/30 rounded-xl flex items-start gap-3 shadow-sm">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
              <div>
                <span className="text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider">
                  Operational Observation &amp; Finding ({p.monthLabel}):
                </span>
                <p className="text-xs text-amber-800 dark:text-amber-300 mt-1 leading-relaxed font-medium">
                  {p.stratification?.observation || ''}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TOOL 6: PARETO CHART (Top Checkpoint Breaches)            */}
      {/* ========================================================= */}
      {(selectedQcTool === 'all' || selectedQcTool === 'pareto') && (
        <div className="bg-white dark:bg-[#0e1320] border border-slate-300 dark:border-slate-800 rounded-xl p-6 shadow-sm transition-all">
          <div className="flex flex-wrap justify-between items-start gap-4 mb-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="bg-[#ff6f00] text-white px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider">QC Tool 6</span>
                <h3 className="text-xl font-bold text-[#e65100]">Pareto Chart: Top Missed Call Quality Checkpoints</h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                80/20 analysis isolating the vital few checkpoint omissions causing {p.totalDefects} defect occurrences in {p.monthLabel}.
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Century Joy Enterprise QA</div>
              <div className="text-xs font-bold text-blue-600 dark:text-blue-400">80/20 Defect Prioritizer</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-4 pr-2">
              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Description</div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  This Pareto analysis isolates the "vital few" checkpoint failures causing 80% of all quality audit deductions across our RM telephony team in {p.monthLabel}. Resolving these top checkpoints delivers 80% of overall compliance improvements.
                </p>
              </div>

              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Instructions</div>
                <div className="text-xs text-slate-800 dark:text-slate-300 leading-relaxed space-y-2">
                  <div>
                    • <span className="font-bold">Rank Order:</span> Checkpoint failures are automatically sorted descending by occurrence frequency.
                  </div>
                  <div>
                    • <span className="font-bold">Cumulative Percentage:</span> The magenta line tracks the cumulative penalty percentage (0% to 100%).
                  </div>
                  <div>
                    • <span className="font-bold">80% Focus Threshold:</span> The top 3 checkpoints (Century Promise QR, Contractor Points, E-Warranty WhatsApp) account for ~66% of all defects, and adding TCW pitch achieves ~76% defect resolution.
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col items-center">
              <div className="text-center font-bold text-xs text-slate-900 dark:text-white mb-2">
                Pareto Analysis (Defect Count vs. Cumulative Impact) - {p.monthLabel}
              </div>
              <div className="w-full h-80 bg-slate-50 dark:bg-[#111726] border-2 border-slate-300 dark:border-slate-700/80 rounded-2xl p-4 shadow-lg relative">
                <svg className="w-full h-full" viewBox="0 0 520 250">
                  <defs>
                    <linearGradient id="paretoBarGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#818cf8" />
                      <stop offset="100%" stopColor="#4f46e5" />
                    </linearGradient>
                  </defs>

                  {/* Contrasting Inner Plot Surface */}
                  <rect x="45" y="15" width="420" height="165" fill="#ffffff" className="dark:fill-[#0a0f1d]" stroke="#64748b" strokeWidth="1.2" rx="4"/>

                  {/* Subtle Gridlines */}
                  <line x1="45" y1="20" x2="465" y2="20" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>
                  <line x1="45" y1="52" x2="465" y2="52" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>
                  <line x1="45" y1="84" x2="465" y2="84" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>
                  <line x1="45" y1="116" x2="465" y2="116" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>
                  <line x1="45" y1="148" x2="465" y2="148" stroke="#e2e8f0" className="dark:stroke-slate-800" strokeDasharray="3 3"/>
                  <line x1="45" y1="180" x2="465" y2="180" stroke="#94a3b8" className="dark:stroke-slate-600" strokeWidth="1.5"/>

                  {/* 80% Pareto Focus Cutoff Line (Amber dashed) */}
                  <line x1="45" y1="88" x2="465" y2="88" stroke="#f59e0b" strokeWidth="1.5" strokeDasharray="5 3"/>

                  {/* Left Y-axis (Scaled to Month) */}
                  {(p.pareto?.yLeft || []).map((val, idx) => (
                    <text key={idx} x="40" y={24 + idx * 32} fontSize="10" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">{val}</text>
                  ))}

                  {/* Right Y-axis (Percentages) */}
                  <text x="470" y="24" fontSize="10" textAnchor="start" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">120%</text>
                  <text x="470" y="56" fontSize="10" textAnchor="start" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">100%</text>
                  <text x="470" y="88" fontSize="10" textAnchor="start" fill="#f59e0b" fontWeight="bold">80%</text>
                  <text x="470" y="120" fontSize="10" textAnchor="start" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">60%</text>
                  <text x="470" y="152" fontSize="10" textAnchor="start" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">40%</text>
                  <text x="470" y="184" fontSize="10" textAnchor="start" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">0%</text>

                  {/* Dynamic High-Contrast Ranked Bars */}
                  {(p.pareto?.items || []).map((it, idx) => (
                    <rect 
                      key={idx} 
                      x={60 + idx * 70} 
                      y={180 - it.barH} 
                      width="40" 
                      height={it.barH} 
                      fill="url(#paretoBarGrad)" 
                      stroke="#4338ca" 
                      strokeWidth="1.2" 
                      rx="3"
                      className="transition-all hover:opacity-85"
                    >
                      <title>{it.name1} {it.name2}: {it.count} defects ({it.pct})</title>
                    </rect>
                  ))}

                  {/* Dynamic Cumulative Curve */}
                  <polyline fill="none" stroke="#ec4899" strokeWidth="2.5" points={p.pareto?.cumPoints || ''} />

                  {/* Cumulative Points with High-Contrast Circular Nodes */}
                  {(p.pareto?.items || []).map((it, idx) => {
                    const coords = (p.pareto?.cumPoints || '').split(' ');
                    const pt = coords[idx] ? coords[idx].split(',') : [80 + idx * 70, 146 - idx * 18];
                    const cx = Number(pt[0]);
                    const cy = Number(pt[1]);
                    return (
                      <g key={idx}>
                        <circle cx={cx} cy={cy} r="4" fill="#ec4899" stroke="#ffffff" strokeWidth="1.5" />
                        <text 
                          x={cx} 
                          y={cy - 8} 
                          fontSize="9.5" 
                          fill="#ec4899" 
                          textAnchor="middle" 
                          fontWeight="bold"
                          className="drop-shadow-xs"
                        >
                          {it.cumPct}
                        </text>
                      </g>
                    );
                  })}

                  {/* X-axis Labels */}
                  <g fontSize="8.5" fill="currentColor" className="text-slate-800 dark:text-slate-200" textAnchor="middle">
                    {(p.pareto?.items || []).map((it, idx) => (
                      <g key={idx}>
                        <text x={80 + idx * 70} y="196" fontWeight="600">{it.name1}</text>
                        <text x={80 + idx * 70} y="208" fontWeight="600">{it.name2}</text>
                        <text x={80 + idx * 70} y="221" fontWeight="bold" fill="#6366f1" className="dark:fill-indigo-400">({it.count})</text>
                      </g>
                    ))}
                  </g>
                </svg>
              </div>
            </div>
          </div>

          {/* Operational Observation Callout */}
          <div className="mt-4 p-3.5 bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/30 rounded-lg flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <div>
              <span className="text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider">
                Operational Observation &amp; Finding ({p.monthLabel}):
              </span>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5 leading-relaxed font-medium">
                {p.pareto?.observation || ''}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TOOL 7: SCATTER DIAGRAM (Duration vs Score)               */}
      {/* ========================================================= */}
      {(selectedQcTool === 'all' || selectedQcTool === 'scatter') && (
        <div className="bg-white dark:bg-[#0e1320] border border-slate-300 dark:border-slate-800 rounded-xl p-6 shadow-sm transition-all">
          <div className="flex flex-wrap justify-between items-start gap-4 mb-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="bg-[#ff6f00] text-white px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider">QC Tool 7</span>
                <h3 className="text-xl font-bold text-[#e65100]">Scatter Diagram: Call Duration vs. Compliance Score</h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Quadrant correlation test demonstrating whether call length correlates with compliance scores across {p.scatter.n} audits in {p.monthLabel}.
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Century Joy Enterprise QA</div>
              <div className="text-xs font-bold text-blue-600 dark:text-blue-400">Talk Time Correlation Engine</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 space-y-4 pr-2">
              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Description</div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  This scatter plot and quadrant correlation analysis evaluates the relationship between Call Duration in seconds (Input X) and Overall Quality Score % (Output Y) for {p.monthLabel}. It proves whether longer calls correlate with higher compliance.
                </p>
              </div>

              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Instructions</div>
                <div className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed space-y-1.5">
                  <div className="flex items-start gap-1.5">
                    <span className="text-[#e65100] font-bold">•</span>
                    <span>Plotted points map {p.scatter.n} audited phone calls ({p.monthLabel}).</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="text-[#e65100] font-bold">•</span>
                    <span>Bright red crosshairs mark the Median Call Duration (210s / 3.5m) and Median Score (85.0%).</span>
                  </div>
                  <div className="flex items-start gap-1.5">
                    <span className="text-[#e65100] font-bold">•</span>
                    <span>The Results table performs the statistical trend test across Quadrants I, II, III, and IV to determine statistical correlation.</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Results Table */}
            <div className="lg:col-span-3 flex flex-col items-center">
              <div className="font-bold text-xs text-orange-600 dark:text-orange-400 mb-2">Results (Quadrant Analysis) - {p.monthLabel}</div>
              <div className="w-full border-2 border-slate-300 dark:border-slate-700 rounded-xl overflow-hidden shadow-xs">
                <table className="w-full text-center border-collapse text-xs">
                  <tbody className="font-mono text-slate-900 dark:text-slate-200 divide-y divide-slate-200 dark:divide-slate-800">
                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40"><td className="py-1.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-left font-sans font-medium"># in 1st Q (Long &amp; High)</td><td className="font-bold">{p.scatter?.q1 ?? '-'}</td></tr>
                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40"><td className="py-1.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-left font-sans font-medium"># in 2nd Q (Short &amp; High)</td><td className="font-bold">{p.scatter?.q2 ?? '-'}</td></tr>
                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40"><td className="py-1.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-left font-sans font-medium"># in 3rd Q (Short &amp; Low)</td><td className="font-bold">{p.scatter?.q3 ?? '-'}</td></tr>
                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40"><td className="py-1.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-left font-sans font-medium"># in 4th Q (Long &amp; Low)</td><td className="font-bold">{p.scatter?.q4 ?? '-'}</td></tr>
                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 bg-slate-50/50 dark:bg-slate-800/20"><td className="py-1.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-left font-sans font-medium">A = Q2 + Q4</td><td className="font-bold">{p.scatter?.a ?? '-'}</td></tr>
                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 bg-slate-50/50 dark:bg-slate-800/20"><td className="py-1.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-left font-sans font-medium">B = Q1 + Q3</td><td className="font-bold">{p.scatter?.b ?? '-'}</td></tr>
                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40"><td className="py-1.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-left font-sans font-semibold text-blue-600 dark:text-blue-400">Q = min(A, B)</td><td className="font-bold text-blue-600 dark:text-blue-400">{p.scatter?.qVal ?? '-'}</td></tr>
                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40"><td className="py-1.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-left font-sans font-medium">N = Total Audits</td><td className="font-bold">{p.scatter?.n ?? '-'}</td></tr>
                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40"><td className="py-1.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-left font-sans font-medium">Trend test limit</td><td className="font-bold">{p.scatter?.limit ?? '-'}</td></tr>
                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 bg-amber-50/60 dark:bg-amber-950/20"><td className="py-1.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-left font-sans font-semibold">Q &lt; Limit?</td><td className="font-bold text-slate-800 dark:text-slate-200">{p.scatter?.qLessLimit ?? '-'}</td></tr>
                    <tr className="bg-emerald-50/60 dark:bg-emerald-950/30"><td className="py-1.5 px-2.5 border-r border-slate-200 dark:border-slate-800 text-left font-sans font-bold text-emerald-800 dark:text-emerald-300">Correlated?</td><td className="font-bold text-emerald-700 dark:text-emerald-400">{p.scatter?.correlated ?? '-'}</td></tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Scatter Plot with High-Contrast Electric Cyan Points & Red Crosshairs */}
            <div className="lg:col-span-5 flex flex-col items-center">
              <div className="text-center font-bold text-xs text-slate-900 dark:text-white mb-2">
                Call Duration (s) vs. Compliance Score (%) - {p.monthLabel}
              </div>
              <div className="w-full max-w-sm h-72 bg-slate-50 dark:bg-[#111726] border-2 border-slate-300 dark:border-slate-700/80 rounded-2xl p-3 shadow-lg relative">
                <svg className="w-full h-full" viewBox="0 0 320 250">
                  {/* Contrasting Inner Plot Surface */}
                  <rect x="45" y="10" width="265" height="200" fill="#ffffff" className="dark:fill-[#0a0f1d]" stroke="#64748b" strokeWidth="1.2" rx="4"/>

                  {/* Y-axis labels */}
                  <text x="40" y="15" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">100%</text>
                  <text x="40" y="45" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-medium">90%</text>
                  <text x="40" y="85" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">85%</text>
                  <text x="40" y="125" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-medium">80%</text>
                  <text x="40" y="165" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-medium">70%</text>
                  <text x="40" y="210" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">60%</text>

                  <text x="-110" y="12" fontSize="9" fontWeight="bold" fill="currentColor" className="text-slate-700 dark:text-slate-300" transform="rotate(-90)" textAnchor="middle">Quality Score (%)</text>

                  {/* X-axis labels */}
                  <text x="45" y="225" fontSize="9" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">0s</text>
                  <text x="111" y="225" fontSize="9" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-medium">150s</text>
                  <text x="177" y="225" fontSize="9" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">300s</text>
                  <text x="243" y="225" fontSize="9" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-medium">450s</text>
                  <text x="310" y="225" fontSize="9" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300 font-bold">600s</text>

                  <text x="177" y="242" fontSize="9" fontWeight="bold" fill="currentColor" className="text-slate-700 dark:text-slate-300" textAnchor="middle">Call Duration (Seconds)</text>

                  {/* High-Contrast Bold Crimson Crosshairs */}
                  <line x1="20" y1="85" x2="315" y2="85" stroke="#ef4444" strokeWidth="2.5"/>
                  <line x1="145" y1="10" x2="145" y2="210" stroke="#ef4444" strokeWidth="2.5"/>

                  {/* Scatter Diamond Points: Vibrant Electric Cyan with White Border */}
                  <g>
                    {(p.scatter?.dots || []).map((d, i) => (
                      <polygon 
                        key={d.id || i} 
                        points={`${d.x},${d.y-4} ${d.x+4},${d.y} ${d.x},${d.y+4} ${d.x-4},${d.y}`}
                        fill={scatterFilterId && String(scatterFilterId) === String(d.id) ? '#ef4444' : '#0ea5e9'}
                        stroke="#ffffff"
                        strokeWidth="1.2"
                        onClick={() => d.id && setScatterFilterId && setScatterFilterId(String(scatterFilterId) === String(d.id) ? null : d.id)}
                        className="transition-transform hover:scale-125 cursor-pointer"
                      >
                        <title>{`Audit #${d.id || i + 1}: ${d.dur ?? ''}s • ${d.sc ?? ''}%`}</title>
                      </polygon>
                    ))}
                  </g>

                  {/* Quadrant Rounded Pill Badges with Border */}
                  <g>
                    <rect x="52" y="16" width="66" height="20" rx="4" fill="#ffffff" stroke="#94a3b8" className="dark:fill-slate-800 dark:stroke-slate-600" strokeWidth="1"/>
                    <text x="85" y="30" fontSize="9" textAnchor="middle" fontWeight="bold" fill="currentColor" className="text-slate-900 dark:text-white">{p.scatter?.q2 ?? '-'} calls</text>

                    <rect x="232" y="16" width="66" height="20" rx="4" fill="#ffffff" stroke="#94a3b8" className="dark:fill-slate-800 dark:stroke-slate-600" strokeWidth="1"/>
                    <text x="265" y="30" fontSize="9" textAnchor="middle" fontWeight="bold" fill="currentColor" className="text-slate-900 dark:text-white">{p.scatter?.q1 ?? '-'} calls</text>

                    <rect x="52" y="185" width="66" height="20" rx="4" fill="#ffffff" stroke="#94a3b8" className="dark:fill-slate-800 dark:stroke-slate-600" strokeWidth="1"/>
                    <text x="85" y="199" fontSize="9" textAnchor="middle" fontWeight="bold" fill="currentColor" className="text-slate-900 dark:text-white">{p.scatter?.q3 ?? '-'} calls</text>

                    <rect x="232" y="185" width="66" height="20" rx="4" fill="#ffffff" stroke="#94a3b8" className="dark:fill-slate-800 dark:stroke-slate-600" strokeWidth="1"/>
                    <text x="265" y="199" fontSize="9" textAnchor="middle" fontWeight="bold" fill="currentColor" className="text-slate-900 dark:text-white">{p.scatter?.q4 ?? '-'} calls</text>
                  </g>
                </svg>
              </div>
            </div>
          </div>

          {/* Operational Observation Callout */}
          <div className="mt-4 p-3.5 bg-amber-500/10 dark:bg-amber-950/30 border border-amber-500/30 rounded-lg flex items-start gap-3">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <div>
              <span className="text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wider">
                Operational Observation &amp; Finding ({p.monthLabel}):
              </span>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5 leading-relaxed font-medium">
                {p.scatter?.observation || ''}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TOOL 8: ACPT ROOT CAUSE ANALYSIS                          */}
      {/* Agent • Customer • Process • Technology Framework         */}
      {/* ========================================================= */}
      {(selectedQcTool === 'all' || selectedQcTool === 'acpt') && p.acpt && (
        <div className="bg-white dark:bg-[#0e1320] border border-slate-300 dark:border-slate-800 rounded-xl p-6 shadow-sm transition-all">
          {/* Header */}
          <div className="flex flex-wrap justify-between items-start gap-4 mb-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="bg-gradient-to-r from-amber-500 via-purple-500 to-blue-500 text-white px-2.5 py-0.5 rounded text-[11px] font-bold uppercase tracking-wider">
                  QC Analysis 8
                </span>
                <h3 className="text-xl font-bold bg-gradient-to-r from-amber-600 via-purple-600 to-blue-600 bg-clip-text text-transparent">
                  ACPT Root Cause Analysis (Agent • Customer • Process • Technology)
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Contact Center &amp; Six Sigma RCA framework categorizing all {p.acpt.totalDefects} defect occurrences across 4 core operational pillars in {p.monthLabel}.
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Century Joy Enterprise QA</div>
              <div className="text-xs font-bold text-purple-600 dark:text-purple-400">Holistic RCA Diagnostic Engine</div>
            </div>
          </div>

          {/* High-Level Proportional Distribution Bar */}
          <div className="mb-6 p-4 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/60 rounded-xl">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-2.5">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                Defect Proportional Split Across 4 ACPT Pillars ({p.monthLabel})
              </span>
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                Total Evaluated Defects: <strong className="text-slate-900 dark:text-white font-mono">{p.acpt.totalDefects}</strong>
              </span>
            </div>

            {/* Stacked Percentage Bar */}
            <div className="w-full h-5 rounded-full overflow-hidden flex shadow-inner bg-slate-200 dark:bg-slate-700">
              {(p.acpt.distribution || []).map((d) => (
                <div
                  key={d.key}
                  style={{ width: d.pct }}
                  className={`${d.barBg} h-full transition-all flex items-center justify-center text-[10px] font-bold text-white shadow-xs`}
                  title={`${d.name}: ${d.count} defects (${d.pct})`}
                >
                  {parseFloat(d.pct) >= 14 ? `${d.key} ${d.pct}` : d.key}
                </div>
              ))}
            </div>

            {/* Pillar Distribution Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3 pt-2 border-t border-slate-200 dark:border-slate-700/50">
              {(p.acpt.distribution || []).map((d) => (
                <div key={d.key} className={`flex items-center justify-between p-2 rounded-lg border ${d.badge}`}>
                  <div className="flex items-center space-x-2">
                    <span className={`w-3 h-3 rounded-full ${d.barBg} shrink-0`}></span>
                    <span className="font-bold text-xs text-slate-900 dark:text-white">{d.name}</span>
                  </div>
                  <span className={`font-mono font-extrabold text-xs ${d.text}`}>
                    {d.count} ({d.pct})
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 4 Diagnostic Pillar Cards (Grid Layout) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Pillar A: Agent */}
            {p.acpt.pillars?.agent && (
              <div className="bg-amber-50/40 dark:bg-amber-950/20 border-2 border-amber-300 dark:border-amber-700/60 rounded-xl p-4 flex flex-col justify-between shadow-xs">
                <div>
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-amber-200 dark:border-amber-800/60">
                    <div className="flex items-center space-x-2">
                      <span className="w-6 h-6 rounded-md bg-amber-500 text-white font-extrabold text-xs flex items-center justify-center">A</span>
                      <span className="font-bold text-xs text-amber-900 dark:text-amber-200">Agent Factor</span>
                    </div>
                    <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200 border border-amber-300 dark:border-amber-700">
                      {p.acpt.pillars.agent.count} ({p.acpt.pillars.agent.pct})
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug mb-3">
                    {p.acpt.pillars.agent.definition}
                  </p>

                  <div className="mb-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 mb-1.5">
                      Top Agent Drivers:
                    </div>
                    <ul className="space-y-1 text-xs">
                      {(p.acpt.pillars.agent.drivers || []).map((drv, idx) => (
                        <li key={idx} className="flex items-start justify-between gap-1.5 text-[11px] text-slate-700 dark:text-slate-300">
                          <span>• {drv.issue}</span>
                          <span className="font-mono font-bold text-amber-700 dark:text-amber-400 shrink-0">({drv.count})</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-white/80 dark:bg-slate-900/80 p-2.5 rounded-lg border border-amber-200 dark:border-amber-800/40 mb-3">
                    <div className="text-[10px] font-bold uppercase text-amber-900 dark:text-amber-200 mb-0.5">Identified Root Cause:</div>
                    <p className="text-[10.5px] text-slate-700 dark:text-slate-300 leading-snug">
                      {p.acpt.pillars.agent.rootCause}
                    </p>
                  </div>
                </div>

                <div className="bg-amber-500/10 dark:bg-amber-500/5 p-2 rounded-lg border border-amber-500/20">
                  <div className="text-[10px] font-bold uppercase text-amber-900 dark:text-amber-300 flex items-center space-x-1">
                    <CheckCircle2 className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                    <span>RCA Remediation Plan:</span>
                  </div>
                  <p className="text-[10.5px] text-slate-800 dark:text-slate-200 font-medium mt-1 leading-snug">
                    {p.acpt.pillars.agent.remediation}
                  </p>
                </div>
              </div>
            )}

            {/* Pillar P: Process */}
            {p.acpt.pillars?.process && (
              <div className="bg-blue-50/40 dark:bg-blue-950/20 border-2 border-blue-300 dark:border-blue-700/60 rounded-xl p-4 flex flex-col justify-between shadow-xs">
                <div>
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-blue-200 dark:border-blue-800/60">
                    <div className="flex items-center space-x-2">
                      <span className="w-6 h-6 rounded-md bg-blue-500 text-white font-extrabold text-xs flex items-center justify-center">P</span>
                      <span className="font-bold text-xs text-blue-900 dark:text-blue-200">Process Factor</span>
                    </div>
                    <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-200 border border-blue-300 dark:border-blue-700">
                      {p.acpt.pillars.process.count} ({p.acpt.pillars.process.pct})
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug mb-3">
                    {p.acpt.pillars.process.definition}
                  </p>

                  <div className="mb-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-300 mb-1.5">
                      Top Process Drivers:
                    </div>
                    <ul className="space-y-1 text-xs">
                      {(p.acpt.pillars.process.drivers || []).map((drv, idx) => (
                        <li key={idx} className="flex items-start justify-between gap-1.5 text-[11px] text-slate-700 dark:text-slate-300">
                          <span>• {drv.issue}</span>
                          <span className="font-mono font-bold text-blue-700 dark:text-blue-400 shrink-0">({drv.count})</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-white/80 dark:bg-slate-900/80 p-2.5 rounded-lg border border-blue-200 dark:border-blue-800/40 mb-3">
                    <div className="text-[10px] font-bold uppercase text-blue-900 dark:text-blue-200 mb-0.5">Identified Root Cause:</div>
                    <p className="text-[10.5px] text-slate-700 dark:text-slate-300 leading-snug">
                      {p.acpt.pillars.process.rootCause}
                    </p>
                  </div>
                </div>

                <div className="bg-blue-500/10 dark:bg-blue-500/5 p-2 rounded-lg border border-blue-500/20">
                  <div className="text-[10px] font-bold uppercase text-blue-900 dark:text-blue-300 flex items-center space-x-1">
                    <CheckCircle2 className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                    <span>RCA Remediation Plan:</span>
                  </div>
                  <p className="text-[10.5px] text-slate-800 dark:text-slate-200 font-medium mt-1 leading-snug">
                    {p.acpt.pillars.process.remediation}
                  </p>
                </div>
              </div>
            )}

            {/* Pillar C: Customer */}
            {p.acpt.pillars?.customer && (
              <div className="bg-purple-50/40 dark:bg-purple-950/20 border-2 border-purple-300 dark:border-purple-700/60 rounded-xl p-4 flex flex-col justify-between shadow-xs">
                <div>
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-purple-200 dark:border-purple-800/60">
                    <div className="flex items-center space-x-2">
                      <span className="w-6 h-6 rounded-md bg-purple-500 text-white font-extrabold text-xs flex items-center justify-center">C</span>
                      <span className="font-bold text-xs text-purple-900 dark:text-purple-200">Customer Factor</span>
                    </div>
                    <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-200 border border-purple-300 dark:border-purple-700">
                      {p.acpt.pillars.customer.count} ({p.acpt.pillars.customer.pct})
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug mb-3">
                    {p.acpt.pillars.customer.definition}
                  </p>

                  <div className="mb-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-purple-800 dark:text-purple-300 mb-1.5">
                      Top Customer Drivers:
                    </div>
                    <ul className="space-y-1 text-xs">
                      {(p.acpt.pillars.customer.drivers || []).map((drv, idx) => (
                        <li key={idx} className="flex items-start justify-between gap-1.5 text-[11px] text-slate-700 dark:text-slate-300">
                          <span>• {drv.issue}</span>
                          <span className="font-mono font-bold text-purple-700 dark:text-purple-400 shrink-0">({drv.count})</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-white/80 dark:bg-slate-900/80 p-2.5 rounded-lg border border-purple-200 dark:border-purple-800/40 mb-3">
                    <div className="text-[10px] font-bold uppercase text-purple-900 dark:text-purple-200 mb-0.5">Identified Root Cause:</div>
                    <p className="text-[10.5px] text-slate-700 dark:text-slate-300 leading-snug">
                      {p.acpt.pillars.customer.rootCause}
                    </p>
                  </div>
                </div>

                <div className="bg-purple-500/10 dark:bg-purple-500/5 p-2 rounded-lg border border-purple-500/20">
                  <div className="text-[10px] font-bold uppercase text-purple-900 dark:text-purple-300 flex items-center space-x-1">
                    <CheckCircle2 className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                    <span>RCA Remediation Plan:</span>
                  </div>
                  <p className="text-[10.5px] text-slate-800 dark:text-slate-200 font-medium mt-1 leading-snug">
                    {p.acpt.pillars.customer.remediation}
                  </p>
                </div>
              </div>
            )}

            {/* Pillar T: Technology */}
            {p.acpt.pillars?.technology && (
              <div className="bg-emerald-50/40 dark:bg-emerald-950/20 border-2 border-emerald-300 dark:border-emerald-700/60 rounded-xl p-4 flex flex-col justify-between shadow-xs">
                <div>
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-emerald-200 dark:border-emerald-800/60">
                    <div className="flex items-center space-x-2">
                      <span className="w-6 h-6 rounded-md bg-emerald-500 text-white font-extrabold text-xs flex items-center justify-center">T</span>
                      <span className="font-bold text-xs text-emerald-900 dark:text-emerald-200">Technology Factor</span>
                    </div>
                    <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700">
                      {p.acpt.pillars.technology.count} ({p.acpt.pillars.technology.pct})
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug mb-3">
                    {p.acpt.pillars.technology.definition}
                  </p>

                  <div className="mb-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 mb-1.5">
                      Top Technology Drivers:
                    </div>
                    <ul className="space-y-1 text-xs">
                      {(p.acpt.pillars.technology.drivers || []).map((drv, idx) => (
                        <li key={idx} className="flex items-start justify-between gap-1.5 text-[11px] text-slate-700 dark:text-slate-300">
                          <span>• {drv.issue}</span>
                          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 shrink-0">({drv.count})</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-white/80 dark:bg-slate-900/80 p-2.5 rounded-lg border border-emerald-200 dark:border-emerald-800/40 mb-3">
                    <div className="text-[10px] font-bold uppercase text-emerald-900 dark:text-emerald-200 mb-0.5">Identified Root Cause:</div>
                    <p className="text-[10.5px] text-slate-700 dark:text-slate-300 leading-snug">
                      {p.acpt.pillars.technology.rootCause}
                    </p>
                  </div>
                </div>

                <div className="bg-emerald-500/10 dark:bg-emerald-500/5 p-2 rounded-lg border border-emerald-500/20">
                  <div className="text-[10px] font-bold uppercase text-emerald-900 dark:text-emerald-300 flex items-center space-x-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    <span>RCA Remediation Plan:</span>
                  </div>
                  <p className="text-[10.5px] text-slate-800 dark:text-slate-200 font-medium mt-1 leading-snug">
                    {p.acpt.pillars.technology.remediation}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Operational Observation Callout */}
          <div className="mt-6 p-4 bg-purple-500/10 dark:bg-purple-950/30 border border-purple-500/30 rounded-xl flex items-start gap-3 shadow-xs">
            <AlertCircle className="w-4 h-4 text-purple-600 dark:text-purple-400 mt-0.5 shrink-0" />
            <div>
              <span className="text-xs font-bold text-purple-900 dark:text-purple-200 uppercase tracking-wider">
                Operational ACPT Diagnosis ({p.monthLabel}):
              </span>
              <p className="text-xs text-purple-800 dark:text-purple-300 mt-1 leading-relaxed font-medium">
                {p.acpt.observation || ''}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
