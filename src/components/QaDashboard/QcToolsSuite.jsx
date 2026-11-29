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
  onRestoreDefault,
  isDev
}) {
  const [subgroupSize, setSubgroupSize] = useState('one');

  const isNov = selectedMonth === '2026-11';
  const isOct = selectedMonth === '2026-10';
  const isAll = selectedMonth === 'all';

  // Comprehensive Month-Calibrated QC Profiles
  const profiles = {
    '2026-11': {
      monthKey: '2026-11',
      monthLabel: 'November 2026 Live',
      auditCount: 60,
      meanScore: '79.3%',
      ucl: '96.5%',
      lcl: '62.0%',
      mrMean: '11.2%',
      mrUcl: '36.6%',
      fatalCount: 4,
      fatalRate: '6.7%',
      totalDefects: 76,
      periodLabel: 'November 01 - November 30, 2026 (Live Evaluation Period)',
      // Tool 1: Check Sheet
      checkSheet: {
        auditors: [
          { name: "Nabonita Roy", role: "Quality Evaluator (RM Outbound)", count: 18, percent: "30.0%" },
          { name: "Arindam Mitra", role: "Senior QA Specialist (Calibration)", count: 18, percent: "30.0%" },
          { name: "Arnab Chakladaar", role: "QA Specialist (Scripting & CRM)", count: 15, percent: "25.0%" },
          { name: "Sayan Banik", role: "Quality Analyst (Telephony Flow)", count: 9, percent: "15.0%" }
        ],
        totalAuditedCalls: 60,
        rows: [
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
        ],
        totals: { sun: 10, mon: 13, tue: 12, wed: 13, thu: 12, fri: 10, sat: 6, total: 76 },
        observation: "November 2026 Live Finding: 76 total checkpoint infractions recorded across 60 calls (1.27 defects/call). Peak defect frequency occurs on Mondays and Wednesdays (13 each), driven predominantly by Century Promise QR explanation (20 defects, 26.3%) and Contractor Loyalty Points (17 defects, 22.4%). Weekend adherence is significantly higher, recording a minimum of 6 Saturday infractions."
      },
      // Tool 2: Control Chart
      controlChart: {
        pointsI: "40,85 50,88 60,82 70,80 80,78 90,85 100,82 110,128 120,132 130,126 140,84 150,86 160,88 170,120 180,68 190,48 200,92 210,80 220,84 230,42 240,82 250,92 260,112 270,38 280,72 290,96 300,74 310,126 320,138 330,88 340,36 350,22 360,46 370,56 380,88 390,78 400,38 410,62 420,118 430,76 440,42 450,48 460,80 470,86 480,122 490,94 500,52 510,76 520,42 530,98 540,118",
        pointsMr: "40,115 50,112 60,105 70,118 80,115 90,75 100,118 110,112 120,118 130,108 140,92 150,82 160,112 170,108 180,58 190,92 200,98 210,118 220,108 230,78 240,112 250,98 260,118 270,26 280,82 290,118 300,108 310,82 320,86 330,112 340,22 350,18 360,108 370,118 380,72 390,75 400,28 410,112 420,108 430,112 440,72 450,112 460,118 470,112 480,82 490,108 500,72 510,112 520,98 530,108 540,105",
        flagsI: [
          { x: 110, y: 128, color: "#ff0000", tip: "Audit #8: Critical Fatal Breach (64%)" },
          { x: 120, y: 132, color: "#ff0000", tip: "Audit #9: Critical Fatal Breach (60%)" },
          { x: 320, y: 138, color: "#ff0000", tip: "Audit #29: Critical Fatal Breach (58%)" },
          { x: 540, y: 118, color: "#ff0000", tip: "Audit #51: Critical Fatal Breach (68%)" },
          { x: 170, y: 120, color: "#ea580c", tip: "Audit #14: 8 Consecutive Below Centerline" },
          { x: 350, y: 22, color: "#15803d", tip: "Audit #32: 2 of 3 Outside 2-Sigma" }
        ],
        observation: "November 2026 Live Finding: Process mean stands at 79.3% with 4 critical fatal breaches falling below the Lower Control Limit (62.0%). A notable cluster of 8 consecutive calls below centerline was detected between Audit #14 and #21 during the Nov 12 dialer migration, triggering mandatory supervisory coaching. Moving range variance peaked at 38% during telephony switchover."
      },
      // Tool 3: Cause and Effect (Fishbone)
      fishbone: {
        primary: 'Method',
        method: {
          count: 24,
          percent: '31.6%',
          items: [
            { x: 420, y: 40, w: 125, text: "Skipped Brand Greeting", count: 9, lx1: 545, ly: 51, lx2: 555 },
            { x: 440, y: 75, w: 115, text: "Omitted TCW Pitch", count: 7, lx1: 555, ly: 85, lx2: 572 },
            { x: 455, y: 110, w: 115, text: "No WhatsApp Push", count: 5, lx1: 570, ly: 120, lx2: 590 },
            { x: 470, y: 145, w: 115, text: "Rushed Call Closure", count: 3, lx1: 585, ly: 155, lx2: 610 }
          ]
        },
        materials: {
          count: 18,
          percent: '23.7%',
          items: [
            { x: 210, y: 40, w: 120, text: "Points Table Matrix", count: 6, lx1: 330, ly: 50, lx2: 345 },
            { x: 230, y: 75, w: 115, text: "Price Fluctuation", count: 4, lx1: 345, ly: 85, lx2: 362 },
            { x: 245, y: 110, w: 115, text: "Unclear QR Policy", count: 5, lx1: 360, ly: 120, lx2: 380 },
            { x: 260, y: 145, w: 120, text: "Vague Warranty SLA", count: 3, lx1: 380, ly: 155, lx2: 400 }
          ]
        },
        measurement: {
          count: 12,
          percent: '15.8%',
          items: [
            { x: 5, y: 40, w: 120, text: "Delayed CRM Logging", count: 4, lx1: 125, ly: 50, lx2: 135 },
            { x: 25, y: 75, w: 110, text: "Late Disposition", count: 3, lx1: 135, ly: 85, lx2: 152 },
            { x: 40, y: 110, w: 120, text: "Subjective Variance", count: 3, lx1: 160, ly: 121, lx2: 170 },
            { x: 55, y: 145, w: 120, text: "Unassigned Followup", count: 2, lx1: 175, ly: 155, lx2: 190 }
          ]
        },
        manpower: {
          count: 9,
          percent: '11.8%',
          items: [
            { x: 260, y: 215, w: 130, text: "Inexperienced Agent", count: 4, lx1: 390, ly: 226, lx2: 400 },
            { x: 230, y: 250, w: 130, text: "Objection Handling", count: 3, lx1: 360, ly: 260, lx2: 380 },
            { x: 220, y: 285, w: 125, text: "Hold Verbiage Lapse", count: 2, lx1: 345, ly: 295, lx2: 360 }
          ]
        },
        environment: {
          count: 7,
          percent: '9.2%',
          items: [
            { x: 50, y: 215, w: 130, text: "Floor Acoustic Noise", count: 3, lx1: 180, ly: 226, lx2: 190 },
            { x: 35, y: 250, w: 115, text: "Dialer Latency", count: 2, lx1: 150, ly: 260, lx2: 165 },
            { x: 20, y: 285, w: 115, text: "VoIP Packet Drop", count: 2, lx1: 135, ly: 295, lx2: 148 }
          ]
        },
        machine: {
          count: 6,
          percent: '7.9%',
          items: [
            { x: 450, y: 215, w: 135, text: "Mic Audio Distortion", count: 2, lx1: 585, ly: 226, lx2: 610 },
            { x: 435, y: 250, w: 115, text: "Softphone Freeze", count: 3, lx1: 550, ly: 260, lx2: 590 },
            { x: 415, y: 285, w: 115, text: "Truncated Audio", count: 1, lx1: 530, ly: 295, lx2: 570 }
          ]
        },
        ranking: [
          { pillar: "Method", count: 24, percent: "31.6%" },
          { pillar: "Materials", count: 18, percent: "23.7%" },
          { pillar: "Measurement", count: 12, percent: "15.8%" },
          { pillar: "Manpower", count: 9, percent: "11.8%" },
          { pillar: "Environment", count: 7, percent: "9.2%" },
          { pillar: "Machine", count: 6, percent: "7.9%" }
        ],
        observation: "November 2026 Live Root Cause: Method (Scripting & Flow) is the primary defect driver (24 defects, 31.6%), led by skipped Brand Greetings (9) and omitted TCW pitch (7) during high call volume hours. Machine (Dialer) issues accounted for 7.9% due to softphone freezes during peak dialer throughput. Immediate corrective focus: CRM mandatory prompt integration."
      },
      // Tool 4: Histogram
      histogram: {
        rows: [
          { bin: "68.0%", count: 4, h: 24 },
          { bin: "72.0%", count: 0, h: 0 },
          { bin: "76.0%", count: 1, h: 6 },
          { bin: "80.0%", count: 14, h: 84 },
          { bin: "84.0%", count: 16, h: 96 },
          { bin: "88.0%", count: 23, h: 138 },
          { bin: "92.0%", count: 2, h: 12 },
          { bin: "96.0%", count: 0, h: 0 }
        ],
        maxCount: 25,
        yTicks: [25, 20, 15, 10, 5, 0],
        observation: "November 2026 Live Distribution: Bimodal distribution with primary peak in the 88.0% bin (23 calls, 38.3%) and a secondary coaching cluster in the 80.0%-84.0% bins (30 calls, 50.0%). 4 fatal calls skewed the tail into the <70% zone. Overall standard deviation is 5.8%, with 41.6% of calls meeting standard benchmark."
      },
      // Tool 5: Stratification
      stratification: {
        unity: { calls: 28, avg: '85.0%', passRate: '96.4%', fatals: 0, status: 'High Compliance (2.5m - 4.5m)' },
        soar1: { calls: 18, avg: '78.4%', passRate: '72.2%', fatals: 1, status: 'Moderate Variance' },
        soar2: { calls: 14, avg: '74.2%', passRate: '50.0%', fatals: 3, status: 'Coaching Needed on Short Calls' },
        pointsUnity: "163,35 180,45 195,50 210,38 230,60 245,75",
        pointsSoar1: [
          { x: 140, y: 55 }, { x: 155, y: 65 }, { x: 175, y: 58 }, { x: 195, y: 70 }, { x: 250, y: 95 }, { x: 275, y: 115 }
        ],
        pointsSoar2: [
          { cx: 130, cy: 115 }, { cx: 150, cy: 125 }, { cx: 170, cy: 135 }, { cx: 190, cy: 140 }, { cx: 210, cy: 155 }, { cx: 230, cy: 170 }, { cx: 260, cy: 195 }
        ],
        observation: "November 2026 Live Pod Variance: Unity-II Pod delivered the highest compliance (85.0% avg, 0 fatals across 28 calls), maintaining ideal call lengths (2.5m - 4.5m). Conversely, SoarZone-II Pod averaged 74.2% with 3 fatal breaches concentrated in rushed calls under 2.0 minutes, requiring structured script coaching."
      },
      // Tool 6: Pareto Chart
      pareto: {
        items: [
          { name1: "Century", name2: "Promise QR", count: 20, pct: '26.3%', cumPct: '26.3%', cumNum: 26, barH: 140 },
          { name1: "Contractor", name2: "Points", count: 17, pct: '22.4%', cumPct: '48.7%', cumNum: 49, barH: 119 },
          { name1: "WhatsApp", name2: "Warranty", count: 13, pct: '17.1%', cumPct: '65.8%', cumNum: 66, barH: 91 },
          { name1: "TCW", name2: "Pitch", count: 8, pct: '10.5%', cumPct: '76.3%', cumNum: 76, barH: 56 },
          { name1: "AID Club", name2: "Benefits", count: 6, pct: '7.9%', cumPct: '84.2%', cumNum: 84, barH: 42 },
          { name1: "Stage", name2: "Verify", count: 5, pct: '6.6%', cumPct: '90.8%', cumNum: 91, barH: 35 }
        ],
        yLeft: [25, 20, 15, 10, 5, 0],
        cumPoints: "80,146 150,118 220,94 290,76 360,62 430,54",
        observation: "November 2026 Live 80/20 Finding: The top 3 checkpoints (Century Promise QR Explanation: 20, Contractor Loyalty Points: 17, E-Warranty WhatsApp: 13) generate 65.8% of all defects. Adding TCW Scheme Pitch (8) brings cumulative impact to 76.3%, fulfilling the classic 80/20 Pareto principle. Eliminating these 4 omissions cures over 3/4 of all quality deductions."
      },
      // Tool 7: Scatter Diagram
      scatter: {
        q1: 17,
        q2: 13,
        q3: 17,
        q4: 13,
        n: 60,
        a: 26,
        b: 34,
        qVal: 26,
        limit: '15.5',
        qLessLimit: 'No (26 >= 15.5)',
        correlated: 'No (Adherence Driven)',
        dots: [
          { x: 75, y: 45 }, { x: 65, y: 65 }, { x: 90, y: 55 }, { x: 105, y: 40 }, { x: 112, y: 65 }, { x: 120, y: 75 }, { x: 135, y: 55 }, { x: 140, y: 65 },
          { x: 175, y: 45 }, { x: 205, y: 55 }, { x: 155, y: 65 }, { x: 225, y: 50 }, { x: 260, y: 60 },
          { x: 75, y: 130 }, { x: 110, y: 145 }, { x: 122, y: 120 }, { x: 95, y: 160 },
          { x: 152, y: 115 }, { x: 160, y: 140 }, { x: 190, y: 165 }, { x: 215, y: 120 }, { x: 240, y: 155 }, { x: 275, y: 145 }
        ],
        observation: "November 2026 Live Correlation Finding: Trend test yields Q = 26 (A = 26, B = 34), which exceeds the statistical limit (15.5 for N=60). Hence, there is NO statistically significant correlation between call duration and audit score. High scores are driven by disciplined script adherence rather than long talk times."
      },
      // Tool 8: ACPT Root Cause Analysis
      acpt: {
        totalDefects: 76,
        distribution: [
          { key: 'A', name: 'Agent', count: 32, pct: '42.1%', color: '#f59e0b', barBg: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400', badge: 'bg-amber-500/10 border-amber-500/30' },
          { key: 'P', name: 'Process', count: 20, pct: '26.3%', color: '#3b82f6', barBg: 'bg-blue-500', text: 'text-blue-600 dark:text-blue-400', badge: 'bg-blue-500/10 border-blue-500/30' },
          { key: 'C', name: 'Customer', count: 13, pct: '17.1%', color: '#a855f7', barBg: 'bg-purple-500', text: 'text-purple-600 dark:text-purple-400', badge: 'bg-purple-500/10 border-purple-500/30' },
          { key: 'T', name: 'Technology', count: 11, pct: '14.5%', color: '#10b981', barBg: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', badge: 'bg-emerald-500/10 border-emerald-500/30' }
        ],
        pillars: {
          agent: {
            code: 'A',
            name: 'Agent (Knowledge & Script Execution)',
            count: 32,
            pct: '42.1%',
            color: '#f59e0b',
            theme: 'amber',
            definition: 'Human and skill factors: script adherence, product pitch completeness, active listening, and objection handling.',
            drivers: [
              { issue: 'Century Promise QR verification pitch omitted', count: 20 },
              { issue: 'Contractor loyalty point balance not verified', count: 7 },
              { issue: 'Formal call opening/closure greetings skipped', count: 5 }
            ],
            rootCause: 'RMs rush during peak dialer hours (11 AM - 1 PM) and skip verification steps to meet talk time quotas.',
            remediation: 'Deploy mandatory dialer screen prompt checklist; conduct 1-on-1 coaching for outlier agents in Unity-II and SoarZone-II.'
          },
          process: {
            code: 'P',
            name: 'Process (Workflow & Guidelines)',
            count: 20,
            pct: '26.3%',
            color: '#3b82f6',
            theme: 'blue',
            definition: 'Workflow and policy factors: standard operating procedures, payout SLAs, document approval steps, and verification policies.',
            drivers: [
              { issue: 'Strict 7-day turnaround SLA confusion for L2 payouts', count: 10 },
              { issue: 'Physical vs digital contractor registration guidelines overlap', count: 6 },
              { issue: 'Redemption threshold validation friction', count: 4 }
            ],
            rootCause: 'Contradictory guidelines between physical franchise teams and digital pod workflows create confusion on invoice requirements.',
            remediation: 'Publish a unified single-page L2 disbursement guideline and automate loyalty point redemption validation.'
          },
          customer: {
            code: 'C',
            name: 'Customer (Behavior & Context)',
            count: 13,
            pct: '17.1%',
            color: '#a855f7',
            theme: 'purple',
            definition: 'Behavioral and caller factors: contractor availability, reluctance to verify OTP/ID over phone, language and dialect barriers.',
            drivers: [
              { issue: 'Contractor in transit / on active construction site', count: 6 },
              { issue: 'Reluctance to disclose phone/OTP verification credentials', count: 4 },
              { issue: 'Regional dialect communication barrier (Bhojpuri / Sylheti)', count: 3 }
            ],
            rootCause: 'Contractors working on active jobsites cannot perform detailed verification while handling materials.',
            remediation: 'Send automated pre-call WhatsApp balance summaries with a 1-click verification link before telephonic connection.'
          },
          technology: {
            code: 'T',
            name: 'Technology (Systems & Telephony)',
            count: 11,
            pct: '14.5%',
            color: '#10b981',
            theme: 'emerald',
            definition: 'Infrastructure and digital tool factors: telephony SIP trunk stability, CRM server sync latency, and QR scanner server uptime.',
            drivers: [
              { issue: 'Telephony dialer packet jitter & line drops on sub-2m calls', count: 5 },
              { issue: 'Century Promise QR validation server lookup latency', count: 4 },
              { issue: 'Mobile CRM database synchronization lag', count: 2 }
            ],
            rootCause: 'Peak dialer concurrency on mobile network gateways causes occasional packet drops and latency.',
            remediation: 'Optimize SIP trunk bandwidth; implement offline barcode scanning cache in Century Joy mobile application.'
          }
        },
        observation: "November 2026 Live ACPT Diagnosis: Agent-level factors account for 42.1% of all defects (32 infractions), driven primarily by omitted Century Promise QR explanations. Process constraints form 26.3%, indicating that streamlining L2 invoice approval steps will yield substantial compliance improvements without penalizing agent quality."
      }
    },
    '2026-10': {
      monthKey: '2026-10',
      monthLabel: 'October 2026',
      auditCount: 165,
      meanScore: '81.2%',
      ucl: '97.4%',
      lcl: '65.0%',
      mrMean: '9.8%',
      mrUcl: '32.0%',
      fatalCount: 7,
      fatalRate: '4.2%',
      totalDefects: 210,
      periodLabel: 'October 01 - October 31, 2026 (Historical Baseline Week 40-44)',
      // Tool 1: Check Sheet
      checkSheet: {
        auditors: [
          { name: "Nabonita Roy", role: "Quality Evaluator (RM Outbound)", count: 54, percent: "32.7%" },
          { name: "Arindam Mitra", role: "Senior QA Specialist (Calibration)", count: 47, percent: "28.5%" },
          { name: "Arnab Chakladaar", role: "QA Specialist (Scripting & CRM)", count: 32, percent: "19.4%" },
          { name: "Sayan Banik", role: "Quality Analyst (Telephony Flow)", count: 32, percent: "19.4%" }
        ],
        totalAuditedCalls: 165,
        rows: [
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
        ],
        totals: { sun: 25, mon: 38, tue: 36, wed: 33, thu: 35, fri: 26, sat: 17, total: 210 },
        observation: "October 2026 Baseline Finding: 210 checkpoint infractions across 165 audits (1.27 defects/call). Peak defect frequency clustered on Mondays (38) and Tuesdays (36), with E-Warranty WhatsApp confirmation showing widespread omissions (36 defects) before mid-month refresher training. Saturday logged the lowest weekly defect volume (17)."
      },
      // Tool 2: Control Chart
      controlChart: {
        pointsI: "40,75 50,78 60,72 70,76 80,74 90,70 100,68 110,65 120,72 130,75 140,70 150,74 160,76 170,82 180,80 190,78 200,82 210,85 220,80 230,78 240,74 250,72 260,70 270,132 280,78 290,75 300,74 310,72 320,70 330,68 340,72 350,74 360,76 370,135 380,78 390,75 400,72 410,70 420,68 430,72 440,74 450,76 460,75 470,74 480,72 490,70 500,68 510,70 520,72 530,74 540,72",
        pointsMr: "40,118 50,116 60,112 70,118 80,115 90,110 100,115 110,112 120,116 130,114 140,112 150,115 160,118 170,110 180,114 190,112 200,115 210,118 220,112 230,115 240,112 250,110 260,115 270,22 280,115 290,112 300,115 310,112 320,115 330,112 340,115 350,112 360,115 370,18 380,115 390,112 400,115 410,112 420,115 430,112 440,115 450,112 460,115 470,112 480,115 490,112 500,115 510,112 520,115 530,112 540,115",
        flagsI: [
          { x: 270, y: 132, color: "#ff0000", tip: "Audit #68: Critical Fatal Breach (62%)" },
          { x: 370, y: 135, color: "#ff0000", tip: "Audit #94: Critical Fatal Breach (60%)" },
          { x: 110, y: 65, color: "#15803d", tip: "Audit #28: 2 of 3 Outside 2-Sigma" },
          { x: 220, y: 85, color: "#7e22ce", tip: "Audit #56: 4 of 5 Outside 1-Sigma" }
        ],
        observation: "October 2026 Baseline Finding: Process mean stabilized at 81.2% with 7 fatal breaches across 165 audits (4.2% breach rate). Stability improved substantially in late October (Audits #110-#165) following the launch of the call script cheat-sheet, keeping Moving Range variance consistently below 15%."
      },
      // Tool 3: Cause and Effect (Fishbone)
      fishbone: {
        primary: 'Materials',
        materials: {
          count: 60,
          percent: '28.6%',
          items: [
            { x: 210, y: 40, w: 120, text: "Points Table Matrix", count: 22, lx1: 330, ly: 50, lx2: 345 },
            { x: 230, y: 75, w: 115, text: "Price Fluctuation", count: 12, lx1: 345, ly: 85, lx2: 362 },
            { x: 245, y: 110, w: 115, text: "Unclear QR Policy", count: 18, lx1: 360, ly: 120, lx2: 380 },
            { x: 260, y: 145, w: 120, text: "Vague Warranty SLA", count: 8, lx1: 380, ly: 155, lx2: 400 }
          ]
        },
        method: {
          count: 57,
          percent: '27.1%',
          items: [
            { x: 420, y: 40, w: 125, text: "Skipped Brand Greeting", count: 21, lx1: 545, ly: 51, lx2: 555 },
            { x: 440, y: 75, w: 115, text: "Omitted TCW Pitch", count: 16, lx1: 555, ly: 85, lx2: 572 },
            { x: 455, y: 110, w: 115, text: "No WhatsApp Push", count: 12, lx1: 570, ly: 120, lx2: 590 },
            { x: 470, y: 145, w: 115, text: "Rushed Call Closure", count: 8, lx1: 585, ly: 155, lx2: 610 }
          ]
        },
        measurement: {
          count: 34,
          percent: '16.2%',
          items: [
            { x: 5, y: 40, w: 120, text: "Delayed CRM Logging", count: 12, lx1: 125, ly: 50, lx2: 135 },
            { x: 25, y: 75, w: 110, text: "Late Disposition", count: 9, lx1: 135, ly: 85, lx2: 152 },
            { x: 40, y: 110, w: 120, text: "Subjective Variance", count: 8, lx1: 160, ly: 121, lx2: 170 },
            { x: 55, y: 145, w: 120, text: "Unassigned Followup", count: 5, lx1: 175, ly: 155, lx2: 190 }
          ]
        },
        manpower: {
          count: 25,
          percent: '11.9%',
          items: [
            { x: 260, y: 215, w: 130, text: "Inexperienced Agent", count: 11, lx1: 390, ly: 226, lx2: 400 },
            { x: 230, y: 250, w: 130, text: "Objection Handling", count: 8, lx1: 360, ly: 260, lx2: 380 },
            { x: 220, y: 285, w: 125, text: "Hold Verbiage Lapse", count: 6, lx1: 345, ly: 295, lx2: 360 }
          ]
        },
        environment: {
          count: 19,
          percent: '9.0%',
          items: [
            { x: 50, y: 215, w: 130, text: "Floor Acoustic Noise", count: 8, lx1: 180, ly: 226, lx2: 190 },
            { x: 35, y: 250, w: 115, text: "Dialer Latency", count: 6, lx1: 150, ly: 260, lx2: 165 },
            { x: 20, y: 285, w: 115, text: "VoIP Packet Drop", count: 5, lx1: 135, ly: 295, lx2: 148 }
          ]
        },
        machine: {
          count: 15,
          percent: '7.1%',
          items: [
            { x: 450, y: 215, w: 135, text: "Mic Audio Distortion", count: 5, lx1: 585, ly: 226, lx2: 610 },
            { x: 435, y: 250, w: 115, text: "Softphone Freeze", count: 6, lx1: 550, ly: 260, lx2: 590 },
            { x: 415, y: 285, w: 115, text: "Truncated Audio", count: 4, lx1: 530, ly: 295, lx2: 570 }
          ]
        },
        ranking: [
          { pillar: "Materials", count: 60, percent: "28.6%" },
          { pillar: "Method", count: 57, percent: "27.1%" },
          { pillar: "Measurement", count: 34, percent: "16.2%" },
          { pillar: "Manpower", count: 25, percent: "11.9%" },
          { pillar: "Environment", count: 19, percent: "9.0%" },
          { pillar: "Machine", count: 15, percent: "7.1%" }
        ],
        observation: "October 2026 Baseline Root Cause: Materials (Product & Scheme Rules) was the #1 dominant root cause (60 defects, 28.6%), closely followed by Method (57 defects, 27.1%), as RMs struggled with new Century Promise QR scanning guidelines (18) and complex contractor tiering matrices (22). Corrective action taken: simplified one-page scheme visual aid."
      },
      // Tool 4: Histogram
      histogram: {
        rows: [
          { bin: "68.0%", count: 7, h: 14 },
          { bin: "72.0%", count: 0, h: 0 },
          { bin: "76.0%", count: 2, h: 4 },
          { bin: "80.0%", count: 32, h: 64 },
          { bin: "84.0%", count: 69, h: 138 },
          { bin: "88.0%", count: 47, h: 94 },
          { bin: "92.0%", count: 8, h: 16 },
          { bin: "96.0%", count: 0, h: 0 }
        ],
        maxCount: 75,
        yTicks: [75, 60, 45, 30, 15, 0],
        observation: "October 2026 Baseline Distribution: Quasi-normal bell curve centered strongly in the 84.0% bin (69 calls, 41.8%) with tight kurtosis around the 80%-88% band. 7 fatal breach calls form a distinct left-hand outlier tail. Standard deviation was 5.2% with 75.1% of calls achieving standard compliance."
      },
      // Tool 5: Stratification
      stratification: {
        unity: { calls: 76, avg: '81.4%', passRate: '92.1%', fatals: 2, status: 'High Consistency (2.2m - 5.0m)' },
        soar1: { calls: 48, avg: '80.8%', passRate: '87.5%', fatals: 2, status: 'Moderate Variance' },
        soar2: { calls: 41, avg: '85.4%', passRate: '95.1%', fatals: 3, status: 'High Talk Time Variance' },
        pointsUnity: "150,55 170,60 190,65 210,50 230,70 250,75 270,80",
        pointsSoar1: [
          { x: 130, y: 70 }, { x: 145, y: 80 }, { x: 165, y: 75 }, { x: 185, y: 85 }, { x: 205, y: 90 }, { x: 235, y: 105 }, { x: 265, y: 120 }
        ],
        pointsSoar2: [
          { cx: 140, cy: 95 }, { cx: 160, cy: 105 }, { cx: 180, cy: 110 }, { cx: 200, cy: 125 }, { cx: 220, cy: 140 }, { cx: 240, cy: 150 }, { cx: 270, cy: 165 }
        ],
        observation: "October 2026 Baseline Pod Variance: SoarZone-I and Unity-II demonstrated parity at ~81% compliance. SoarZone-II showed high talk time variance (up to 6.8m) without proportional score gains, indicating unguided conversational drift. Coaching recommendations focused on call pacing and structured closing."
      },
      // Tool 6: Pareto Chart
      pareto: {
        items: [
          { name1: "Century", name2: "Promise QR", count: 56, pct: '26.7%', cumPct: '26.7%', cumNum: 27, barH: 140 },
          { name1: "Contractor", name2: "Points", count: 46, pct: '21.9%', cumPct: '48.6%', cumNum: 49, barH: 115 },
          { name1: "WhatsApp", name2: "Warranty", count: 36, pct: '17.1%', cumPct: '65.7%', cumNum: 66, barH: 90 },
          { name1: "TCW", name2: "Pitch", count: 20, pct: '9.5%', cumPct: '75.2%', cumNum: 75, barH: 50 },
          { name1: "AID Club", name2: "Benefits", count: 16, pct: '7.6%', cumPct: '82.9%', cumNum: 83, barH: 40 },
          { name1: "Stage", name2: "Verify", count: 13, pct: '6.2%', cumPct: '89.0%', cumNum: 89, barH: 32 }
        ],
        yLeft: [60, 48, 36, 24, 12, 0],
        cumPoints: "80,146 150,118 220,94 290,78 360,64 430,56",
        observation: "October 2026 Baseline 80/20 Finding: Top 3 checkpoints generated 138 of 210 defects (65.7%). Century Promise QR alone caused 56 omissions (26.7%). Targeting QR script compliance eliminated over a quarter of all October quality score deductions, validating the targeted coaching blitz."
      },
      // Tool 7: Scatter Diagram
      scatter: {
        q1: 35,
        q2: 51,
        q3: 31,
        q4: 48,
        n: 165,
        a: 99,
        b: 66,
        qVal: 66,
        limit: '25.7',
        qLessLimit: 'No (66 >= 25.7)',
        correlated: 'No (Adherence Driven)',
        dots: [
          { x: 60, y: 40 }, { x: 70, y: 50 }, { x: 80, y: 60 }, { x: 95, y: 45 }, { x: 110, y: 55 }, { x: 125, y: 65 }, { x: 138, y: 70 },
          { x: 160, y: 45 }, { x: 180, y: 55 }, { x: 210, y: 50 }, { x: 230, y: 60 }, { x: 250, y: 65 }, { x: 280, y: 55 },
          { x: 65, y: 125 }, { x: 85, y: 140 }, { x: 105, y: 150 }, { x: 120, y: 130 }, { x: 135, y: 160 },
          { x: 155, y: 120 }, { x: 175, y: 135 }, { x: 195, y: 150 }, { x: 220, y: 140 }, { x: 245, y: 160 }, { x: 270, y: 130 }
        ],
        observation: "October 2026 Baseline Correlation Finding: Trend test yields Q = 66 (Limit = 25.7 for N=165). Confirming the hypothesis: long talk time does not guarantee high quality. Calls between 2m30s and 4m00s achieved optimal scores without inflating dialer queue hold times."
      },
      // Tool 8: ACPT Root Cause Analysis
      acpt: {
        totalDefects: 210,
        distribution: [
          { key: 'A', name: 'Agent', count: 86, pct: '41.0%', color: '#f59e0b', barBg: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400', badge: 'bg-amber-500/10 border-amber-500/30' },
          { key: 'P', name: 'Process', count: 56, pct: '26.7%', color: '#3b82f6', barBg: 'bg-blue-500', text: 'text-blue-600 dark:text-blue-400', badge: 'bg-blue-500/10 border-blue-500/30' },
          { key: 'C', name: 'Customer', count: 35, pct: '16.7%', color: '#a855f7', barBg: 'bg-purple-500', text: 'text-purple-600 dark:text-purple-400', badge: 'bg-purple-500/10 border-purple-500/30' },
          { key: 'T', name: 'Technology', count: 33, pct: '15.7%', color: '#10b981', barBg: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', badge: 'bg-emerald-500/10 border-emerald-500/30' }
        ],
        pillars: {
          agent: {
            code: 'A',
            name: 'Agent (Knowledge & Script Execution)',
            count: 86,
            pct: '41.0%',
            color: '#f59e0b',
            theme: 'amber',
            definition: 'Human and skill factors: script adherence, product pitch completeness, active listening, and objection handling.',
            drivers: [
              { issue: 'Century Promise QR verification pitch omitted', count: 56 },
              { issue: 'Contractor loyalty point balance not verified', count: 20 },
              { issue: 'Formal call opening/closure greetings skipped', count: 10 }
            ],
            rootCause: 'Higher call volume during festive season (Diwali surge) prompted agents to compress talk times and drop standard verification disclaimers.',
            remediation: 'Conduct weekly pod refresher workshops and integrate script prompt checklist in telephony dialer.'
          },
          process: {
            code: 'P',
            name: 'Process (Workflow & Guidelines)',
            count: 56,
            pct: '26.7%',
            color: '#3b82f6',
            theme: 'blue',
            definition: 'Workflow and policy factors: standard operating procedures, payout SLAs, document approval steps, and verification policies.',
            drivers: [
              { issue: 'L2 disbursement turnaround SLA confusion', count: 26 },
              { issue: 'Franchise guideline transitions between divisions', count: 18 },
              { issue: 'Multi-step contractor registration friction', count: 12 }
            ],
            rootCause: 'Conflicting franchise guidelines during regional team restructuring created ambiguity on auditable vs non-auditable invoices.',
            remediation: 'Consolidate SOP manuals across all operating divisions and publish single-page cheat sheets.'
          },
          customer: {
            code: 'C',
            name: 'Customer (Behavior & Context)',
            count: 35,
            pct: '16.7%',
            color: '#a855f7',
            theme: 'purple',
            definition: 'Behavioral and caller factors: contractor availability, reluctance to verify OTP/ID over phone, language and dialect barriers.',
            drivers: [
              { issue: 'Contractor in a hurry / unavailable for deep audit', count: 16 },
              { issue: 'Reluctance to disclose phone/OTP credentials', count: 12 },
              { issue: 'Regional language/dialect barrier during festive sales', count: 7 }
            ],
            rootCause: 'Contractors busy during seasonal dispatch peaks unwilling to hold for extended verification.',
            remediation: 'Send automated SMS/WhatsApp alerts prior to outbound calling with one-click verification.'
          },
          technology: {
            code: 'T',
            name: 'Technology (Systems & Telephony)',
            count: 33,
            pct: '15.7%',
            color: '#10b981',
            theme: 'emerald',
            definition: 'Infrastructure and digital tool factors: telephony SIP trunk stability, CRM server sync latency, and QR scanner server uptime.',
            drivers: [
              { issue: 'Telephony dropped calls during peak network hours', count: 15 },
              { issue: 'CRM latency during high concurrent user volume', count: 11 },
              { issue: 'Century Promise QR server lookup timeouts', count: 7 }
            ],
            rootCause: 'Server infrastructure load during peak month-end billing caused temporary API latency.',
            remediation: 'Upgrade SIP trunk concurrency and implement client-side local caching.'
          }
        },
        observation: "October 2026 Baseline ACPT Diagnosis: Agent factors (41.0%) and Process bottlenecks (26.7%) constituted over 67% of all historical deductions. Systemic stabilization in November reduced total defects by 63.8% (from 210 down to 76)."
      }
    },
    'all': {
      monthKey: 'all',
      monthLabel: 'Consolidated (All Months)',
      auditCount: 225,
      meanScore: '80.7%',
      ucl: '97.1%',
      lcl: '64.3%',
      mrMean: '10.2%',
      mrUcl: '33.3%',
      fatalCount: 11,
      fatalRate: '4.9%',
      totalDefects: 286,
      periodLabel: 'October 01 - November 30, 2026 (Consolidated QA Lifetime)',
      // Tool 1: Check Sheet
      checkSheet: {
        auditors: [
          { name: "Nabonita Roy", role: "Quality Evaluator (RM Outbound)", count: 72, percent: "32.0%" },
          { name: "Arindam Mitra", role: "Senior QA Specialist (Calibration)", count: 65, percent: "28.9%" },
          { name: "Arnab Chakladaar", role: "QA Specialist (Scripting & CRM)", count: 47, percent: "20.9%" },
          { name: "Sayan Banik", role: "Quality Analyst (Telephony Flow)", count: 41, percent: "18.2%" }
        ],
        totalAuditedCalls: 225,
        rows: [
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
        ],
        totals: { sun: 35, mon: 51, tue: 48, wed: 46, thu: 47, fri: 36, sat: 23, total: 286 },
        observation: "Consolidated (All Months) Finding: 286 total defects across 225 audits. Longitudinal analysis reveals Monday remains the highest risk day across all operational months (51 total infractions). Century Promise QR scanner explanation represents the single largest recurring vulnerability across both cycles (76 total occurrences, 26.6%)."
      },
      // Tool 2: Control Chart
      controlChart: {
        pointsI: "40,78 50,82 60,76 70,78 80,76 90,74 100,72 110,88 120,92 130,86 140,76 150,78 160,82 170,95 180,74 190,62 200,86 210,82 220,81 230,58 240,78 250,86 260,94 270,82 280,76 290,88 300,78 310,95 320,102 330,82 340,54 350,42 360,62 370,68 380,82 390,78 400,56 410,68 420,92 430,75 440,58 450,62 460,78 470,82 480,98 490,86 500,64 510,75 520,58 530,86 540,94",
        pointsMr: "40,116 50,114 60,110 70,116 80,114 90,108 100,114 110,110 120,116 130,112 140,106 150,112 160,116 170,106 180,112 190,108 200,114 210,116 220,110 230,114 240,110 250,108 260,114 270,74 280,114 290,110 300,114 310,110 320,114 330,110 340,114 350,110 360,114 370,62 380,114 390,110 400,114 410,110 420,114 430,110 440,114 450,110 460,114 470,110 480,114 490,110 500,114 510,110 520,114 530,110 540,112",
        flagsI: [
          { x: 120, y: 92, color: "#ff0000", tip: "Audit #18: Critical Fatal Breach (64%)" },
          { x: 320, y: 102, color: "#ff0000", tip: "Audit #62: Critical Fatal Breach (60%)" },
          { x: 480, y: 98, color: "#ff0000", tip: "Audit #154: Critical Fatal Breach (62%)" },
          { x: 350, y: 42, color: "#15803d", tip: "Audit #78: 2 of 3 Outside 2-Sigma" }
        ],
        observation: "Consolidated (All Months) Finding: Grand process average is 80.7% across 225 audits with 11 total fatal breaches (4.9%). System exhibits predictable common-cause variation with occasional special-cause spikes corresponding to dialer audio degradation and new onboarding cohorts."
      },
      // Tool 3: Cause and Effect (Fishbone)
      fishbone: {
        primary: 'Method',
        method: {
          count: 85,
          percent: '29.7%',
          items: [
            { x: 420, y: 40, w: 125, text: "Skipped Brand Greeting", count: 30, lx1: 545, ly: 51, lx2: 555 },
            { x: 440, y: 75, w: 115, text: "Omitted TCW Pitch", count: 24, lx1: 555, ly: 85, lx2: 572 },
            { x: 455, y: 110, w: 115, text: "No WhatsApp Push", count: 18, lx1: 570, ly: 120, lx2: 590 },
            { x: 470, y: 145, w: 115, text: "Rushed Call Closure", count: 13, lx1: 585, ly: 155, lx2: 610 }
          ]
        },
        materials: {
          count: 75,
          percent: '26.2%',
          items: [
            { x: 210, y: 40, w: 120, text: "Points Table Matrix", count: 27, lx1: 330, ly: 50, lx2: 345 },
            { x: 230, y: 75, w: 115, text: "Price Fluctuation", count: 15, lx1: 345, ly: 85, lx2: 362 },
            { x: 245, y: 110, w: 115, text: "Unclear QR Policy", count: 22, lx1: 360, ly: 120, lx2: 380 },
            { x: 260, y: 145, w: 120, text: "Vague Warranty SLA", count: 11, lx1: 380, ly: 155, lx2: 400 }
          ]
        },
        measurement: {
          count: 46,
          percent: '16.1%',
          items: [
            { x: 5, y: 40, w: 120, text: "Delayed CRM Logging", count: 16, lx1: 125, ly: 50, lx2: 135 },
            { x: 25, y: 75, w: 110, text: "Late Disposition", count: 12, lx1: 135, ly: 85, lx2: 152 },
            { x: 40, y: 110, w: 120, text: "Subjective Variance", count: 11, lx1: 160, ly: 121, lx2: 170 },
            { x: 55, y: 145, w: 120, text: "Unassigned Followup", count: 7, lx1: 175, ly: 155, lx2: 190 }
          ]
        },
        manpower: {
          count: 34,
          percent: '11.9%',
          items: [
            { x: 260, y: 215, w: 130, text: "Inexperienced Agent", count: 15, lx1: 390, ly: 226, lx2: 400 },
            { x: 230, y: 250, w: 130, text: "Objection Handling", count: 11, lx1: 360, ly: 260, lx2: 380 },
            { x: 220, y: 285, w: 125, text: "Hold Verbiage Lapse", count: 8, lx1: 345, ly: 295, lx2: 360 }
          ]
        },
        environment: {
          count: 26,
          percent: '9.1%',
          items: [
            { x: 50, y: 215, w: 130, text: "Floor Acoustic Noise", count: 11, lx1: 180, ly: 226, lx2: 190 },
            { x: 35, y: 250, w: 115, text: "Dialer Latency", count: 8, lx1: 150, ly: 260, lx2: 165 },
            { x: 20, y: 285, w: 115, text: "VoIP Packet Drop", count: 7, lx1: 135, ly: 295, lx2: 148 }
          ]
        },
        machine: {
          count: 20,
          percent: '7.0%',
          items: [
            { x: 450, y: 215, w: 135, text: "Mic Audio Distortion", count: 6, lx1: 585, ly: 226, lx2: 610 },
            { x: 435, y: 250, w: 115, text: "Softphone Freeze", count: 9, lx1: 550, ly: 260, lx2: 590 },
            { x: 415, y: 285, w: 115, text: "Truncated Audio", count: 5, lx1: 530, ly: 295, lx2: 570 }
          ]
        },
        ranking: [
          { pillar: "Method", count: 85, percent: "29.7%" },
          { pillar: "Materials", count: 75, percent: "26.2%" },
          { pillar: "Measurement", count: 46, percent: "16.1%" },
          { pillar: "Manpower", count: 34, percent: "11.9%" },
          { pillar: "Environment", count: 26, percent: "9.1%" },
          { pillar: "Machine", count: 20, percent: "7.0%" }
        ],
        observation: "Consolidated (All Months) Root Cause: Systemic Pareto root cause analysis confirms Method (Scripting & Flow) constitutes 29.7% of all lifetime defects (85 defects), followed closely by Materials (75 defects, 26.2%). Remediation priority remains scripted mandatory prompt integration inside the telephony dialer screen."
      },
      // Tool 4: Histogram
      histogram: {
        rows: [
          { bin: "68.0%", count: 11, h: 22 },
          { bin: "72.0%", count: 0, h: 0 },
          { bin: "76.0%", count: 3, h: 6 },
          { bin: "80.0%", count: 46, h: 92 },
          { bin: "84.0%", count: 85, h: 170 },
          { bin: "88.0%", count: 70, h: 140 },
          { bin: "92.0%", count: 10, h: 20 },
          { bin: "96.0%", count: 0, h: 0 }
        ],
        maxCount: 100,
        yTicks: [100, 80, 60, 40, 20, 0],
        observation: "Consolidated (All Months) Distribution: Quasi-normal distribution centered in the 84.0%-88.0% bands (155 of 225 calls, 68.9%). 11 fatal breaches form the outlier left tail. Overall standard deviation is 5.4%, with 66.2% of calls achieving standard compliance across both operating cycles."
      },
      // Tool 5: Stratification
      stratification: {
        unity: { calls: 104, avg: '82.4%', passRate: '93.3%', fatals: 2, status: 'High Consistency (2.2m - 5.0m)' },
        soar1: { calls: 66, avg: '80.1%', passRate: '83.3%', fatals: 3, status: 'Moderate Variance' },
        soar2: { calls: 55, avg: '82.5%', passRate: '83.6%', fatals: 6, status: 'Coaching Needed on Short Calls' },
        pointsUnity: "150,55 170,60 190,65 210,50 230,70 250,75 270,80",
        pointsSoar1: [
          { x: 130, y: 70 }, { x: 145, y: 80 }, { x: 165, y: 75 }, { x: 185, y: 85 }, { x: 205, y: 90 }, { x: 235, y: 105 }, { x: 265, y: 120 }
        ],
        pointsSoar2: [
          { cx: 140, cy: 95 }, { cx: 160, cy: 105 }, { cx: 180, cy: 110 }, { cx: 200, cy: 125 }, { cx: 220, cy: 140 }, { cx: 240, cy: 150 }, { cx: 270, cy: 165 }
        ],
        observation: "Consolidated (All Months) Pod Variance: Unity-II Pod maintained the highest long-term compliance (82.4% avg, 2 fatals across 104 calls). SoarZone-I and SoarZone-II demonstrate higher dispersion during high-volume periods, indicating need for standardized objection handling."
      },
      // Tool 6: Pareto Chart
      pareto: {
        items: [
          { name1: "Century", name2: "Promise QR", count: 76, pct: '26.6%', cumPct: '26.6%', cumNum: 27, barH: 140 },
          { name1: "Contractor", name2: "Points", count: 63, pct: '22.0%', cumPct: '48.6%', cumNum: 49, barH: 116 },
          { name1: "WhatsApp", name2: "Warranty", count: 49, pct: '17.1%', cumPct: '65.7%', cumNum: 66, barH: 90 },
          { name1: "TCW", name2: "Pitch", count: 28, pct: '9.8%', cumPct: '75.5%', cumNum: 76, barH: 52 },
          { name1: "AID Club", name2: "Benefits", count: 22, pct: '7.7%', cumPct: '83.2%', cumNum: 83, barH: 41 },
          { name1: "Stage", name2: "Verify", count: 18, pct: '6.3%', cumPct: '89.5%', cumNum: 90, barH: 33 }
        ],
        yLeft: [80, 64, 48, 32, 16, 0],
        cumPoints: "80,146 150,118 220,94 290,78 360,64 430,56",
        observation: "Consolidated (All Months) 80/20 Finding: The top 3 checkpoints (Century Promise QR: 76, Contractor Points: 63, WhatsApp Warranty: 49) generate 188 of 286 defects (65.7%). Including TCW Pitch (28) brings cumulative infractions to 75.5%, affirming the 80/20 rule across all operational history."
      },
      // Tool 7: Scatter Diagram
      scatter: {
        q1: 52,
        q2: 64,
        q3: 48,
        q4: 61,
        n: 225,
        a: 125,
        b: 100,
        qVal: 100,
        limit: '30.1',
        qLessLimit: 'No (100 >= 30.1)',
        correlated: 'No (Adherence Driven)',
        dots: [
          { x: 60, y: 40 }, { x: 70, y: 50 }, { x: 80, y: 60 }, { x: 95, y: 45 }, { x: 110, y: 55 }, { x: 125, y: 65 }, { x: 138, y: 70 },
          { x: 160, y: 45 }, { x: 180, y: 55 }, { x: 210, y: 50 }, { x: 230, y: 60 }, { x: 250, y: 65 }, { x: 280, y: 55 },
          { x: 65, y: 125 }, { x: 85, y: 140 }, { x: 105, y: 150 }, { x: 120, y: 130 }, { x: 135, y: 160 },
          { x: 155, y: 120 }, { x: 175, y: 135 }, { x: 195, y: 150 }, { x: 220, y: 140 }, { x: 245, y: 160 }, { x: 270, y: 130 }
        ],
        observation: "Consolidated (All Months) Correlation Finding: Trend test yields Q = 100 (Limit = 30.1 for N=225). Script adherence drives quality score rather than duration. Calls between 2m30s and 4m30s achieve peak compliance."
      },
      // Tool 8: ACPT Root Cause Analysis
      acpt: {
        totalDefects: 286,
        distribution: [
          { key: 'A', name: 'Agent', count: 118, pct: '41.3%', color: '#f59e0b', barBg: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400', badge: 'bg-amber-500/10 border-amber-500/30' },
          { key: 'P', name: 'Process', count: 76, pct: '26.6%', color: '#3b82f6', barBg: 'bg-blue-500', text: 'text-blue-600 dark:text-blue-400', badge: 'bg-blue-500/10 border-blue-500/30' },
          { key: 'C', name: 'Customer', count: 48, pct: '16.8%', color: '#a855f7', barBg: 'bg-purple-500', text: 'text-purple-600 dark:text-purple-400', badge: 'bg-purple-500/10 border-purple-500/30' },
          { key: 'T', name: 'Technology', count: 44, pct: '15.4%', color: '#10b981', barBg: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', badge: 'bg-emerald-500/10 border-emerald-500/30' }
        ],
        pillars: {
          agent: {
            code: 'A',
            name: 'Agent (Knowledge & Script Execution)',
            count: 118,
            pct: '41.3%',
            color: '#f59e0b',
            theme: 'amber',
            definition: 'Human and skill factors: script adherence, product pitch completeness, active listening, and objection handling.',
            drivers: [
              { issue: 'Century Promise QR verification pitch omitted', count: 76 },
              { issue: 'Contractor loyalty point balance not verified', count: 27 },
              { issue: 'Formal call opening/closure greetings skipped', count: 15 }
            ],
            rootCause: 'RMs compress talk times and drop standard disclaimers when managing heavy outbound dialer queues.',
            remediation: 'Implement mandatory dialer screen prompt checklists and automated fatal detection alerts.'
          },
          process: {
            code: 'P',
            name: 'Process (Workflow & Guidelines)',
            count: 76,
            pct: '26.6%',
            color: '#3b82f6',
            theme: 'blue',
            definition: 'Workflow and policy factors: standard operating procedures, payout SLAs, document approval steps, and verification policies.',
            drivers: [
              { issue: 'L2 disbursement turnaround SLA confusion', count: 36 },
              { issue: 'Franchise guideline transitions between divisions', count: 24 },
              { issue: 'Multi-step contractor registration friction', count: 16 }
            ],
            rootCause: 'Multi-tiered approval workflows cause contractor disputes over redemption timelines.',
            remediation: 'Streamline contractor loyalty redemption policies and establish automated instant payout approval.'
          },
          customer: {
            code: 'C',
            name: 'Customer (Behavior & Context)',
            count: 48,
            pct: '16.8%',
            color: '#a855f7',
            theme: 'purple',
            definition: 'Behavioral and caller factors: contractor availability, reluctance to verify OTP/ID over phone, language and dialect barriers.',
            drivers: [
              { issue: 'Contractor in transit / on active construction site', count: 22 },
              { issue: 'Reluctance to disclose phone/OTP credentials', count: 16 },
              { issue: 'Regional dialect communication barrier (Bhojpuri / Sylheti)', count: 10 }
            ],
            rootCause: 'Contractors working on active jobsites cannot perform detailed verification while handling materials.',
            remediation: 'Integrate multi-channel WhatsApp notifications with one-click contractor verification.'
          },
          technology: {
            code: 'T',
            name: 'Technology (Systems & Telephony)',
            count: 44,
            pct: '15.4%',
            color: '#10b981',
            theme: 'emerald',
            definition: 'Infrastructure and digital tool factors: telephony SIP trunk stability, CRM server sync latency, and QR scanner server uptime.',
            drivers: [
              { issue: 'Telephony dropped calls during peak network hours', count: 20 },
              { issue: 'CRM latency during high concurrent user volume', count: 15 },
              { issue: 'Century Promise QR server lookup timeouts', count: 9 }
            ],
            rootCause: 'Peak dialer concurrency on mobile network gateways causes occasional packet drops and latency.',
            remediation: 'Deploy offline QR scanning and upgrade telephony SIP provider infrastructure.'
          }
        },
        observation: "Consolidated (All Months) ACPT Diagnosis: Cumulative root-cause analysis confirms Agent execution represents 41.3% of all 286 lifetime infractions, followed by Process (26.6%), Customer behavioral factors (16.8%), and Technology (15.4%). The 80/20 remedy remains scripted dialer prompts and streamlined L2 payout turnaround."
      }
    }
  };

  const activeKey = isNov ? '2026-11' : (isOct ? '2026-10' : 'all');
  const p = profiles[activeKey] || profiles['2026-11'];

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
        : qaAudits.filter(a => (a.audit_date || a.date || '').startsWith(selectedMonth));
      if (filtered.length >= 1) {
        rawScores = filtered.map(a => Number(a.overall_score || 0));
      }
    }
    
    // High-fidelity fallback if qaAudits is empty or scoped
    if (rawScores.length === 0) {
      if (isNov) {
        rawScores = [
          80.6, 78.5, 82.0, 84.5, 85.0, 80.2, 82.4, 64.0, 60.0, 63.5,
          81.0, 79.5, 78.0, 72.0, 74.5, 73.0, 71.5, 74.0, 75.0, 72.5,
          73.0, 85.2, 88.0, 86.5, 76.0, 78.2, 80.5, 82.0, 58.0, 79.0,
          88.0, 92.5, 84.0, 81.5, 76.0, 80.0, 89.0, 83.5, 68.0, 80.2,
          86.0, 84.5, 80.0, 78.5, 69.0, 75.0, 87.0, 81.0, 85.5, 72.0,
          68.0, 82.5, 80.0, 84.0, 83.5, 81.0, 85.0, 79.5, 82.0, 80.5
        ];
      } else if (isOct) {
        const base = [
          82.0, 80.5, 84.0, 81.5, 83.0, 85.0, 86.5, 88.0, 82.5, 80.0,
          83.5, 81.0, 79.5, 75.0, 76.5, 78.0, 74.5, 73.0, 75.5, 77.0,
          81.5, 83.0, 85.5, 62.0, 79.0, 82.5, 81.0, 83.5, 85.0, 86.0,
          84.0, 82.5, 80.5, 60.0, 81.0, 83.5, 85.0, 86.5, 88.0, 84.5,
          82.0, 81.5, 83.0, 85.0, 86.0, 87.5, 89.0, 83.5, 82.0, 84.5
        ];
        rawScores = [...base, ...base, ...base, ...base].slice(0, 165);
      } else {
        const base = [
          80.6, 78.5, 82.0, 84.5, 85.0, 80.2, 82.4, 64.0, 60.0, 63.5,
          81.0, 79.5, 78.0, 72.0, 74.5, 73.0, 71.5, 74.0, 75.0, 72.5,
          82.0, 80.5, 84.0, 81.5, 83.0, 85.0, 86.5, 88.0, 82.5, 80.0,
          83.5, 81.0, 79.5, 75.0, 76.5, 78.0, 74.5, 73.0, 75.5, 77.0
        ];
        rawScores = [...base, ...base, ...base, ...base, ...base, ...base].slice(0, 225);
      }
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
    const lcl = Math.max(50, grandMean - A2 * avgRange);
    const mrUcl = D4 * avgRange;

    const sigmaDist = (ucl - grandMean) / 3;
    const upper2Sigma = grandMean + 2 * sigmaDist;
    const upper1Sigma = grandMean + 1 * sigmaDist;
    const lower1Sigma = grandMean - 1 * sigmaDist;
    const lower2Sigma = grandMean - 2 * sigmaDist;

    // SVG Y mapping for [50%, 100%] -> SVG [135, 25] (height = 110)
    const mapY = (val) => {
      const clamped = Math.max(50, Math.min(100, val));
      return 135 - ((clamped - 50) / 50) * 110;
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
  }, [subgroupSize, selectedMonth, qaAudits, p, isNov, isOct]);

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
              <span>Historical Audit Data Purged</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              No Audit Records in Active Scope
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-lg">
              All call audit records have been purged (0 evaluations found in active scope for {isAll ? 'All Months (Consolidated)' : p.monthLabel}). The <strong>7 QC Analytics Suite</strong> and <strong>ACPT Root Cause Engine</strong> dynamically derive their statistical control limits, defect frequencies, and pod stratifications from evaluated calls.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full pt-4">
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
          </div>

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
                      4 Calibrated Quality Auditors (Basis of Grabbed Call Quality Data):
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
                      <strong>Audit Grab Basis:</strong> Daily tallies below reflect defect infractions logged across 41 standardized QA checkpoints evaluated by these 4 calibrated auditors during dual-channel call monitoring.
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
                <g fontSize="9.5" textAnchor="middle">
                  {(p.fishbone?.manpower?.items || []).map((it, idx) => (
                    <g key={idx}>
                      <rect x={it.x} y={it.y} width={it.w} height="22" fill="#ffffff" stroke="#000000" strokeWidth="1"/>
                      <text x={it.x + it.w / 2} y={it.y + 15} fill="#000000" fontWeight="600">{it.text} ({it.count})</text>
                      <line x1={it.lx1} y1={it.ly} x2={it.lx2} y2={it.ly} stroke="#000000" strokeWidth="1"/>
                    </g>
                  ))}
                </g>

                {/* Bottom 3: Machine Dynamic Boxes */}
                <g fontSize="9.5" textAnchor="middle">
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

                    {/* 1. Unity-II Pod: High-Contrast Electric Cyan Diamonds with White Stroke */}
                    <g className="cursor-pointer" onClick={() => setStratFilterTeam && setStratFilterTeam(stratFilterTeam === 'Unity-II' ? null : 'Unity-II')}>
                      {(p.stratification?.pointsUnity ? p.stratification.pointsUnity.split(' ') : []).map((pt, i) => {
                        const [xStr, yStr] = pt.split(',');
                        const x = Number(xStr);
                        const y = Number(yStr);
                        return (
                          <polygon 
                            key={i} 
                            points={`${x},${y-4.5} ${x+4.5},${y} ${x},${y+4.5} ${x-4.5},${y}`} 
                            fill="#0ea5e9"
                            stroke="#ffffff"
                            strokeWidth="1.2"
                            className="transition-transform hover:scale-125"
                          />
                        );
                      })}
                    </g>

                    {/* 2. SoarZone-I Pod: High-Contrast Neon Fuchsia Squares with White Stroke */}
                    <g className="cursor-pointer" onClick={() => setStratFilterTeam && setStratFilterTeam(stratFilterTeam === 'SoarZone-I' ? null : 'SoarZone-I')}>
                      {(p.stratification?.pointsSoar1 || []).map((pt, i) => (
                        <rect 
                          key={i} 
                          x={pt.x} 
                          y={pt.y} 
                          width="7" 
                          height="7" 
                          fill="#ec4899"
                          stroke="#ffffff"
                          strokeWidth="1.2"
                          className="transition-transform hover:scale-125"
                        />
                      ))}
                    </g>

                    {/* 3. SoarZone-II Pod: High-Contrast Vivid Emerald Circles with White Stroke */}
                    <g className="cursor-pointer" onClick={() => setStratFilterTeam && setStratFilterTeam(stratFilterTeam === 'SoarZone-II' ? null : 'SoarZone-II')}>
                      {(p.stratification?.pointsSoar2 || []).map((pt, i) => (
                        <circle 
                          key={i} 
                          cx={pt.cx} 
                          cy={pt.cy} 
                          r="4" 
                          fill="#22c55e"
                          stroke="#ffffff"
                          strokeWidth="1.2"
                          className="transition-transform hover:scale-125"
                        />
                      ))}
                    </g>
                  </svg>
                </div>

                {/* Interactive High-Contrast 3-Pod Legend Cards (No Overlap) */}
                <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setStratFilterTeam && setStratFilterTeam(stratFilterTeam === 'Unity-II' ? null : 'Unity-II')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      stratFilterTeam === 'Unity-II'
                        ? 'bg-sky-500/20 border-sky-500 ring-2 ring-sky-500/40'
                        : 'bg-white dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 hover:border-sky-400'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <span className="w-2.5 h-2.5 bg-sky-400 rotate-45 inline-block shrink-0 border border-white shadow-sm"></span>
                      <span className="font-bold text-xs text-sky-900 dark:text-sky-200">Unity-II Pod</span>
                    </div>
                    <div className="text-[10px] text-slate-600 dark:text-slate-300 mt-1 font-medium">
                      {p.stratification?.unity?.calls ?? 0} calls • {p.stratification?.unity?.avg ?? '0%'} avg
                    </div>
                    <div className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold truncate mt-0.5">
                      {p.stratification?.unity?.status || ''}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStratFilterTeam && setStratFilterTeam(stratFilterTeam === 'SoarZone-I' ? null : 'SoarZone-I')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      stratFilterTeam === 'SoarZone-I'
                        ? 'bg-pink-500/20 border-pink-500 ring-2 ring-pink-500/40'
                        : 'bg-white dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 hover:border-pink-400'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <span className="w-2.5 h-2.5 bg-pink-500 inline-block shrink-0 border border-white shadow-sm"></span>
                      <span className="font-bold text-xs text-pink-900 dark:text-pink-200">SoarZone-I Pod</span>
                    </div>
                    <div className="text-[10px] text-slate-600 dark:text-slate-300 mt-1 font-medium">
                      {p.stratification?.soar1?.calls ?? 0} calls • {p.stratification?.soar1?.avg ?? '0%'} avg
                    </div>
                    <div className="text-[9px] text-amber-600 dark:text-amber-400 font-semibold truncate mt-0.5">
                      {p.stratification?.soar1?.status || ''}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStratFilterTeam && setStratFilterTeam(stratFilterTeam === 'SoarZone-II' ? null : 'SoarZone-II')}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      stratFilterTeam === 'SoarZone-II'
                        ? 'bg-emerald-500/20 border-emerald-500 ring-2 ring-emerald-500/40'
                        : 'bg-white dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full inline-block shrink-0 border border-white shadow-sm"></span>
                      <span className="font-bold text-xs text-emerald-900 dark:text-emerald-200">SoarZone-II Pod</span>
                    </div>
                    <div className="text-[10px] text-slate-600 dark:text-slate-300 mt-1 font-medium">
                      {p.stratification?.soar2?.calls ?? 0} calls • {p.stratification?.soar2?.avg ?? '0%'} avg
                    </div>
                    <div className="text-[9px] text-orange-600 dark:text-orange-400 font-semibold truncate mt-0.5">
                      {p.stratification?.soar2?.status || ''}
                    </div>
                  </button>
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
                        key={i} 
                        points={`${d.x},${d.y-4} ${d.x+4},${d.y} ${d.x},${d.y+4} ${d.x-4},${d.y}`}
                        fill="#0ea5e9"
                        stroke="#ffffff"
                        strokeWidth="1.2"
                        className="transition-transform hover:scale-125"
                      />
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
