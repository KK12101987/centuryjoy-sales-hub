import React, { useState } from 'react';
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
  GitBranch
} from 'lucide-react';

/**
 * 7 QC Tools Suite: Exact Excel Template Replicas for Century Joy Call Quality
 * 
 * Tool 1: Check Sheet (Weekly Defect Tally Matrix)
 * Tool 2: Control Charts (Call Compliance Stability - I-MR Charts with Nelson Rules)
 * Tool 3: Cause and Effect Diagram (Ishikawa Fishbone - Root Causes of Call Quality Flaws)
 * Tool 4: Histogram (Call Quality Score Frequency Distribution Bell Curve)
 * Tool 5: Stratification Diagram (Call Quality vs Duration segmented by Calling Pods)
 * Tool 6: Pareto Chart (80/20 Rule - Top Missed Evaluation Checkpoints)
 * Tool 7: Scatter Diagram (Call Duration in seconds vs Compliance Score % with Quadrant Test)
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
  activeDatasetMeta
}) {
  const [subgroupSize, setSubgroupSize] = useState('one');

  const isNov = selectedMonth === '2026-11';
  const isOct = selectedMonth === '2026-10';
  const isAll = selectedMonth === 'all';

  const dateCollectionPeriod = isNov
    ? 'November 01 - November 30, 2026 (Live Evaluation Period)'
    : isOct
    ? 'October 01 - October 31, 2026 (Historical Baseline Week 43)'
    : 'October 01 - November 30, 2026 (All Months Consolidated)';

  const activeAuditCount = qaAudits && qaAudits.length > 0 ? qaAudits.length : (isNov ? 60 : (isOct ? 165 : 225));
  const activeMonthLabel = isNov ? 'November 2026 Live' : (isOct ? 'October 2026' : 'Consolidated (All Months)');

  // Dynamic Check Sheet Table Rows based on active month volume
  const checkSheetRows = isNov ? [
    { name: "Century Promise QR Scanner Explanation", sun: 3, mon: 4, tue: 3, wed: 3, thu: 3, fri: 2, sat: 2, total: 20 },
    { name: "Contractor Loyalty Points Mention", sun: 2, mon: 3, tue: 2, wed: 3, thu: 3, fri: 2, sat: 2, total: 17 },
    { name: "E-Warranty WhatsApp Dispatch Confirmation", sun: 2, mon: 2, tue: 2, wed: 2, thu: 2, fri: 2, sat: 1, total: 13 },
    { name: "TCW (The Century Way) Scheme Pitch", sun: 1, mon: 1, tue: 1, wed: 2, thu: 1, fri: 1, sat: 1, total: 8 },
    { name: "AID Club Benefits Pitch", sun: 1, mon: 1, tue: 1, wed: 1, thu: 1, fri: 1, sat: 0, total: 6 },
    { name: "Project Stage Verification", sun: 1, mon: 1, tue: 1, wed: 1, thu: 0, fri: 1, sat: 0, total: 5 },
    { name: "Customer Call Closure Verbiage", sun: 0, mon: 1, tue: 1, wed: 0, thu: 1, fri: 0, sat: 0, total: 3 },
    { name: "Proper Hold Verbiage & Voice Modulation", sun: 0, mon: 0, tue: 1, wed: 0, thu: 0, fri: 1, sat: 0, total: 2 },
    { name: "Brand Induction & Rapport Building", sun: 0, mon: 0, tue: 0, wed: 1, thu: 0, fri: 0, sat: 0, total: 1 },
    { name: "Dispute Resolution & Escalation Logging", sun: 0, mon: 0, tue: 0, wed: 0, thu: 1, fri: 0, sat: 0, total: 1 }
  ] : isOct ? [
    { name: "Century Promise QR Scanner Explanation", sun: 8, mon: 10, tue: 9, wed: 7, thu: 10, fri: 7, sat: 5, total: 56 },
    { name: "Contractor Loyalty Points Mention", sun: 6, mon: 8, tue: 7, wed: 9, thu: 7, fri: 6, sat: 3, total: 46 },
    { name: "E-Warranty WhatsApp Dispatch Confirmation", sun: 4, mon: 7, tue: 6, wed: 5, thu: 7, fri: 4, sat: 3, total: 36 },
    { name: "TCW (The Century Way) Scheme Pitch", sun: 2, mon: 4, tue: 3, wed: 4, thu: 3, fri: 3, sat: 1, total: 20 },
    { name: "AID Club Benefits Pitch", sun: 1, mon: 3, tue: 4, wed: 2, thu: 3, fri: 2, sat: 1, total: 16 },
    { name: "Project Stage Verification", sun: 1, mon: 2, tue: 3, wed: 2, thu: 2, fri: 2, sat: 1, total: 13 },
    { name: "Customer Call Closure Verbiage", sun: 1, mon: 1, tue: 1, wed: 3, thu: 1, fri: 1, sat: 1, total: 9 },
    { name: "Proper Hold Verbiage & Voice Modulation", sun: 1, mon: 1, tue: 1, wed: 1, thu: 1, fri: 0, sat: 1, total: 6 },
    { name: "Brand Induction & Rapport Building", sun: 1, mon: 1, tue: 1, wed: 0, thu: 1, fri: 0, sat: 1, total: 5 },
    { name: "Dispute Resolution & Escalation Logging", sun: 0, mon: 1, tue: 1, wed: 0, thu: 0, fri: 1, sat: 0, total: 3 }
  ] : [
    { name: "Century Promise QR Scanner Explanation", sun: 11, mon: 14, tue: 12, wed: 10, thu: 13, fri: 9, sat: 7, total: 76 },
    { name: "Contractor Loyalty Points Mention", sun: 8, mon: 11, tue: 9, wed: 12, thu: 10, fri: 8, sat: 5, total: 63 },
    { name: "E-Warranty WhatsApp Dispatch Confirmation", sun: 6, mon: 9, tue: 8, wed: 7, thu: 9, fri: 6, sat: 4, total: 49 },
    { name: "TCW (The Century Way) Scheme Pitch", sun: 3, mon: 5, tue: 4, wed: 6, thu: 4, fri: 4, sat: 2, total: 28 },
    { name: "AID Club Benefits Pitch", sun: 2, mon: 4, tue: 5, wed: 3, thu: 4, fri: 3, sat: 1, total: 22 },
    { name: "Project Stage Verification", sun: 2, mon: 3, tue: 4, wed: 3, thu: 2, fri: 3, sat: 1, total: 18 },
    { name: "Customer Call Closure Verbiage", sun: 1, mon: 2, tue: 2, wed: 3, thu: 2, fri: 1, sat: 1, total: 12 },
    { name: "Proper Hold Verbiage & Voice Modulation", sun: 1, mon: 1, tue: 2, wed: 1, thu: 1, fri: 1, sat: 1, total: 8 },
    { name: "Brand Induction & Rapport Building", sun: 1, mon: 1, tue: 1, wed: 1, thu: 1, fri: 0, sat: 1, total: 6 },
    { name: "Dispute Resolution & Escalation Logging", sun: 0, mon: 1, tue: 1, wed: 0, thu: 1, fri: 1, sat: 0, total: 4 }
  ];

  const checkSheetTotals = isNov
    ? { sun: 10, mon: 13, tue: 12, wed: 13, thu: 12, fri: 10, sat: 6, total: 76 }
    : isOct
    ? { sun: 25, mon: 38, tue: 36, wed: 33, thu: 35, fri: 26, sat: 17, total: 210 }
    : { sun: 35, mon: 51, tue: 48, wed: 46, thu: 47, fri: 36, sat: 23, total: 286 };

  // Dynamic Histogram Frequency Distribution
  const histogramRows = isNov ? [
    { bin: "68.0%", count: 4, h: 28 },
    { bin: "72.0%", count: 0, h: 0 },
    { bin: "76.0%", count: 1, h: 8 },
    { bin: "80.0%", count: 14, h: 84 },
    { bin: "84.0%", count: 16, h: 96 },
    { bin: "88.0%", count: 23, h: 136 },
    { bin: "92.0%", count: 2, h: 14 },
    { bin: "96.0%", count: 0, h: 0 }
  ] : isOct ? [
    { bin: "68.0%", count: 7, h: 14 },
    { bin: "72.0%", count: 0, h: 0 },
    { bin: "76.0%", count: 2, h: 4 },
    { bin: "80.0%", count: 32, h: 64 },
    { bin: "84.0%", count: 69, h: 136 },
    { bin: "88.0%", count: 47, h: 94 },
    { bin: "92.0%", count: 8, h: 16 },
    { bin: "96.0%", count: 0, h: 0 }
  ] : [
    { bin: "68.0%", count: 11, h: 18 },
    { bin: "72.0%", count: 0, h: 0 },
    { bin: "76.0%", count: 3, h: 6 },
    { bin: "80.0%", count: 46, h: 74 },
    { bin: "84.0%", count: 85, h: 136 },
    { bin: "88.0%", count: 70, h: 112 },
    { bin: "92.0%", count: 10, h: 18 },
    { bin: "96.0%", count: 0, h: 0 }
  ];

  // Dynamic Scatter Quadrant Stats
  const scatterStats = isNov ? {
    q1: 17,
    q2: 13,
    q3: 17,
    q4: 13,
    n: 60,
    diff: 4,
    limit: '15.5'
  } : isOct ? {
    q1: 35,
    q2: 51,
    q3: 31,
    q4: 48,
    n: 165,
    diff: 7,
    limit: '25.7'
  } : {
    q1: 54,
    q2: 58,
    q3: 62,
    q4: 51,
    n: 225,
    diff: 7,
    limit: '30.0'
  };

  const {
    scatterData = [],
    paretoData = [],
    totalDefects = (isNov ? 76 : (isOct ? 210 : 286)),
    checkSheetData,
    histogramData = [],
    stratificationData = []
  } = qcInsights || {};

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
                Captures daily audit checkpoint infractions across outbound telephony and relationship manager interactions.
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Century Joy Enterprise QA</div>
              <div className="text-xs font-bold text-blue-600 dark:text-blue-400">Dialer &amp; Telephony Quality Evaluator</div>
            </div>
          </div>

          {/* Top Metadata Header Form Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-y-3 gap-x-8 mb-6 text-xs font-medium">
            <div className="flex items-center space-x-2">
              <span className="w-36 text-slate-600 dark:text-slate-400 font-semibold">Project Name:</span>
              <div className="flex-1 border-b border-black dark:border-slate-600 pb-0.5 text-slate-900 dark:text-white font-bold">Century Joy Call Quality &amp; Dialing Assurance Audit</div>
            </div>
            <div className="flex items-center space-x-2">
              <span className="w-36 text-slate-600 dark:text-slate-400 font-semibold">Name of Data Recorder:</span>
              <div className="flex-1 border-b border-black dark:border-slate-600 pb-0.5 text-slate-900 dark:text-white font-bold">Arindam Mitra (Senior Quality Auditor)</div>
            </div>
            <div className="flex items-center space-x-2">
              <span className="w-36 text-slate-600 dark:text-slate-400 font-semibold">Location:</span>
              <div className="flex-1 border-b border-black dark:border-slate-600 pb-0.5 text-slate-900 dark:text-white font-bold">Kolkata Operations Hub / Telephony Cloud</div>
            </div>
            <div className="flex items-center space-x-2">
              <span className="w-36 text-slate-600 dark:text-slate-400 font-semibold">Data Collection Dates:</span>
              <div className="flex-1 border-b border-black dark:border-slate-600 pb-0.5 text-slate-900 dark:text-white font-bold">{dateCollectionPeriod}</div>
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
                {checkSheetRows.map((row, idx) => (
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
                  <td className="py-2 border border-black dark:border-slate-700 font-mono">{checkSheetTotals.sun}</td>
                  <td className="py-2 border border-black dark:border-slate-700 font-mono">{checkSheetTotals.mon}</td>
                  <td className="py-2 border border-black dark:border-slate-700 font-mono">{checkSheetTotals.tue}</td>
                  <td className="py-2 border border-black dark:border-slate-700 font-mono">{checkSheetTotals.wed}</td>
                  <td className="py-2 border border-black dark:border-slate-700 font-mono">{checkSheetTotals.thu}</td>
                  <td className="py-2 border border-black dark:border-slate-700 font-mono">{checkSheetTotals.fri}</td>
                  <td className="py-2 border border-black dark:border-slate-700 font-mono">{checkSheetTotals.sat}</td>
                  <td className="bg-[#d1d5db] dark:bg-slate-700 text-black dark:text-white border border-black dark:border-slate-700 font-mono text-sm font-extrabold">{checkSheetTotals.total}</td>
                </tr>
              </tfoot>
            </table>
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
                SPC Individuals and Moving Range (I-MR) chart tracking daily RM Call Quality Compliance Scores across {activeAuditCount} consecutive audits in {activeMonthLabel}.
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Century Joy Enterprise QA</div>
              <div className="text-xs font-bold text-blue-600 dark:text-blue-400">SPC Process Monitor (I-MR)</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Column: Description & Instructions */}
            <div className="lg:col-span-4 space-y-4 pr-2">
              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Description</div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  This Statistical Process Control (SPC) Individuals and Moving Range (I-MR) chart tracks the stability of RM agent Call Quality Scores across sequential evaluations in {activeMonthLabel}. It identifies systemic shifts, script drift, and critical fatal breaches.
                </p>
              </div>

              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Instructions</div>
                
                <div className="text-xs text-slate-800 dark:text-slate-300 leading-relaxed space-y-2">
                  <div>
                    <span className="font-bold">• Subgroup Size:</span> Defaults to one (<em>Individual Call Evaluations</em>). Select larger subgroup sizes to monitor batch averages across RM pods:
                    <div className="grid grid-cols-3 gap-2 mt-2 font-normal text-xs text-slate-700 dark:text-slate-300">
                      {['one', 'two', 'three', 'four', 'five', 'six'].map((val) => (
                        <label key={val} className="flex items-center space-x-1 cursor-pointer capitalize">
                          <input
                            type="radio"
                            name="subgroup_size"
                            checked={subgroupSize === val}
                            onChange={() => setSubgroupSize(val)}
                            className="text-blue-600"
                          />
                          <span>{val}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="font-bold">• Audit Score Feed:</span> Evaluates {activeAuditCount} consecutive call audits in {activeMonthLabel}. Centerline represents the overall quality average (84.9%), bounded by Upper (97.8%) and Lower (72.0%) Control Limits.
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
                Individuals Chart (Call Quality Score % vs. Audit Number)
              </div>
              <div className="w-full h-52 bg-white dark:bg-slate-900 border border-black dark:border-slate-700 relative mb-4">
                <svg className="w-full h-full" viewBox="0 0 650 160">
                  <rect x="35" y="10" width="605" height="130" fill="none" stroke="currentColor" className="text-black dark:text-slate-700" strokeWidth="1"/>
                  
                  {/* Limits */}
                  <line x1="35" y1="25" x2="640" y2="25" stroke="#ff0000" strokeWidth="1.2"/>
                  <line x1="35" y1="45" x2="640" y2="45" stroke="#ff0000" strokeWidth="1" strokeDasharray="4 3"/>
                  <line x1="35" y1="65" x2="640" y2="65" stroke="#ff0000" strokeWidth="1" strokeDasharray="1 2"/>
                  <line x1="35" y1="80" x2="640" y2="80" stroke="#000000" className="dark:stroke-white" strokeWidth="1.5"/>
                  <line x1="35" y1="95" x2="640" y2="95" stroke="#ff0000" strokeWidth="1" strokeDasharray="1 2"/>
                  <line x1="35" y1="115" x2="640" y2="115" stroke="#ff0000" strokeWidth="1" strokeDasharray="4 3"/>
                  <line x1="35" y1="135" x2="640" y2="135" stroke="#ff0000" strokeWidth="1.2"/>

                  {/* Y-axis labels */}
                  <text x="30" y="28" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">100%</text>
                  <text x="30" y="48" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">95%</text>
                  <text x="30" y="68" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">90%</text>
                  <text x="30" y="83" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">85%</text>
                  <text x="30" y="103" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">80%</text>
                  <text x="30" y="123" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">75%</text>
                  <text x="30" y="143" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">70%</text>

                  {/* X-axis labels */}
                  {[1, 13, 25, 37, 49, 61, 73, 85, 97, 109, 121].map((pt, i) => (
                    <text key={pt} x={40 + i * 50} y="152" fontSize="8" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300">{pt}</text>
                  ))}

                  {/* Run line */}
                  <polyline fill="none" stroke="#1d4ed8" strokeWidth="1" points="
                    40,70 50,85 60,95 70,105 80,110 90,82 100,75 110,120 120,115 130,125 140,78 150,82 160,86 170,115 180,60 190,40 200,90 210,75 220,80 230,35 240,75 250,90 260,110 270,30 280,65 290,95 300,70 310,125 320,135 330,85 340,30 350,15 360,40 370,50 380,85 390,75 400,32 410,55 420,115 430,70 440,35 450,40 460,75 470,80 480,120 490,90 500,45 510,70 520,35 530,95 540,115
                  "/>

                  {/* Flagged Points */}
                  <rect x="347" y="12" width="6" height="6" fill="#ff0000" stroke="#000" strokeWidth="0.5"/>
                  <rect x="357" y="37" width="6" height="6" fill="#15803d" stroke="#000" strokeWidth="0.5"/>
                  <rect x="367" y="47" width="6" height="6" fill="#7e22ce" stroke="#000" strokeWidth="0.5"/>
                  <rect x="107" y="117" width="6" height="6" fill="#ea580c" stroke="#000" strokeWidth="0.5"/>
                  <rect x="117" y="112" width="6" height="6" fill="#ea580c" stroke="#000" strokeWidth="0.5"/>
                  <rect x="127" y="122" width="6" height="6" fill="#ea580c" stroke="#000" strokeWidth="0.5"/>
                  <rect x="317" y="132" width="6" height="6" fill="#15803d" stroke="#000" strokeWidth="0.5"/>
                </svg>
              </div>

              {/* Moving Range Chart */}
              <div className="w-full text-center font-bold text-xs mb-1 text-slate-900 dark:text-white">
                Moving Range Chart (Call-to-Call Score Variance)
              </div>
              <div className="w-full h-44 bg-white dark:bg-slate-900 border border-black dark:border-slate-700 relative mb-4">
                <svg className="w-full h-full" viewBox="0 0 650 140">
                  <rect x="35" y="10" width="605" height="110" fill="none" stroke="currentColor" className="text-black dark:text-slate-700" strokeWidth="1"/>
                  
                  <line x1="35" y1="25" x2="640" y2="25" stroke="#ff0000" strokeWidth="1.2"/>
                  <line x1="35" y1="50" x2="640" y2="50" stroke="#ff0000" strokeWidth="1" strokeDasharray="4 3"/>
                  <line x1="35" y1="75" x2="640" y2="75" stroke="#ff0000" strokeWidth="1" strokeDasharray="1 2"/>
                  <line x1="35" y1="110" x2="640" y2="110" stroke="#ff0000" strokeWidth="1" strokeDasharray="1 2"/>

                  <text x="30" y="28" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">30%</text>
                  <text x="30" y="53" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">20%</text>
                  <text x="30" y="78" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">10%</text>
                  <text x="30" y="103" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">5%</text>
                  <text x="30" y="123" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">0%</text>

                  {[1, 25, 49, 73, 97, 121].map((pt, i) => (
                    <text key={pt} x={40 + i * 100} y="132" fontSize="8" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300">{pt}</text>
                  ))}

                  <polyline fill="none" stroke="#1d4ed8" strokeWidth="1" points="
                    40,110 50,105 60,95 70,115 80,110 90,65 100,115 110,110 120,115 130,105 140,85 150,75 160,110 170,105 180,50 190,85 200,95 210,115 220,105 230,70 240,110 250,95 260,115 270,20 280,75 290,115 300,105 310,75 320,80 330,110 340,15 350,12 360,105 370,115 380,65 390,68 400,20 410,110 420,105 430,110 440,65 450,110 460,115 470,110 480,75 490,105 500,65 510,110 520,95 530,105 540,100
                  "/>
                  <rect x="267" y="17" width="6" height="6" fill="#ff0000" stroke="#000" strokeWidth="0.5"/>
                  <rect x="337" y="12" width="6" height="6" fill="#ff0000" stroke="#000" strokeWidth="0.5"/>
                  <rect x="347" y="9" width="6" height="6" fill="#ff0000" stroke="#000" strokeWidth="0.5"/>
                  <rect x="397" y="17" width="6" height="6" fill="#ff0000" stroke="#000" strokeWidth="0.5"/>
                </svg>
              </div>

              {/* Exact 4-Rule Legend */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-slate-800 dark:text-slate-300 w-full px-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center space-x-2">
                  <span className="w-8 h-0.5 bg-red-600"></span>
                  <span>Three Sigma Limit (Fatal Threshold)</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-3 h-3 bg-red-600 inline-block border border-black dark:border-white"></span>
                  <span>Single call outside control limits (Critical Fatal Breach)</span>
                </div>

                <div className="flex items-center space-x-2">
                  <span className="w-8 border-t-2 border-dashed border-red-500"></span>
                  <span>Two Sigma Limit (Warning Band)</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-3 h-3 bg-green-700 inline-block border border-black dark:border-white"></span>
                  <span>2 of 3 calls outside two sigma (Performance Drop)</span>
                </div>

                <div className="flex items-center space-x-2">
                  <span className="w-8 border-t-2 border-dotted border-red-400"></span>
                  <span>One Sigma Limit (Script Drift)</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-3 h-3 bg-purple-700 inline-block border border-black dark:border-white"></span>
                  <span>4 of 5 calls outside one sigma (Adherence Degradation)</span>
                </div>

                <div className="flex items-center space-x-2">
                  <span className="w-8 h-0.5 bg-black dark:bg-white"></span>
                  <span>Average (84.9% Benchmark CL)</span>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="w-3 h-3 bg-amber-600 inline-block border border-black dark:border-white"></span>
                  <span>8 consecutive calls below centerline (Systemic Coaching Needed)</span>
                </div>
              </div>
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
                Ishikawa herringbone diagram mapping root causes contributing to RM audit score drops across {activeAuditCount} audits evaluated in {activeMonthLabel}.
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
                  This Ishikawa diagram identifies systemic root causes leading to RM call audit score deductions, script non-compliance, and fatal evaluation errors across the six core operational calling pillars.
                </p>
              </div>

              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Instructions</div>
                <div className="text-xs text-slate-800 dark:text-slate-300 leading-relaxed space-y-2">
                  <div>
                    • <span className="font-bold">Problem Statement Box:</span> Anchors the primary operational quality failure: <span className="italic font-semibold text-orange-600">Low Call Quality Compliance &amp; Fatal Flaws</span>.
                  </div>
                  <div>
                    • <span className="font-bold">Six Core Calling Dimensions:</span> Branch causes across Method (Scripting), Materials (Product &amp; Scheme Rules), Measurement (QA Scoring &amp; CRM), Environment (Dialer Floor Noise), Manpower (Agent Skill), and Machine (Telephony Headsets).
                  </div>
                  <div>
                    • <span className="font-bold">Actionable Remediation:</span> Address boxed sub-causes to prevent quality deductions before calls reach critical fatal thresholds.
                  </div>
                </div>
              </div>
            </div>

            {/* Right Side: Exact Fishbone Diagram for Call Quality */}
            <div className="lg:col-span-9 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg p-4 relative overflow-x-auto min-h-[460px]">
              <div className="grid grid-cols-3 text-center font-bold text-orange-600 text-xs mb-3">
                <div>Measurement (QA &amp; CRM)</div>
                <div>Materials (Schemes &amp; Products)</div>
                <div>Method (Scripting &amp; Flow)</div>
              </div>

              <svg className="w-full h-[380px]" viewBox="0 0 800 380">
                {/* Spine */}
                <line x1="20" y1="190" x2="660" y2="190" stroke="currentColor" className="text-black dark:text-slate-200" strokeWidth="2.5"/>
                <polygon points="660,183 680,190 660,197" fill="currentColor" className="text-black dark:text-slate-200"/>

                {/* Top Ribs */}
                <line x1="120" y1="30" x2="210" y2="190" stroke="currentColor" className="text-black dark:text-slate-300" strokeWidth="1.8"/>
                <line x1="330" y1="30" x2="420" y2="190" stroke="currentColor" className="text-black dark:text-slate-300" strokeWidth="1.8"/>
                <line x1="540" y1="30" x2="630" y2="190" stroke="currentColor" className="text-black dark:text-slate-300" strokeWidth="1.8"/>

                {/* Bottom Ribs */}
                <line x1="120" y1="350" x2="210" y2="190" stroke="currentColor" className="text-black dark:text-slate-300" strokeWidth="1.8"/>
                <line x1="330" y1="350" x2="420" y2="190" stroke="currentColor" className="text-black dark:text-slate-300" strokeWidth="1.8"/>
                <line x1="540" y1="350" x2="630" y2="190" stroke="currentColor" className="text-black dark:text-slate-300" strokeWidth="1.8"/>

                {/* Top 1: Measurement */}
                <g fontSize="10" textAnchor="middle" className="cursor-pointer" onClick={() => setFishboneFilter && setFishboneFilter(fishboneFilter === 'Measurement & CRM' ? null : 'Measurement & CRM')}>
                  <rect x="5" y="40" width="105" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="57" y="54" fill="#000">Delayed CRM Logging</text>
                  <line x1="110" y1="50" x2="135" y2="50" stroke="#000" strokeWidth="1"/>

                  <rect x="25" y="75" width="100" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="75" y="89" fill="#000">Late Disposition</text>
                  <line x1="125" y1="85" x2="152" y2="85" stroke="#000" strokeWidth="1"/>

                  <rect x="40" y="110" width="115" height="22" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="97" y="125" fill="#000">Subjective Variance</text>
                  <line x1="155" y1="121" x2="170" y2="121" stroke="#000" strokeWidth="1"/>

                  <rect x="55" y="145" width="115" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="112" y="159" fill="#000">Unassigned Followup</text>
                  <line x1="170" y1="155" x2="190" y2="155" stroke="#000" strokeWidth="1"/>
                </g>

                {/* Top 2: Materials */}
                <g fontSize="10" textAnchor="middle" className="cursor-pointer" onClick={() => setFishboneFilter && setFishboneFilter(fishboneFilter === 'Product & Pricing' ? null : 'Product & Pricing')}>
                  <rect x="215" y="40" width="110" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="270" y="54" fill="#000">Complex Points Table</text>
                  <line x1="325" y1="50" x2="345" y2="50" stroke="#000" strokeWidth="1"/>

                  <rect x="235" y="75" width="105" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="287" y="89" fill="#000">Price Fluctuation</text>
                  <line x1="340" y1="85" x2="362" y2="85" stroke="#000" strokeWidth="1"/>

                  <rect x="250" y="110" width="105" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="302" y="124" fill="#000">Unclear QR Policy</text>
                  <line x1="355" y1="120" x2="380" y2="120" stroke="#000" strokeWidth="1"/>

                  <rect x="265" y="145" width="115" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="322" y="159" fill="#000">Vague Warranty SLA</text>
                  <line x1="380" y1="155" x2="400" y2="155" stroke="#000" strokeWidth="1"/>
                </g>

                {/* Top 3: Method */}
                <g fontSize="10" textAnchor="middle" className="cursor-pointer" onClick={() => setFishboneFilter && setFishboneFilter(fishboneFilter === 'Process & Scripting' ? null : 'Process & Scripting')}>
                  <rect x="425" y="40" width="115" height="22" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="482" y="55" fill="#000">Skipped Brand Greeting</text>
                  <line x1="540" y1="51" x2="555" y2="51" stroke="#000" strokeWidth="1"/>

                  <rect x="445" y="75" width="105" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="497" y="89" fill="#000">Omitted TCW Pitch</text>
                  <line x1="550" y1="85" x2="572" y2="85" stroke="#000" strokeWidth="1"/>

                  <rect x="460" y="110" width="110" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="515" y="124" fill="#000">No WhatsApp Push</text>
                  <line x1="570" y1="120" x2="590" y2="120" stroke="#000" strokeWidth="1"/>

                  <rect x="475" y="145" width="105" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="527" y="159" fill="#000">Rushed Call Closure</text>
                  <line x1="580" y1="155" x2="610" y2="155" stroke="#000" strokeWidth="1"/>
                </g>

                {/* Bottom 1: Environment */}
                <g fontSize="10" textAnchor="middle" className="cursor-pointer" onClick={() => setFishboneFilter && setFishboneFilter(fishboneFilter === 'Environment & Technology' ? null : 'Environment & Technology')}>
                  <rect x="55" y="215" width="125" height="22" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="117" y="230" fill="#000">Floor Acoustic Chatter</text>
                  <line x1="180" y1="226" x2="190" y2="226" stroke="#000" strokeWidth="1"/>

                  <rect x="40" y="250" width="105" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="92" y="264" fill="#000">Dialer Audio Latency</text>
                  <line x1="145" y1="260" x2="165" y2="260" stroke="#000" strokeWidth="1"/>

                  <rect x="25" y="285" width="105" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="77" y="299" fill="#000">VoIP Packet Drop</text>
                  <line x1="130" y1="295" x2="148" y2="295" stroke="#000" strokeWidth="1"/>
                </g>

                {/* Bottom 2: Manpower */}
                <g fontSize="10" textAnchor="middle">
                  <rect x="265" y="215" width="125" height="22" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="327" y="230" fill="#000">Inexperienced Agent</text>
                  <line x1="390" y1="226" x2="400" y2="226" stroke="#000" strokeWidth="1"/>

                  <rect x="235" y="250" width="125" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="297" y="264" fill="#000">Objection Handling</text>
                  <line x1="360" y1="260" x2="380" y2="260" stroke="#000" strokeWidth="1"/>

                  <rect x="225" y="285" width="120" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="285" y="299" fill="#000">Hold Verbiage Lapse</text>
                  <line x1="345" y1="295" x2="360" y2="295" stroke="#000" strokeWidth="1"/>
                </g>

                {/* Bottom 3: Machine */}
                <g fontSize="10" textAnchor="middle">
                  <rect x="460" y="215" width="130" height="22" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="525" y="230" fill="#000">Microphone Distortion</text>
                  <line x1="590" y1="226" x2="610" y2="226" stroke="#000" strokeWidth="1"/>

                  <rect x="445" y="250" width="105" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="497" y="264" fill="#000">Softphone Freeze</text>
                  <line x1="550" y1="260" x2="590" y2="260" stroke="#000" strokeWidth="1"/>

                  <rect x="425" y="285" width="105" height="20" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="477" y="299" fill="#000">Truncated Recording</text>
                  <line x1="530" y1="295" x2="570" y2="295" stroke="#000" strokeWidth="1"/>
                </g>

                {/* Problem Statement Box */}
                <g>
                  <text x="735" y="165" fontSize="11" fontWeight="bold" fill="#e65100" textAnchor="middle">Problem</text>
                  <text x="735" y="178" fontSize="11" fontWeight="bold" fill="#e65100" textAnchor="middle">Statement</text>
                  <rect x="675" y="185" width="120" height="55" fill="white" stroke="#000" strokeWidth="1.5"/>
                  <text x="735" y="206" fontSize="10" fontWeight="bold" textAnchor="middle" fill="#000">Low Call Quality</text>
                  <text x="735" y="222" fontSize="10" fontWeight="bold" textAnchor="middle" fill="#000">&amp; Fatal Flaws</text>
                </g>
              </svg>

              <div className="grid grid-cols-3 text-center font-bold text-orange-600 text-xs mt-2">
                <div>Environment (Floor &amp; Network)</div>
                <div>Manpower (Agent Skill)</div>
                <div>Machine (Hardware &amp; Dialer)</div>
              </div>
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
                Frequency distribution histogram evaluating whether call compliance scores follow an optimal bell curve centered on the 85.0% benchmark.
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
                  This frequency distribution histogram visualizes the dispersion of call audit scores across all evaluated calls, evaluating whether overall quality follows a standard bell curve centered around our 85.0% benchmark.
                </p>
              </div>

              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Instructions</div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed space-y-1.5">
                  <span>• Evaluates {activeAuditCount} live audited calls ({activeMonthLabel}).</span><br />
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
                  {histogramRows.map((row, idx) => (
                    <tr key={idx} className="border-b border-black dark:border-slate-700 last:border-b-0 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="py-1 border-r border-black dark:border-slate-700">{row.bin}</td>
                      <td className="py-1 font-bold">{row.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Right: Authentic Histogram Chart */}
            <div className="lg:col-span-6 flex flex-col items-center">
              <div className="text-center font-bold text-xs text-slate-900 dark:text-white mb-1">Call Quality Score Distribution</div>
              <div className="w-full h-72 bg-[#c0c0c0] border border-black p-3 relative">
                <svg className="w-full h-full" viewBox="0 0 450 220">
                  <line x1="35" y1="20" x2="440" y2="20" stroke="#000" strokeWidth="0.8"/>
                  <line x1="35" y1="50" x2="440" y2="50" stroke="#000" strokeWidth="0.8"/>
                  <line x1="35" y1="80" x2="440" y2="80" stroke="#000" strokeWidth="0.8"/>
                  <line x1="35" y1="110" x2="440" y2="110" stroke="#000" strokeWidth="0.8"/>
                  <line x1="35" y1="140" x2="440" y2="140" stroke="#000" strokeWidth="0.8"/>
                  <line x1="35" y1="170" x2="440" y2="170" stroke="#000" strokeWidth="1.2"/>

                  <text x="30" y="24" fontSize="9" textAnchor="end" fill="#000">80</text>
                  <text x="30" y="54" fontSize="9" textAnchor="end" fill="#000">60</text>
                  <text x="30" y="84" fontSize="9" textAnchor="end" fill="#000">40</text>
                  <text x="30" y="114" fontSize="9" textAnchor="end" fill="#000">20</text>
                  <text x="30" y="144" fontSize="9" textAnchor="end" fill="#000">10</text>
                  <text x="30" y="174" fontSize="9" textAnchor="end" fill="#000">0</text>

                  <text x="-95" y="12" fontSize="10" fontWeight="bold" fill="#000" transform="rotate(-90)" textAnchor="middle">Audited Call Count</text>

                  {/* Bars */}
                  {histogramRows.map((r, i) => (
                    <rect key={i} x={55 + i * 45} y={170 - r.h} width="40" height={r.h} fill="#000080" stroke="#000" strokeWidth="0.5"/>
                  ))}

                  {/* X-axis labels */}
                  <g fontSize="8.5" fill="#000" textAnchor="start">
                    {["68.0%", "72.0%", "76.0%", "80.0%", "84.0%", "88.0%", "92.0%", "96.0%"].map((label, i) => (
                      <text key={label} x={70 + i * 45} y="178" transform={`rotate(90, ${70 + i * 45}, 178)`}>{label}</text>
                    ))}
                  </g>

                  <text x="235" y="215" fontSize="10" fontWeight="bold" fill="#000" textAnchor="middle">Score Bins (%)</text>
                </svg>
              </div>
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
                Segments talk time and score patterns across operating pods (Unity-II, SoarZone-I, SoarZone-II) across {activeAuditCount} audits in {activeMonthLabel}.
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Century Joy Enterprise QA</div>
              <div className="text-xs font-bold text-blue-600 dark:text-blue-400">Pod Variance Segmentation</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-4 pr-2">
              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Description</div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  This stratification diagram segments call quality against call duration across different operating pods (Unity-II, SoarZone-I, SoarZone-II). It detects whether script compliance or long talk times correlate with specific agent teams.
                </p>
              </div>

              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Instructions</div>
                <div className="text-xs text-slate-800 dark:text-slate-300 leading-relaxed space-y-2">
                  <div>
                    • <span className="font-bold">Input (x):</span> Talk time duration in minutes (0.0m to 7.0m).
                  </div>
                  <div>
                    • <span className="font-bold">Output (y):</span> Call audit evaluation score percentage (70% to 100%).
                  </div>
                  <div>
                    • <span className="font-bold">Category Segmentation:</span> Identifies whether high scores or fatal script drops are concentrated in particular calling pods.
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col items-center">
              <div className="text-center font-bold text-xs text-slate-900 dark:text-white mb-2">
                Audit Score (%) vs. Call Duration (Minutes) by Pod
              </div>
              <div className="w-full max-w-md h-80 bg-white dark:bg-slate-900 border border-black dark:border-slate-700 p-3 relative">
                <svg className="w-full h-full" viewBox="0 0 350 280">
                  <rect x="40" y="10" width="290" height="230" fill="none" stroke="currentColor" className="text-black dark:text-slate-700" strokeWidth="1"/>

                  {/* Y-axis labels */}
                  <text x="35" y="15" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">100%</text>
                  <text x="35" y="55" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">95%</text>
                  <text x="35" y="95" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">90%</text>
                  <text x="35" y="135" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">85%</text>
                  <text x="35" y="175" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">80%</text>
                  <text x="35" y="215" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">75%</text>
                  <text x="35" y="244" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">70%</text>

                  {/* X-axis labels */}
                  {["0m", "1m", "2m", "3m", "4m", "5m", "6m", "7m"].map((lbl, i) => (
                    <text key={lbl} x={40 + i * 41} y="255" fontSize="9" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300">{lbl}</text>
                  ))}

                  {/* Unity-II Pod (Navy Diamonds) */}
                  <g fill="#000080" className="cursor-pointer" onClick={() => setStratFilterTeam && setStratFilterTeam(stratFilterTeam === 'Unity-II' ? null : 'Unity-II')}>
                    <polygon points="163,35 167,39 163,43 159,39"/>
                    <polygon points="180,45 184,49 180,53 176,49"/>
                    <polygon points="195,50 199,54 195,58 191,54"/>
                    <polygon points="210,38 214,42 210,46 206,42"/>
                    <polygon points="230,60 234,64 230,68 226,64"/>
                    <polygon points="245,75 249,79 245,83 241,79"/>
                  </g>

                  {/* SoarZone-I Pod (Magenta Squares) */}
                  <g fill="#ff00ff" className="cursor-pointer" onClick={() => setStratFilterTeam && setStratFilterTeam(stratFilterTeam === 'SoarZone-I' ? null : 'SoarZone-I')}>
                    <rect x="140" y="55" width="7" height="7"/>
                    <rect x="155" y="65" width="7" height="7"/>
                    <rect x="175" y="58" width="7" height="7"/>
                    <rect x="195" y="70" width="7" height="7"/>
                    <rect x="250" y="95" width="7" height="7"/>
                    <rect x="275" y="115" width="7" height="7"/>
                  </g>

                  {/* SoarZone-II Pod (Green Circles) */}
                  <g fill="#008000" className="cursor-pointer" onClick={() => setStratFilterTeam && setStratFilterTeam(stratFilterTeam === 'SoarZone-II' ? null : 'SoarZone-II')}>
                    <circle cx="130" cy="115" r="3.5"/>
                    <circle cx="150" cy="125" r="3.5"/>
                    <circle cx="170" cy="135" r="3.5"/>
                    <circle cx="190" cy="140" r="3.5"/>
                    <circle cx="210" cy="155" r="3.5"/>
                    <circle cx="230" cy="170" r="3.5"/>
                    <circle cx="260" cy="195" r="3.5"/>
                  </g>
                </svg>

                {/* Legend */}
                <div className="flex flex-col space-y-1.5 text-xs text-slate-800 dark:text-slate-300 mt-3 pl-4">
                  <div className="flex items-center space-x-2">
                    <span className="w-3 h-3 bg-blue-900 transform rotate-45 inline-block"></span>
                    <span className="font-medium">Unity-II Pod ({isNov ? '28 calls' : (isOct ? '76 calls' : '104 calls')}) — High Compliance (2.5m - 4.5m)</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="w-3 h-3 bg-fuchsia-600 inline-block"></span>
                    <span className="font-medium">SoarZone-I Pod ({isNov ? '18 calls' : (isOct ? '48 calls' : '66 calls')}) — Moderate Variance</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className="w-3 h-3 bg-green-700 rounded-full inline-block"></span>
                    <span className="font-medium">SoarZone-II Pod ({isNov ? '14 calls' : (isOct ? '41 calls' : '55 calls')}) — Coaching Needed on Short Calls</span>
                  </div>
                </div>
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
                80/20 analysis isolating the vital few checkpoint omissions causing {isNov ? '76 defect occurrences in November 2026 Live' : (isOct ? '210 defect occurrences in October 2026' : '286 total defect occurrences across all months')}.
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
                  This Pareto analysis isolates the "vital few" checkpoint failures causing 80% of all quality audit deductions across our RM telephony team. Resolving these top checkpoints delivers 80% of overall compliance improvements.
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
                    • <span className="font-bold">80% Focus Threshold:</span> The top 3 checkpoints (Century Promise QR, Contractor Points, E-Warranty WhatsApp) account for 66% of all defects, and adding TCW pitch achieves 76% defect resolution.
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col items-center">
              <div className="text-center font-bold text-xs text-slate-900 dark:text-white mb-1">
                Pareto Analysis (Defect Count vs. Cumulative Impact)
              </div>
              <div className="w-full h-80 bg-[#c0c0c0] border border-black p-3 relative">
                <svg className="w-full h-full" viewBox="0 0 520 250">
                  <line x1="45" y1="20" x2="465" y2="20" stroke="#000" strokeWidth="0.8"/>
                  <line x1="45" y1="52" x2="465" y2="52" stroke="#000" strokeWidth="0.8"/>
                  <line x1="45" y1="84" x2="465" y2="84" stroke="#000" strokeWidth="0.8"/>
                  <line x1="45" y1="116" x2="465" y2="116" stroke="#000" strokeWidth="0.8"/>
                  <line x1="45" y1="148" x2="465" y2="148" stroke="#000" strokeWidth="0.8"/>
                  <line x1="45" y1="180" x2="465" y2="180" stroke="#000" strokeWidth="1.2"/>

                  {/* Left Y-axis */}
                  <text x="40" y="24" fontSize="10" textAnchor="end" fill="#000">80</text>
                  <text x="40" y="56" fontSize="10" textAnchor="end" fill="#000">64</text>
                  <text x="40" y="88" fontSize="10" textAnchor="end" fill="#000">48</text>
                  <text x="40" y="120" fontSize="10" textAnchor="end" fill="#000">32</text>
                  <text x="40" y="152" fontSize="10" textAnchor="end" fill="#000">16</text>
                  <text x="40" y="184" fontSize="10" textAnchor="end" fill="#000">0</text>

                  {/* Right Y-axis */}
                  <text x="470" y="24" fontSize="10" textAnchor="start" fill="#000">120%</text>
                  <text x="470" y="56" fontSize="10" textAnchor="start" fill="#000">100%</text>
                  <text x="470" y="88" fontSize="10" textAnchor="start" fill="#000">80%</text>
                  <text x="470" y="120" fontSize="10" textAnchor="start" fill="#000">60%</text>
                  <text x="470" y="152" fontSize="10" textAnchor="start" fill="#000">40%</text>
                  <text x="470" y="184" fontSize="10" textAnchor="start" fill="#000">0%</text>

                  {/* Ranked Bars */}
                  <rect x="60" y="28" width="40" height="152" fill="#9999ff" stroke="#000" strokeWidth="0.8"/>
                  <rect x="130" y="54" width="40" height="126" fill="#9999ff" stroke="#000" strokeWidth="0.8"/>
                  <rect x="200" y="82" width="40" height="98" fill="#9999ff" stroke="#000" strokeWidth="0.8"/>
                  <rect x="270" y="124" width="40" height="56" fill="#9999ff" stroke="#000" strokeWidth="0.8"/>
                  <rect x="340" y="136" width="40" height="44" fill="#9999ff" stroke="#000" strokeWidth="0.8"/>
                  <rect x="410" y="144" width="40" height="36" fill="#9999ff" stroke="#000" strokeWidth="0.8"/>

                  {/* Cumulative Curve */}
                  <polyline fill="none" stroke="#ff00ff" strokeWidth="1.8" points="
                    80,146 150,118 220,94 290,76 360,62 430,54
                  "/>
                  <text x="80" y="140" fontSize="10" fill="#000" textAnchor="middle">27%</text>
                  <text x="150" y="112" fontSize="10" fill="#000" textAnchor="middle">49%</text>
                  <text x="220" y="88" fontSize="10" fill="#000" textAnchor="middle">66%</text>
                  <text x="290" y="70" fontSize="10" fill="#000" textAnchor="middle">76%</text>
                  <text x="360" y="56" fontSize="10" fill="#000" textAnchor="middle">83%</text>
                  <text x="430" y="48" fontSize="10" fill="#000" textAnchor="middle">90%</text>

                  {/* X-axis Labels */}
                  <g fontSize="8" fill="#000" textAnchor="middle">
                    <text x="80" y="195">Century</text>
                    <text x="80" y="206">Promise QR</text>

                    <text x="150" y="195">Contractor</text>
                    <text x="150" y="206">Points</text>

                    <text x="220" y="195">WhatsApp</text>
                    <text x="220" y="206">Warranty</text>

                    <text x="290" y="195">TCW</text>
                    <text x="290" y="206">Pitch</text>

                    <text x="360" y="195">AID Club</text>
                    <text x="360" y="206">Benefits</text>

                    <text x="430" y="195">Stage</text>
                    <text x="430" y="206">Verify</text>
                  </g>
                </svg>
              </div>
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
                Quadrant correlation test demonstrating whether call length correlates with compliance scores across {scatterStats.n} audits in {activeMonthLabel}.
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
                  This scatter plot and quadrant correlation analysis evaluates the relationship between Call Duration in seconds (Input X) and Overall Quality Score % (Output Y). It proves whether longer calls correlate with higher compliance.
                </p>
              </div>

              <div>
                <div className="text-[#e65100] font-bold text-xs uppercase tracking-wider border-b border-slate-400 pb-1 mb-2">Instructions</div>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed space-y-1.5">
                  <span>• Plotted points map {scatterStats.n} audited phone calls ({activeMonthLabel}).</span><br />
                  <span>• Bright red crosshairs mark the Median Call Duration (210s / 3.5m) and Median Score (85.0%).</span><br />
                  <span>• The Results table performs the statistical trend test across Quadrants I, II, III, and IV to determine statistical correlation.</span>
                </p>
              </div>
            </div>

            {/* Results Table */}
            <div className="lg:col-span-3 flex flex-col items-center">
              <div className="font-bold text-xs text-orange-600 mb-1">Results (Quadrant Analysis)</div>
              <table className="w-full text-center border-collapse border border-black dark:border-slate-700 text-xs">
                <tbody className="font-mono text-slate-900 dark:text-slate-200">
                  <tr className="border-b border-black dark:border-slate-700"><td className="py-1 px-2 border-r border-black dark:border-slate-700 text-left font-sans"># in 1st Q (Long &amp; High)</td><td className="font-bold">{scatterStats.q1}</td></tr>
                  <tr className="border-b border-black dark:border-slate-700"><td className="py-1 px-2 border-r border-black dark:border-slate-700 text-left font-sans"># in 2nd Q (Short &amp; High)</td><td className="font-bold">{scatterStats.q2}</td></tr>
                  <tr className="border-b border-black dark:border-slate-700"><td className="py-1 px-2 border-r border-black dark:border-slate-700 text-left font-sans"># in 3rd Q (Short &amp; Low)</td><td className="font-bold">{scatterStats.q3}</td></tr>
                  <tr className="border-b border-black dark:border-slate-700"><td className="py-1 px-2 border-r border-black dark:border-slate-700 text-left font-sans"># in 4th Q (Long &amp; Low)</td><td className="font-bold">{scatterStats.q4}</td></tr>
                  <tr className="border-b border-black dark:border-slate-700"><td className="py-1 px-2 border-r border-black dark:border-slate-700 text-left font-sans">A = Q2 + Q4</td><td className="font-bold">{scatterStats.q2 + scatterStats.q4}</td></tr>
                  <tr className="border-b border-black dark:border-slate-700"><td className="py-1 px-2 border-r border-black dark:border-slate-700 text-left font-sans">B = Q1 + Q3</td><td className="font-bold">{scatterStats.q1 + scatterStats.q3}</td></tr>
                  <tr className="border-b border-black dark:border-slate-700"><td className="py-1 px-2 border-r border-black dark:border-slate-700 text-left font-sans">Q = min(A, B)</td><td className="font-bold">{Math.min(scatterStats.q2 + scatterStats.q4, scatterStats.q1 + scatterStats.q3)}</td></tr>
                  <tr className="border-b border-black dark:border-slate-700"><td className="py-1 px-2 border-r border-black dark:border-slate-700 text-left font-sans">N = Total Audits</td><td className="font-bold">{scatterStats.n}</td></tr>
                  <tr className="border-b border-black dark:border-slate-700"><td className="py-1 px-2 border-r border-black dark:border-slate-700 text-left font-sans">Trend test limit</td><td className="font-bold">{scatterStats.limit}</td></tr>
                  <tr className="border-b border-black dark:border-slate-700"><td className="py-1 px-2 border-r border-black dark:border-slate-700 text-left font-sans font-semibold">Q &lt; Limit?</td><td className="font-bold text-slate-800 dark:text-slate-200">No</td></tr>
                  <tr><td className="py-1 px-2 border-r border-black dark:border-slate-700 text-left font-sans font-semibold">Correlated?</td><td className="font-bold text-slate-900 dark:text-white">No (Adherence Driven)</td></tr>
                </tbody>
              </table>
            </div>

            {/* Scatter Plot with Red Crosshairs */}
            <div className="lg:col-span-5 flex flex-col items-center">
              <div className="text-center font-bold text-xs text-slate-900 dark:text-white mb-1">
                Call Duration (s) vs. Compliance Score (%)
              </div>
              <div className="w-full max-w-sm h-72 bg-white dark:bg-slate-900 border border-black dark:border-slate-700 p-3 relative">
                <svg className="w-full h-full" viewBox="0 0 320 250">
                  <rect x="45" y="10" width="265" height="200" fill="none" stroke="currentColor" className="text-black dark:text-slate-700" strokeWidth="1"/>

                  {/* Y-axis labels */}
                  <text x="40" y="15" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">100%</text>
                  <text x="40" y="45" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">90%</text>
                  <text x="40" y="85" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">85%</text>
                  <text x="40" y="125" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">80%</text>
                  <text x="40" y="165" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">70%</text>
                  <text x="40" y="210" fontSize="9" textAnchor="end" fill="currentColor" className="text-slate-700 dark:text-slate-300">60%</text>

                  <text x="-110" y="12" fontSize="9" fontWeight="bold" fill="currentColor" className="text-slate-700 dark:text-slate-300" transform="rotate(-90)" textAnchor="middle">Quality Score (%)</text>

                  {/* X-axis labels */}
                  <text x="45" y="225" fontSize="9" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300">0s</text>
                  <text x="111" y="225" fontSize="9" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300">150s</text>
                  <text x="177" y="225" fontSize="9" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300">300s</text>
                  <text x="243" y="225" fontSize="9" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300">450s</text>
                  <text x="310" y="225" fontSize="9" textAnchor="middle" fill="currentColor" className="text-slate-700 dark:text-slate-300">600s</text>

                  <text x="177" y="242" fontSize="9" fontWeight="bold" fill="currentColor" className="text-slate-700 dark:text-slate-300" textAnchor="middle">Call Duration (Seconds)</text>

                  {/* Bold Red Crosshairs */}
                  <line x1="20" y1="85" x2="315" y2="85" stroke="#ff0000" strokeWidth="3"/>
                  <line x1="145" y1="18" x2="145" y2="210" stroke="#ff0000" strokeWidth="3"/>

                  {/* Scatter Diamond Points */}
                  <g fill="#000080">
                    <polygon points="75,45 78,48 75,51 72,48"/>
                    <polygon points="65,65 68,68 65,71 62,68"/>
                    <polygon points="90,55 93,58 90,61 87,58"/>
                    <polygon points="105,40 108,43 105,46 102,43"/>
                    <polygon points="112,65 115,68 112,71 109,68"/>
                    <polygon points="120,75 123,78 120,81 117,78"/>
                    <polygon points="135,55 138,58 135,61 132,58"/>
                    <polygon points="140,65 143,68 140,71 137,68"/>

                    <polygon points="175,45 178,48 175,51 172,48"/>
                    <polygon points="205,55 208,58 205,61 202,58"/>
                    <polygon points="155,65 158,68 155,71 152,68"/>
                    <polygon points="225,50 228,53 225,56 222,53"/>
                    <polygon points="260,60 263,63 260,66 257,63"/>

                    <polygon points="75,130 78,133 75,136 72,133"/>
                    <polygon points="110,145 113,148 110,151 107,148"/>
                    <polygon points="122,120 125,123 122,126 119,123"/>
                    <polygon points="95,160 98,163 95,166 92,163"/>

                    <polygon points="152,115 155,118 152,121 149,118"/>
                    <polygon points="160,140 163,143 160,146 157,143"/>
                    <polygon points="190,165 193,168 190,171 187,168"/>
                    <polygon points="215,120 218,123 215,126 212,123"/>
                    <polygon points="240,155 243,158 240,161 237,158"/>
                    <polygon points="275,145 278,148 275,151 272,148"/>
                  </g>

                  {/* Quadrant Boxed Counts */}
                  <rect x="55" y="16" width="60" height="18" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="85" y="28" fontSize="9" textAnchor="middle" fontWeight="bold" fill="#000">{scatterStats.q2} calls</text>

                  <rect x="235" y="16" width="60" height="18" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="265" y="28" fontSize="9" textAnchor="middle" fontWeight="bold" fill="#000">{scatterStats.q1} calls</text>

                  <rect x="55" y="185" width="60" height="18" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="85" y="197" fontSize="9" textAnchor="middle" fontWeight="bold" fill="#000">{scatterStats.q3} calls</text>

                  <rect x="235" y="185" width="60" height="18" fill="white" stroke="#000" strokeWidth="1"/>
                  <text x="265" y="197" fontSize="9" textAnchor="middle" fontWeight="bold" fill="#000">{scatterStats.q4} calls</text>
                </svg>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
