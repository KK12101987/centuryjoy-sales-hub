import React, { useState, useEffect, useMemo } from 'react';
import { useData } from '../../context/DataContext';
import { isAuthorizedAuditor } from '../../utils/auth';
import { secureFetch } from '../../utils/integrity';
import { resolveAudioPlaybackUrl } from '../../utils/formatters';
import { sanitizeCustomerMobile } from '../../utils/qaHelpers';
import { 
  Award, 
  CheckSquare, 
  Save, 
  ShieldAlert, 
  Lock,
  Printer,
  Mail,
  Send,
  X,
  Plus,
  AlertTriangle,
  Loader2
} from 'lucide-react';

export const PARAMETERS = [
  {
    id: "introduction",
    label: "Introduction",
    max: 4,
    medium: 2,
    subWeights: [1, 1, 1, 1],
    subParameters: [
      "Proper opening of the call with a professional greeting.",
      "Self-introduction and introduction of the company, wherever relevant.",
      "Refer to personal notes and previous interaction/meeting history before starting the conversation.",
      "Adapt the introduction for participating AIDs, where a detailed introduction may not be required."
    ]
  },
  {
    id: "project_registration",
    label: "Project Registration",
    max: 7,
    medium: 3.5,
    subWeights: [2, 5],
    subParameters: [
      "Probe for ongoing and upcoming project-If Yes",
      "Mandate - Project Name, Owner name, address of the project with area and pincode, estimated project size"
    ]
  },
  {
    id: "requirement_understanding",
    label: "Product Pitching-AID Requirement Understanding",
    max: 5,
    medium: 2.5,
    subWeights: [5],
    subParameters: [
      "Identifying project requirements, assessing application areas, understanding project stage and timelines."
    ]
  },
  {
    id: "product_knowledge",
    label: "Product Knowledge & Expertise",
    max: 10,
    medium: 5,
    subWeights: [10],
    subParameters: [
      "Knowledge of product specifications, product features and benefits and technical understanding, knowledge of product applications."
    ]
  },
  {
    id: "product_fitment",
    label: "Product Fitment & Recommendation",
    max: 10,
    medium: 5,
    subWeights: [10],
    subParameters: [
      "Suggesting premium product ranges and identifying opportunities for incremental business"
    ]
  },
  {
    id: "manufacturing_excellence",
    label: "Manufacturing Excellence",
    max: 10,
    medium: 5,
    subWeights: [10],
    subParameters: [
      "Communicating manufacturing processes, highlighting quality control measures, explaining technology and innovation and showcasing manufacturing standards and capabilities."
    ]
  },
  {
    id: "value_based_selling",
    label: "Value-Based Selling",
    max: 5,
    medium: 2.5,
    subWeights: [5],
    subParameters: [
      "Communicating long-term benefits, selling on quality rather than price alone"
    ]
  },
  {
    id: "marketing_benefit",
    label: "Marketing Benefit",
    max: 15,
    medium: 7.5,
    subWeights: [5, 5, 5],
    subParameters: [
      "TCW (Total Cover Warranty) Scheme Pitch",
      "Upgrading the AID Club Membership and informing about the key benefits.",
      "Inform updated benefits Century Providing for Laminates (If eligible) and NV (Natural Veneer)."
    ]
  },
  {
    id: "softskill",
    label: "Soft Skill",
    max: 2,
    medium: 1,
    subWeights: [2],
    subParameters: [
      "Professionalism - Any unprofessionalism behaviour found on call."
    ]
  },
  {
    id: "call_closure",
    label: "Call Closure",
    max: 2,
    medium: 1,
    subWeights: [2],
    subParameters: [
      "Proper closing of the call found"
    ]
  },
  {
    id: "redemption",
    label: "Redemption",
    max: 10,
    medium: 5,
    fatal: true,
    subWeights: [2, 2, 2, 2, 2],
    subParameters: [
      "Informed about Joy Gratitude points.",
      "Joy Gratitude points redemption process if eligible",
      "WhatsApp Bot interaction",
      "If the scheme - Kind - New Acquisition - Convince the AID to use Century Product.",
      "If he is in FTS scheme - RM needs to take a call back"
    ]
  },
  {
    id: "gtm_adherence",
    label: "GTM Adherence",
    max: 10,
    medium: 5,
    fatal: true,
    subWeights: [5, 5],
    subParameters: [
      "Any incorrect information, wrong commitment, Rude/Unprofessional behaviour will lead to Fatal",
      "Incomplete information."
    ]
  },
  {
    id: "crm_update",
    label: "CRM Update",
    max: 10,
    medium: 5,
    fatal: true,
    subWeights: [5, 5],
    subParameters: [
      "Proper meeting info update",
      "Incorrect / no meeting info update will be marked as fatal"
    ]
  },
];

export default function QaScorecard({ auditTarget = null, onClearTarget = null, onBackToHistory = null, canAudit: propCanAudit, currentUser: propCurrentUser }) {
  const { 
    rmDirectory, 
    qaAudits,
    dialerCalls,
    addQaAudit, 
    currentUser: contextUser, 
    customTeams, 
    removedTeams,
    updateDialerCall,
    teamEmailChains,
    updateTeamEmailChain,
    logFatalEmail
  } = useData();
  const currentUser = propCurrentUser || contextUser;
  const canAudit = propCanAudit !== undefined ? propCanAudit : isAuthorizedAuditor(currentUser);

  // Fatal Parameter Alert Modal States
  const [isFatalModalOpen, setIsFatalModalOpen] = useState(false);
  const [isDispatching, setIsDispatching] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingPayload, setPendingPayload] = useState(null);
  const [modalTo, setModalTo] = useState([]);
  const [modalCc, setModalCc] = useState([]);
  const [autoAttachedRmEmail, setAutoAttachedRmEmail] = useState("");
  const [newToInput, setNewToInput] = useState("");
  const [newCcInput, setNewCcInput] = useState("");
  const [fatalModalError, setFatalModalError] = useState("");
  const [smtpConfigured, setSmtpConfigured] = useState(null);

  useEffect(() => {
    if (!isFatalModalOpen) return;
    let cancelled = false;
    secureFetch('/api/send-fatal-alert')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data.smtpConfigured === 'boolean') {
          setSmtpConfigured(data.smtpConfigured);
        }
      })
      .catch(() => {
        if (!cancelled) setSmtpConfigured(false);
      });
    return () => { cancelled = true; };
  }, [isFatalModalOpen]);

  // Audit Form Header
  const [mobileNumber, setMobileNumber] = useState("");
  const [isPrimaryNumber, setIsPrimaryNumber] = useState(true);
  const [secondaryNumber, setSecondaryNumber] = useState("");
  const [numberConfirmModal, setNumberConfirmModal] = useState({
    open: false,
    dialedPhone: "",
    choice: null,
    primaryInput: "",
    error: ""
  });
  const [callDuration, setCallDuration] = useState("");
  const [callDate, setCallDate] = useState(new Date().toISOString().split("T")[0]);
  const [auditDate, setAuditDate] = useState(new Date().toISOString().split("T")[0]);
  const [franchise, setFranchise] = useState("");
  const [rmName, setRmName] = useState("");
  const [callPresent, setCallPresent] = useState("Yes");
  const [auditorName, setAuditorName] = useState(currentUser?.name || "Nabonita Roy");

  // Keep auditor name in sync with logged-in user
  useEffect(() => {
    if (currentUser?.name && !auditTarget?.isHistorical) {
      setAuditorName(currentUser.name);
    }
  }, [currentUser, auditTarget]);

  // Prepopulate if incoming auditTarget provided (Dialer call OR Historical Audit)
  useEffect(() => {
    if (!auditTarget) {
      setScores({});
      setParamFeedback({});
      setPointerStates({});
      setExpandedCards({});
      setIsPrimaryNumber(true);
      setSecondaryNumber("");
      setNumberConfirmModal({ open: false, dialedPhone: "", choice: null, primaryInput: "", error: "" });
      return;
    }

    const incomingPhone = sanitizeCustomerMobile(auditTarget.phone_no || auditTarget.mobile_number || "");
    setMobileNumber(incomingPhone);
    if (auditTarget.isHistorical) {
      const histSec = sanitizeCustomerMobile(auditTarget.secondary_number || auditTarget.dialed_number || "");
      setSecondaryNumber(histSec);
      setIsPrimaryNumber(!histSec);
      setNumberConfirmModal({ open: false, dialedPhone: "", choice: null, primaryInput: "", error: "" });
    } else if (auditTarget.phone_no) {
      setSecondaryNumber("");
      setIsPrimaryNumber(true);
      setNumberConfirmModal({
        open: true,
        dialedPhone: String(auditTarget.phone_no).trim(),
        choice: null,
        primaryInput: "",
        error: ""
      });
    }
    setCallDuration(auditTarget.duration || auditTarget.call_duration || "");

    const resolvedRmName = auditTarget.rm_name || auditTarget.agent_id || "";
    setRmName(resolvedRmName);

    const matchedRm = (rmDirectory || []).find(
      (r) => (r.rm_name || "").toLowerCase() === resolvedRmName.toLowerCase() ||
             (r.dialer_id && (r.dialer_id || "").toLowerCase() === (auditTarget.agent_id || "").toLowerCase())
    );
    const resolvedTeam = auditTarget.team_name || auditTarget.franchise || matchedRm?.team_name || "";
    setFranchise(resolvedTeam);

    if (auditTarget.call_date) {
      setCallDate(String(auditTarget.call_date).slice(0, 10));
    } else if (!auditTarget.isHistorical && auditTarget.upload_time) {
      setCallDate(String(auditTarget.upload_time).slice(0, 10));
    } else {
      setCallDate("");
    }

    if (auditTarget.isHistorical && auditTarget.audit_date) {
      setAuditDate(String(auditTarget.audit_date).slice(0, 10));
    } else {
      setAuditDate(new Date().toISOString().split("T")[0]);
    }

    if (auditTarget.auditor_name) {
      setAuditorName(auditTarget.auditor_name);
    }

    setObservation(auditTarget.observation || auditTarget.feedback || "");
    setPointerMissed(auditTarget.pointer_missed || "");

    // Populate scorecard parameters if historical audit
    if (auditTarget.isHistorical || auditTarget.overall_score !== undefined) {
      const pMap = auditTarget.parameters || {};
      const cap = (v, max) => (v === "NA" ? "NA" : Math.min(max, Math.max(0, Number(v) || 0)));
      const ratio = (auditTarget.is_fatal ? 0 : (Number(auditTarget.overall_score) || 80)) / 100;
      const initialScores = {
        introduction: cap(auditTarget.introduction ?? pMap.greeting ?? Math.round(4 * ratio * 10) / 10, 4),
        project_registration: cap(auditTarget.project_registration ?? pMap.project_reg ?? Math.round(7 * ratio * 10) / 10, 7),
        requirement_understanding: cap(auditTarget.requirement_understanding ?? auditTarget.pricing_requirement ?? pMap.need_discovery ?? Math.round(5 * ratio * 10) / 10, 5),
        product_knowledge: cap(auditTarget.product_knowledge ?? Math.round(10 * ratio * 10) / 10, 10),
        product_fitment: cap(auditTarget.product_fitment ?? auditTarget.upsell ?? pMap.upsell ?? Math.round(10 * ratio * 10) / 10, 10),
        manufacturing_excellence: cap(auditTarget.manufacturing_excellence ?? Math.round(10 * ratio * 10) / 10, 10),
        value_based_selling: cap(auditTarget.value_based_selling ?? Math.round(5 * ratio * 10) / 10, 5),
        marketing_benefit: cap(auditTarget.marketing_benefit ?? pMap.marketing_benefit ?? Math.round(15 * ratio * 10) / 10, 15),
        softskill: cap(auditTarget.softskill ?? pMap.softskills ?? Math.round(2 * ratio * 10) / 10, 2),
        call_closure: cap(auditTarget.call_closure ?? pMap.call_closure ?? Math.round(2 * ratio * 10) / 10, 2),
        redemption: auditTarget.redemption ?? (auditTarget.is_fatal ? 0 : 10),
        gtm_adherence: auditTarget.gtm_adherence ?? (auditTarget.is_fatal ? 0 : 10),
        crm_update: auditTarget.crm_update ?? (auditTarget.is_fatal ? 0 : 10),
      };
      setScores(initialScores);
      setScoresDirty(false);
    } else {
      setScores({});
      setScoresDirty(false);
    }
    setParamFeedback(auditTarget.parameter_feedback || {});
    setPointerStates({});
    setExpandedCards({});
  }, [auditTarget, rmDirectory]);

  // Reset form to blank state
  const handleResetForm = () => {
    setMobileNumber("");
    setCallDuration("");
    setCallDate(new Date().toISOString().split("T")[0]);
    setAuditDate(new Date().toISOString().split("T")[0]);
    setFranchise("");
    setRmName("");
    setCallPresent("Yes");
    setAuditorName(currentUser?.name || "Nabonita Roy");
    setScores({});
    setScoresDirty(false);
    setParamFeedback({});
    setObservation("");
    setPointerMissed("");
    setExpandedCards({});
    setPointerStates({});
    setAuditType("standard");
    setLockMessage("");
    setMsg("");
    if (onClearTarget) onClearTarget();
  };

  // Scoring Fields
  const [scores, setScores] = useState({});
  const [scoresDirty, setScoresDirty] = useState(false);
  const [paramFeedback, setParamFeedback] = useState({});
  const [observation, setObservation] = useState("");
  const [pointerMissed, setPointerMissed] = useState("");

  // Checklist expansion & 3-way states (pass / missed / na)
  const [expandedCards, setExpandedCards] = useState({});
  const [pointerStates, setPointerStates] = useState({});

  // Short Call Detection (< 120s / 2 mins)
  const [auditType, setAuditType] = useState("standard");
  const [lockMessage, setLockMessage] = useState("");
  const [msg, setMsg] = useState("");

  // Unique Franchises / Teams from RM Directory + Custom Dynamic Teams (excluding dissolved pods)
  const franchises = useMemo(() => {
    const removedList = Array.isArray(removedTeams) ? removedTeams : [];
    const fromRms = rmDirectory
      .filter((r) => r.status !== 'inactive')
      .map((r) => (r.team_name || "").trim())
      .filter(Boolean);
    const fromCustom = customTeams || [];
    return [...new Set([...fromCustom, ...fromRms])]
      .filter((t) => !removedList.some((rt) => rt.toLowerCase() === t.toLowerCase()))
      .sort();
  }, [rmDirectory, customTeams, removedTeams]);

  // Filtered RMs (robust against Unity-II vs Unity 2 variations, excludes soft-offboarded employees for new evaluations)
  const availableRms = useMemo(() => {
    const activeList = rmDirectory.filter((r) => r.status !== 'inactive');
    if (!franchise) return activeList;
    const norm = (s) => (s || '').toLowerCase().replace(/[-_\s]/g, '').replace(/ii$/, '2').replace(/i$/, '1');
    const target = norm(franchise);
    return activeList.filter((r) => norm(r.team_name) === target);
  }, [rmDirectory, franchise]);

  // Selected RM details
  const selectedRmObj = useMemo(() => {
    return rmDirectory.find((r) => r.rm_name === rmName);
  }, [rmDirectory, rmName]);

  // Active Assigned Team Captain (Guarantees resigned captains or failover managers never show as assigned captain)
  const activeCaptain = useMemo(() => {
    if (!selectedRmObj) return null;

    // Failover check
    if (selectedRmObj.tempSupervisedByManager) return null;

    const captName = (selectedRmObj.captain_name || "").trim();
    if (!captName) return null;

    // If captain matches senior manager, this pod is under interim manager failover
    if (
      selectedRmObj.manager_name &&
      captName.toLowerCase() === selectedRmObj.manager_name.toLowerCase()
    ) {
      return null;
    }

    // Lookup captain in rmDirectory: must exist and be ACTIVE
    const captObj = rmDirectory.find(
      (r) => r.rm_name.toLowerCase() === captName.toLowerCase()
    );
    if (!captObj || captObj.status === "inactive") {
      return null;
    }

    return captObj.rm_name;
  }, [rmDirectory, selectedRmObj]);

  const currentCaptain = activeCaptain || "";
  const currentManager = selectedRmObj ? selectedRmObj.manager_name || "" : "";
  const isCaptainResigned = selectedRmObj && !activeCaptain;
  const isTargetLocked = Boolean(auditTarget);

  // Short Call Check
  useEffect(() => {
    if (!callDuration) {
      setAuditType("standard");
      setLockMessage("");
      return;
    }
    const trimmedDur = callDuration.trim();
    const parts = trimmedDur.split(":");
    let totalSeconds = 0;
    if (parts.length === 2) {
      totalSeconds = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
    } else if (parts.length === 3) {
      totalSeconds = parseInt(parts[0], 10) * 3600 + parseInt(parts[1], 10) * 60 + parseInt(parts[2], 10);
    } else if (/^\d+$/.test(trimmedDur)) {
      totalSeconds = parseInt(trimmedDur, 10);
    }
    if (!isNaN(totalSeconds) && totalSeconds < 120) {
      setAuditType("short");
      setLockMessage("Short Call (< 2 mins / 120s) detected. Parameters may be marked N/A where applicable.");
    } else {
      setAuditType("standard");
      setLockMessage("");
    }
  }, [callDuration]);

  // Card Expand / Rollback toggle
  const toggleCardExpand = (paramId) => {
    const willExpand = !expandedCards[paramId];
    setExpandedCards((prev) => ({ ...prev, [paramId]: willExpand }));
    if (willExpand) {
      const param = PARAMETERS.find((p) => p.id === paramId);
      if (param) {
        const nextStates = { ...pointerStates };
        let modified = false;
        param.subParameters.forEach((_, idx) => {
          const key = `${paramId}_${idx}`;
          if (!nextStates[key]) {
            nextStates[key] = "pass";
            modified = true;
          }
        });
        if (modified) {
          setPointerStates(nextStates);
          calculateParamScore(paramId, nextStates);
        }
      }
    }
  };

  // 3-way Pointer State Change
  const handlePointerStateChange = (paramId, subIdx, newState) => {
    const key = `${paramId}_${subIdx}`;
    const nextStates = { ...pointerStates, [key]: newState };
    setPointerStates(nextStates);
    calculateParamScore(paramId, nextStates);

    // Sync missed pointers to pointerMissed textarea
    const missedList = [];
    PARAMETERS.forEach((p) => {
      p.subParameters.forEach((sub, idx) => {
        const s = nextStates[`${p.id}_${idx}`];
        if (s === "missed") {
          missedList.push(`${p.label}: ${sub}`);
        }
      });
    });
    setPointerMissed(missedList.join("; "));
  };

  // Calculate Proportional Score for a Parameter (supports explicit per-subParameter weights)
  const calculateParamScore = (paramId, states = pointerStates) => {
    const param = PARAMETERS.find((p) => p.id === paramId);
    if (!param) return;

    const subs = param.subParameters;
    const weights = Array.isArray(param.subWeights) && param.subWeights.length === subs.length
      ? param.subWeights
      : subs.map(() => param.max / Math.max(1, subs.length));

    let passWeight = 0;
    let applicableWeight = 0;
    let missedCount = 0;
    let applicableCount = 0;

    subs.forEach((_, idx) => {
      const s = states[`${paramId}_${idx}`] || "pass";
      const w = weights[idx] || 0;
      if (s === "na") return;
      applicableCount++;
      applicableWeight += w;
      if (s === "pass") passWeight += w;
      else if (s === "missed") missedCount++;
    });

    if (applicableCount === 0 || applicableWeight === 0) {
      handleScoreChange(paramId, "NA");
      return;
    }

    if (param.fatal) {
      if (missedCount > 0) {
        handleScoreChange(paramId, 0);
      } else {
        handleScoreChange(paramId, param.max);
      }
    } else {
      const propScore = Math.round((passWeight / applicableWeight) * param.max * 10) / 10;
      handleScoreChange(paramId, propScore);
    }
  };

  const handleScoreChange = (id, value) => {
    setScoresDirty(true);
    setScores((prev) => ({ ...prev, [id]: value }));
  };

  // Calculate Totals & Fatal Overrides
  const { totalScore, totalPossible, percentage, hasFatalError } = useMemo(() => {
    let totScore = 0;
    let totPoss = 0;
    let fatalTriggered = false;

    PARAMETERS.forEach((p) => {
      const val = scores[p.id];
      if (val !== undefined && val !== "" && val !== "NA") {
        totScore += Number(val);
        totPoss += p.max;

        if (p.fatal && Number(val) === 0) {
          fatalTriggered = true;
        }
      }
    });

    totScore = Math.round(totScore * 10) / 10;
    let pct = totPoss > 0 ? ((totScore / totPoss) * 100).toFixed(2) : "0.00";

    if (fatalTriggered) {
      pct = "0.00";
      totScore = 0;
    } else if (!scoresDirty && auditTarget?.isHistorical && auditTarget?.overall_score !== undefined) {
      const savedPct = auditTarget.is_fatal ? 0 : Number(auditTarget.overall_score);
      if (Number.isFinite(savedPct)) {
        pct = savedPct.toFixed(2);
        totScore = Math.round((savedPct / 100) * (totPoss || 100) * 10) / 10;
      }
    }

    return {
      totalScore: totScore,
      totalPossible: totPoss,
      percentage: pct,
      hasFatalError: fatalTriggered,
    };
  }, [scores, scoresDirty, auditTarget]);

  const naCount = useMemo(() => {
    return PARAMETERS.filter((p) => scores[p.id] === "NA").length;
  }, [scores]);

  const naPoints = useMemo(() => {
    return PARAMETERS.filter((p) => scores[p.id] === "NA").reduce((sum, p) => sum + (p.max || 0), 0);
  }, [scores]);

  // Scored Applicable Parameters Count (excluding NA)
  const scoredApplicableCount = useMemo(() => {
    return PARAMETERS.filter((p) => scores[p.id] !== undefined && scores[p.id] !== "" && scores[p.id] !== "NA").length;
  }, [scores]);

  // Total Applicable Parameters Count (11 minus any parameters deemed NA)
  const applicableParamsCount = PARAMETERS.length - naCount;

  const pctNum = parseFloat(percentage) || 0;

  // Print Scorecard Handler
  const handlePrintScorecard = () => {
    window.print();
  };

  // Pre-Dispatch Fatal Alert Handlers
  const handleAddToRecipient = () => {
    const val = newToInput.trim();
    if (val && !modalTo.includes(val)) {
      setModalTo([...modalTo, val]);
      setNewToInput("");
    }
  };

  const handleRemoveToRecipient = (email) => {
    setModalTo(modalTo.filter(e => e !== email));
  };

  const handleAddCcRecipient = () => {
    const val = newCcInput.trim();
    if (val && !modalCc.includes(val)) {
      setModalCc([...modalCc, val]);
      setNewCcInput("");
    }
  };

  const handleRemoveCcRecipient = (email) => {
    setModalCc(modalCc.filter(e => e !== email));
  };

  const buildFatalMailtoUrl = (payload, toList, ccList, violations) => {
    if (!payload) return "#";
    const subject = `🚨 CRITICAL QA FATAL BREACH ALERT: ${payload.rm_name || 'RM'} (Audit #${payload.id || 'N/A'})`;
    const body = `CENTURY PLYBOARDS (INDIA) LIMITED
CENTURY JOY EXECUTIVE OPERATIONS SUITE - OFFICIAL QA CALL EVALUATION SCORECARD

AUDIT #${payload.id || 'N/A'}
Audit Date: ${payload.audit_date || 'N/A'}
Call Date: ${payload.call_date || 'N/A'}
Call Duration: ${payload.call_duration || 'N/A'}

RELATIONSHIP MANAGER: ${payload.rm_name || 'N/A'}
CUSTOMER MOBILE (PRIMARY): ${payload.mobile_number || 'N/A'}${payload.secondary_number ? `\nDIALED NUMBER (SECONDARY): ${payload.secondary_number}` : ''}
TEAM: ${payload.team_name || 'N/A'}
TEAM CAPTAIN: ${payload.captain_name || 'N/A'}
SENIOR MANAGER: ${payload.manager_name || 'N/A'}
QUALITY AUDITOR: ${payload.auditor_name || 'N/A'}

OVERALL QUALITY SCORE: 0.00% (FATAL BREACH OVERRIDE)

BREACHED FATAL PARAMETER(S):
${violations.map(v => `- 🚨 ${v}`).join('\n')}

Auto-Populated Missed Pointers:
${payload.pointer_missed || 'None recorded'}

Overall Auditor Observation / Summary:
${payload.observation || 'Immediate structured coaching required within 24 hours.'}

[📎 Official QA Scorecard PDF (QA_Scorecard_Audit_${payload.id || 'N/A'}.pdf) downloaded — please attach it to this email before sending.]

--------------------------------------------------
Confidential • Century Joy Quality Assurance Division`;

    const toStr = (toList || []).join(',');
    const ccStr = (ccList || []).join(',');
    return `mailto:${encodeURIComponent(toStr)}?cc=${encodeURIComponent(ccStr)}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const buildGmailWebUrl = (payload, toList, ccList, violations) => {
    if (!payload) return "#";
    const subject = `🚨 CRITICAL QA FATAL BREACH ALERT: ${payload.rm_name || 'RM'} (Audit #${payload.id || 'N/A'})`;
    const body = `CENTURY PLYBOARDS (INDIA) LIMITED
CENTURY JOY EXECUTIVE OPERATIONS SUITE - OFFICIAL QA CALL EVALUATION SCORECARD

AUDIT #${payload.id || 'N/A'}
Audit Date: ${payload.audit_date || 'N/A'}
Call Date: ${payload.call_date || 'N/A'}
Call Duration: ${payload.call_duration || 'N/A'}

RELATIONSHIP MANAGER: ${payload.rm_name || 'N/A'}
CUSTOMER MOBILE (PRIMARY): ${payload.mobile_number || 'N/A'}${payload.secondary_number ? `\nDIALED NUMBER (SECONDARY): ${payload.secondary_number}` : ''}
TEAM: ${payload.team_name || 'N/A'}
TEAM CAPTAIN: ${payload.captain_name || 'N/A'}
SENIOR MANAGER: ${payload.manager_name || 'N/A'}
QUALITY AUDITOR: ${payload.auditor_name || 'N/A'}

OVERALL QUALITY SCORE: 0.00% (FATAL BREACH OVERRIDE)

BREACHED FATAL PARAMETER(S):
${violations.map(v => `- 🚨 ${v}`).join('\n')}

Auto-Populated Missed Pointers:
${payload.pointer_missed || 'None recorded'}

Overall Auditor Observation / Summary:
${payload.observation || 'Immediate structured coaching required within 24 hours.'}

[📎 Official QA Scorecard PDF (QA_Scorecard_Audit_${payload.id || 'N/A'}.pdf) downloaded — please attach it to this email before sending.]

--------------------------------------------------
Confidential • Century Joy Quality Assurance Division`;

    const toStr = (toList || []).join(',');
    const ccStr = (ccList || []).join(',');
    return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(toStr)}&cc=${encodeURIComponent(ccStr)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  // ── Trigger local PDF download for manual fallback attachment ──
  const triggerPdfDownload = (dataUri, auditId) => {
    if (!dataUri) return;
    try {
      const a = document.createElement('a');
      a.href = dataUri;
      a.download = `QA_Scorecard_Audit_${auditId || 'N_A'}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      // Ignore download errors if browser blocks automated download
    }
  };

  // ── PDF Generation via CDN jsPDF (avoids Vite/Rollup bundle conflicts) ──
  const generateScorecardPdfBase64 = async (payload, violations) => {
    try {
      // Load jsPDF 2.x from CDN if not already loaded
      if (!window.jspdf) {
        await new Promise((resolve, reject) => {
          const existing = document.getElementById('jspdf-cdn');
          if (existing) {
            if (window.jspdf) { resolve(); return; }
            existing.addEventListener('load', resolve, { once: true });
            existing.addEventListener('error', () => { existing.remove(); reject(new Error('jsPDF load failed')); }, { once: true });
            return;
          }
          const s = document.createElement('script');
          s.id = 'jspdf-cdn';
          s.src = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js';
          s.onload = resolve;
          s.onerror = () => { s.remove(); reject(new Error('jsPDF load failed')); };
          document.head.appendChild(s);
        });
      }
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 14;
      const contentW = pageW - margin * 2;
      let y = 18;

      const drawHeaderBar = () => {
        doc.setFillColor(224, 17, 72);
        doc.rect(0, 0, pageW, 10, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(6.5);
        doc.setFont('helvetica', 'bold');
        doc.text('CENTURY PLYBOARDS (INDIA) LIMITED  -  CENTURY JOY EXECUTIVE OPERATIONS SUITE  -  OFFICIAL QA CALL EVALUATION SCORECARD', margin, 6.5);
      };

      const ensureSpace = (needed) => {
        if (y + needed > pageH - 16) {
          doc.addPage();
          drawHeaderBar();
          y = 18;
        }
      };

      drawHeaderBar();

      // Title
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('CRITICAL QA FATAL BREACH ALERT & SCORECARD', margin, y + 4);
      y += 11;

      // Audit ID badge area
      doc.setFillColor(255, 225, 230);
      doc.roundedRect(margin, y, 95, 7, 2, 2, 'F');
      doc.setTextColor(159, 18, 57);
      doc.setFontSize(8);
      doc.text('AUDIT #' + (payload.id || 'N/A') + '   |   ' + (payload.audit_date || 'N/A'), margin + 3, y + 4.8);
      y += 11;

      // Details rows
      const rows = [
        ['Relationship Manager', payload.rm_name || 'N/A'],
        ['Team', payload.team_name || 'N/A'],
        ['Team Captain', payload.captain_name || 'N/A'],
        ['Senior Manager', payload.manager_name || 'N/A'],
        ['Quality Auditor', payload.auditor_name || 'N/A'],
        ['Customer Mobile (Primary)', `${payload.mobile_number || 'N/A'}${payload.secondary_number ? '  [PRIMARY - QA ADDED]' : '  [PRIMARY]'}`],
        ...(payload.secondary_number ? [['Dialed Number (Secondary)', `${payload.secondary_number}  [FROM CDR]`]] : []),
        ['Call Date & Duration', `${payload.call_date || 'N/A'}  |  ${payload.call_duration || 'N/A'}`],
        ['Overall Quality Score', '0.00% (FATAL BREACH OVERRIDE)'],
      ];
      doc.setFontSize(8.5);
      rows.forEach(([label, val], i) => {
        ensureSpace(8);
        doc.setFillColor(i % 2 === 0 ? 248 : 255, i % 2 === 0 ? 250 : 255, i % 2 === 0 ? 252 : 255);
        doc.rect(margin, y, contentW, 6.5, 'F');
        doc.setDrawColor(226, 232, 240);
        doc.rect(margin, y, contentW, 6.5, 'S');
        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'bold');
        doc.text(label, margin + 2, y + 4.5);
        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'normal');
        doc.text(String(val), margin + 62, y + 4.5);
        y += 6.5;
      });
      y += 5;

      // Breached Parameters
      ensureSpace(16 + violations.length * 5);
      doc.setFillColor(255, 241, 242);
      doc.rect(margin, y, contentW, 6.5, 'F');
      doc.setTextColor(159, 18, 57);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text('BREACHED FATAL PARAMETER(S):', margin + 2, y + 4.5);
      y += 8.5;
      violations.forEach(v => {
        ensureSpace(6);
        doc.setTextColor(185, 28, 28);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.text('  - ' + v, margin + 2, y);
        y += 5;
      });
      y += 4;

      // Full Parameter-by-Parameter Scorecard Breakdown
      ensureSpace(16);
      doc.setFillColor(15, 23, 42);
      doc.rect(margin, y, contentW, 7, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('QA PARAMETER', margin + 2, y + 4.8);
      doc.text('MAX', margin + 74, y + 4.8);
      doc.text('AWARDED', margin + 90, y + 4.8);
      doc.text('AUDITOR REMARKS', margin + 116, y + 4.8);
      y += 7;

      const feedbackMap = payload.parameter_feedback || {};
      PARAMETERS.forEach((p, idx) => {
        const rawVal = payload[p.id];
        const isNa = rawVal === 'NA' || rawVal === undefined || rawVal === '';
        const isFatalFail = Boolean(p.fatal && Number(rawVal) === 0 && !isNa);
        const awardedStr = isNa ? 'N/A' : isFatalFail ? '0 (FATAL)' : `${rawVal}`;
        const remarkText = String(feedbackMap[p.id] || '-');
        const remarkLines = doc.splitTextToSize(remarkText, contentW - 118);
        const paramLabel = p.fatal ? `${p.label} [FATAL]` : p.label;
        const labelLines = doc.splitTextToSize(paramLabel, 68);
        const rowLines = Math.max(labelLines.length, remarkLines.length, 1);
        const rowH = Math.max(6.5, rowLines * 4.2 + 2.5);

        ensureSpace(rowH);
        if (isFatalFail) {
          doc.setFillColor(255, 241, 242);
        } else {
          doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 250 : 255, idx % 2 === 0 ? 252 : 255);
        }
        doc.rect(margin, y, contentW, rowH, 'F');
        doc.setDrawColor(226, 232, 240);
        doc.rect(margin, y, contentW, rowH, 'S');

        doc.setFontSize(7.5);
        doc.setFont('helvetica', isFatalFail ? 'bold' : 'normal');
        doc.setTextColor(isFatalFail ? 185 : 15, isFatalFail ? 28 : 23, isFatalFail ? 28 : 42);
        doc.text(labelLines, margin + 2, y + 4.3);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        doc.text(String(p.max), margin + 74, y + 4.3);

        doc.setFont('helvetica', 'bold');
        doc.setTextColor(isFatalFail ? 185 : isNa ? 100 : 15, isFatalFail ? 28 : isNa ? 116 : 23, isFatalFail ? 28 : isNa ? 139 : 42);
        doc.text(awardedStr, margin + 90, y + 4.3);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(51, 65, 85);
        doc.text(remarkLines, margin + 116, y + 4.3);

        y += rowH;
      });
      y += 6;

      // Auto-Populated Missed Pointers
      const missedLines = doc.splitTextToSize(payload.pointer_missed || 'None recorded', contentW - 4);
      ensureSpace(12 + missedLines.length * 4.5);
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentW, 6, 'F');
      doc.setTextColor(71, 85, 105);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('AUTO-POPULATED MISSED POINTERS:', margin + 2, y + 4.3);
      y += 8;
      doc.setTextColor(51, 65, 85);
      doc.setFont('helvetica', 'normal');
      doc.text(missedLines, margin + 2, y);
      y += missedLines.length * 4.5 + 5;

      // Overall Auditor Observation / Summary
      const obsLines = doc.splitTextToSize(payload.observation || 'Immediate structured coaching required within 24 hours.', contentW - 4);
      ensureSpace(14 + obsLines.length * 4.5);
      doc.setFillColor(254, 252, 232);
      doc.rect(margin, y, contentW, 6, 'F');
      doc.setTextColor(146, 64, 14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text('OVERALL AUDITOR OBSERVATION / SUMMARY:', margin + 2, y + 4.3);
      y += 8;
      doc.setTextColor(120, 53, 15);
      doc.setFont('helvetica', 'normal');
      doc.text(obsLines, margin + 2, y);
      y += obsLines.length * 4.5 + 8;

      // Footer rule
      ensureSpace(10);
      doc.setDrawColor(226, 232, 240);
      doc.line(margin, y, pageW - margin, y);
      y += 5;
      doc.setTextColor(148, 163, 184);
      doc.setFontSize(7);
      doc.setFont('helvetica', 'normal');
      doc.text('Confidential  -  Century Joy Quality Assurance Division  -  All Rights Reserved', margin, y);

      return doc.output('datauristring');
    } catch {
      return null;
    }
  };
  const handleConfirmFatalDispatch = async () => {
    if (!pendingPayload || isDispatching) return;
    setFatalModalError("");

    // Auto-include any email typed into the TO/CC input boxes even if "+ Add" wasn't clicked
    const pendingTo = newToInput.trim();
    const effectiveTo = pendingTo && !modalTo.includes(pendingTo) ? [...modalTo, pendingTo] : modalTo;
    const pendingCc = newCcInput.trim();
    const effectiveCc = pendingCc && !modalCc.includes(pendingCc) ? [...modalCc, pendingCc] : modalCc;
    if (pendingTo) { setModalTo(effectiveTo); setNewToInput(""); }
    if (pendingCc) { setModalCc(effectiveCc); setNewCcInput(""); }

    if (!effectiveTo || effectiveTo.length === 0) {
      setFatalModalError('Please add at least one TO recipient before dispatching the Fatal Breach Alert.');
      return;
    }
    const teamKey = pendingPayload.team_name || "Unity-II";
    const fatalViolations = PARAMETERS.filter(p => p.fatal && pendingPayload[p.id] === 0).map(p => p.label);

    setIsDispatching(true);

    try {
      await addQaAudit(pendingPayload, {
        isUpdate: Boolean(auditTarget?.isHistorical),
        fatalEmailRecord: {
          auditId: pendingPayload.id,
          rmName: pendingPayload.rm_name,
          teamName: teamKey,
          captainName: pendingPayload.captain_name,
          managerName: pendingPayload.manager_name,
          auditorName: pendingPayload.auditor_name,
          breachedParams: fatalViolations,
          to: effectiveTo,
          cc: effectiveCc,
          auditDate: pendingPayload.audit_date,
          callDate: pendingPayload.call_date,
          duration: pendingPayload.call_duration,
          pointerMissed: pendingPayload.pointer_missed,
          observation: pendingPayload.observation
        },
        ...(!auditTarget?.isHistorical && auditTarget?.id ? { dialerId: auditTarget.id } : {}),
        ...(!auditTarget?.isHistorical && (auditTarget?.phone_no || mobileNumber) ? { dialerPhone: auditTarget?.phone_no || mobileNumber } : {}),
        ...(!auditTarget?.isHistorical ? { dialerStatus: 'Disposed - Audited (Fatal)' } : {})
      });
    } catch (err) {
      setIsDispatching(false);
      const errMsg = err?.message || 'Failed to save fatal audit to cloud.';
      setFatalModalError(errMsg);
      setMsg(errMsg);
      return;
    }

    // Generate scorecard PDF and transmit Fatal Alert Email
    const pdfBase64 = await generateScorecardPdfBase64(pendingPayload, fatalViolations);

    try {
      const response = await secureFetch('/api/send-fatal-alert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: effectiveTo,
          cc: effectiveCc,
          auditId: pendingPayload.id,
          rmName: pendingPayload.rm_name,
          teamName: teamKey,
          captainName: pendingPayload.captain_name,
          managerName: pendingPayload.manager_name,
          auditorName: pendingPayload.auditor_name,
          breachedParams: fatalViolations,
          pointerMissed: pendingPayload.pointer_missed,
          observation: pendingPayload.observation,
          auditDate: pendingPayload.audit_date,
          callDate: pendingPayload.call_date,
          duration: pendingPayload.call_duration,
          mobileNumber: pendingPayload.mobile_number,
          pdfBase64: pdfBase64 || null,
          replyTo: currentUser?.email || undefined
        })
      });

      const result = await response.json().catch(() => ({}));

      if (response.ok && result.delivered) {
        setMsg(`🚨 Fatal audit logged & Alert email with Scorecard PDF dispatched to ${effectiveTo.join(', ')}!`);
      } else {
        // SMTP credentials pending or test fallback: download PDF locally + launch Gmail Web composer
        triggerPdfDownload(pdfBase64, pendingPayload.id);
        const gmailUrl = buildGmailWebUrl(pendingPayload, effectiveTo, effectiveCc, fatalViolations);
        window.open(gmailUrl, '_blank');
        setMsg(`🚨 Fatal audit logged! Scorecard PDF downloaded — attach it in the opened Gmail composer for ${effectiveTo.join(', ')}.`);
      }
    } catch {
      // Network or API failure fallback: download PDF locally + open in Gmail Web
      triggerPdfDownload(pdfBase64, pendingPayload.id);
      const gmailUrl = buildGmailWebUrl(pendingPayload, effectiveTo, effectiveCc, fatalViolations);
      window.open(gmailUrl, '_blank');
      setMsg(`🚨 Fatal audit logged! Scorecard PDF downloaded — attach it in the opened Gmail composer for ${effectiveTo.join(', ')}.`);
    } finally {
      setIsDispatching(false);
      setIsFatalModalOpen(false);
      setPendingPayload(null);
      setTimeout(() => setMsg(""), 6000);
    }
  };

  const handleSkipFatalDispatch = async () => {
    if (!pendingPayload || isDispatching) return;
    setIsDispatching(true);
    try {
      await addQaAudit(pendingPayload, {
        isUpdate: Boolean(auditTarget?.isHistorical),
        ...(!auditTarget?.isHistorical && auditTarget?.id ? { dialerId: auditTarget.id } : {}),
        ...(!auditTarget?.isHistorical && (auditTarget?.phone_no || mobileNumber) ? { dialerPhone: auditTarget?.phone_no || mobileNumber } : {}),
        ...(!auditTarget?.isHistorical ? { dialerStatus: 'Disposed - Audited (Fatal)' } : {})
      });
      setIsFatalModalOpen(false);
      setPendingPayload(null);
      setMsg(auditTarget?.isHistorical ? "✓ Fatal audit updated in cloud." : "✓ Fatal audit recorded (email alert skipped).");
      setTimeout(() => setMsg(""), 4000);
    } catch (err) {
      setMsg(err?.message || "Failed to save fatal audit.");
    } finally {
      setIsDispatching(false);
    }
  };

  // Submit Audit
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting || isDispatching) return;
    if (!canAudit) {
      setMsg("Auditor Authorization Required: Only designated QA auditors can submit call evaluations.");
      return;
    }
    if (!rmName) {
      setMsg("Please select an RM Name.");
      return;
    }
    if (totalPossible === 0 && !hasFatalError) {
      setMsg("Please evaluate at least one QA parameter before submitting.");
      return;
    }

    const isHistoricalEdit = Boolean(auditTarget?.isHistorical && auditTarget?.id);

    // Prevent duplicate audits for the same mobile number on the same audit date
    const normalizeAuditPhone = (v) => {
      const d = String(v || '').replace(/\D/g, '');
      return d.length >= 10 ? d.slice(-10) : d;
    };
    const normMobile = normalizeAuditPhone(mobileNumber);
    const normAuditDate = String(auditDate || '').trim().slice(0, 10);
    if (!isHistoricalEdit && normMobile && normAuditDate) {
      const existingDup = (qaAudits || []).find((a) =>
        normalizeAuditPhone(a.mobile_number) === normMobile &&
        String(a.audit_date || '').trim().slice(0, 10) === normAuditDate
      );
      if (existingDup) {
        setMsg(`Duplicate Blocked: Audit #${existingDup.id} already exists for mobile ${normMobile} on ${normAuditDate} (audited by ${existingDup.auditor_name || 'QA'}). Edit it from History instead.`);
        return;
      }
    }
    const resolvedTeam = franchise || selectedRmObj?.team_name || auditTarget?.team_name || auditTarget?.franchise || "CenturyJoy";
    const cleanedMobile = sanitizeCustomerMobile(mobileNumber);
    const cleanedSecondary = sanitizeCustomerMobile(secondaryNumber);
    const preserveHistoricalScores = Boolean(isHistoricalEdit && !scoresDirty);

    const resolvedOverallScore =
      preserveHistoricalScores && auditTarget?.overall_score !== undefined
        ? (auditTarget.is_fatal ? 0 : Number(auditTarget.overall_score))
        : parseFloat(percentage);

    const resolvedIsFatal =
      preserveHistoricalScores && auditTarget?.is_fatal !== undefined
        ? Boolean(auditTarget.is_fatal)
        : hasFatalError;

    const buildScorecardParameters = () => {
      const existingParams =
        auditTarget?.parameters && typeof auditTarget.parameters === 'object' && !Array.isArray(auditTarget.parameters)
          ? { ...auditTarget.parameters }
          : {};

      if (preserveHistoricalScores && Object.keys(existingParams).length > 0) {
        return existingParams;
      }

      const nextParams = { ...existingParams };
      for (const [k, v] of Object.entries(scores)) {
        if (v !== undefined && v !== null && v !== '') {
          nextParams[k] = v;
        }
      }
      const setIfPresent = (targetKey, ...candidates) => {
        for (const c of candidates) {
          if (c !== undefined && c !== null && c !== '') {
            nextParams[targetKey] = c;
            return;
          }
        }
      };
      setIfPresent('greeting', scores.introduction, nextParams.greeting);
      setIfPresent('project_reg', scores.project_registration, nextParams.project_reg);
      setIfPresent('need_discovery', scores.requirement_understanding, nextParams.need_discovery);
      setIfPresent('upsell', scores.product_fitment, nextParams.upsell);
      setIfPresent('marketing_benefit', scores.marketing_benefit, nextParams.marketing_benefit);
      setIfPresent('softskills', scores.softskill, nextParams.softskills);
      setIfPresent(
        'objection_handling',
        scores.objection_handling,
        auditTarget?.parameters?.objection_handling,
        auditTarget?.objection_handling
      );
      setIfPresent('call_closure', scores.call_closure, nextParams.call_closure);
      if (nextParams.overall_score !== undefined) {
        nextParams.overall_score = resolvedOverallScore;
      }
      return nextParams;
    };

    const payload = {
      id: isHistoricalEdit ? auditTarget.id : Date.now(),
      ...(isHistoricalEdit && auditTarget.audit_id ? { audit_id: auditTarget.audit_id } : {}),
      ...(!isHistoricalEdit && auditTarget?.id ? { dialer_call_id: auditTarget.id } : {}),
      audit_date: auditDate,
      call_date: callDate ? String(callDate).slice(0, 10) : '',
      call_duration: callDuration ? callDuration.trim() : '',
      mobile_number: cleanedMobile,
      ...(cleanedSecondary ? { secondary_number: cleanedSecondary, dialed_number: cleanedSecondary, is_secondary_dialed: true } : { is_secondary_dialed: false }),
      rm_name: rmName,
      franchise: resolvedTeam,
      team_name: resolvedTeam,
      captain_name: activeCaptain || (currentManager ? `Direct Supervision (${currentManager})` : "—"),
      manager_name: currentManager,
      auditor_name: auditorName,
      observation: callPresent === "No" ? `[NO CALL PRESENT] ${observation}` : observation,
      pointer_missed: pointerMissed,
      parameter_feedback: paramFeedback,
      call_present: callPresent,
      overall_score: resolvedOverallScore,
      total_score: preserveHistoricalScores && auditTarget?.total_score !== undefined ? auditTarget.total_score : totalScore,
      total_possible: preserveHistoricalScores && auditTarget?.total_possible !== undefined ? auditTarget.total_possible : totalPossible,
      is_fatal: resolvedIsFatal,
      parameters: buildScorecardParameters(),
      ...(preserveHistoricalScores ? {} : scores),
    };

    // If fatal error detected, intercept and present the Pre-Dispatch Confirmation Modal
    if (hasFatalError) {
      setPendingPayload(payload);
      const teamKey = payload.team_name || "Unity-II";
      const mgrEmail = currentManager
        ? `${currentManager.toLowerCase().replace(/\s+/g, '.')}@centuryply.com`
        : 'arijit.nath@centuryply.com';
      const capClean = (activeCaptain || '').toLowerCase().trim();
      const isCaptainless =
        !capClean ||
        capClean === teamKey.toLowerCase() ||
        capClean === 'unity - 1' ||
        capClean === 'unity-1' ||
        capClean.includes('interim') ||
        capClean === 'mousumi chakraborty' ||
        capClean === 'silpa palchina';

      // Always resolve live Captain email from rmDirectory first (stays synced on any email update)
      const captainRec = !isCaptainless
        ? (rmDirectory || []).find(
            (r) => r.status !== 'inactive' && (r.rm_name || '').toLowerCase().trim() === capClean && r.email
          )
        : null;
      const liveCaptainEmail = captainRec?.email?.trim().toLowerCase() || '';

      const primaryTo = isCaptainless
        ? [mgrEmail]
        : [liveCaptainEmail || `${capClean.replace(/\s+/g, '.')}@centuryply.com`];

      const staleOrAuditorEmails = new Set([
        'arindam.centuryply@gmail.com',
        'sayanbanik.centuryply@gmail.com',
        'arnabcenturyply2024@gmail.com',
        'arshi.afreen@centuryply.com',
        'ranjana.m@centuryply.com',
        'shiuli.b@centuryply.com',
      ]);

      const existingChain = teamEmailChains?.[teamKey];
      const existingCc = Array.isArray(existingChain?.cc) ? existingChain.cc : [];

      const baseCcSet = new Set([
        ...(isCaptainless ? [] : [mgrEmail]),
        'nabonita.roy@centuryply.com',
        'kushal.centuryply@gmail.com',
        ...existingCc
          .map((e) => String(e || '').trim().toLowerCase())
          .filter((e) => e && !staleOrAuditorEmails.has(e) && !e.includes('mousumi') && !e.includes('silpa'))
      ]);
      for (const tEmail of primaryTo) baseCcSet.delete(tEmail);

      // Attach audited RM's live email ID into CC for this Fatal Alert Dispatch
      const rmNorm = (payload.rm_name || '').toLowerCase().trim();
      const rmRec = (rmDirectory || []).find(
        (r) =>
          (r.rm_name || '').toLowerCase().trim() === rmNorm ||
          (r.dialer_id || '').toLowerCase().trim() === rmNorm ||
          (rmNorm === 'swasitka kolla' && (r.rm_name || '').toLowerCase().trim() === 'swastika kolla')
      );
      const rmEmail = (rmRec?.email || '').trim().toLowerCase();
      let finalCc = Array.from(baseCcSet);
      if (rmEmail && !primaryTo.includes(rmEmail)) {
        finalCc = [rmEmail, ...finalCc.filter((e) => e !== rmEmail)];
        setAutoAttachedRmEmail(rmEmail);
      } else {
        setAutoAttachedRmEmail("");
      }

      setModalTo(primaryTo);
      setModalCc(finalCc);
      setIsFatalModalOpen(true);
      return;
    }

    setIsSubmitting(true);
    try {
      await addQaAudit(payload, {
        isUpdate: isHistoricalEdit,
        ...(!isHistoricalEdit && auditTarget?.id ? { dialerId: auditTarget.id } : {}),
        ...(!isHistoricalEdit && (auditTarget?.phone_no || mobileNumber) ? { dialerPhone: auditTarget?.phone_no || mobileNumber } : {}),
        ...(!isHistoricalEdit ? { dialerStatus: 'Disposed - Audited' } : {})
      });
      setMsg(isHistoricalEdit ? `✓ Audit #${payload.id} updated in cloud! Score: ${percentage}%` : `✓ Audit successfully logged! Score: ${percentage}%`);
      setTimeout(() => setMsg(""), 4000);
    } catch (err) {
      setMsg(err?.message || "Failed to save audit evaluation.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const standardParams = PARAMETERS.filter((p) => !p.fatal);
  const fatalParams = PARAMETERS.filter((p) => p.fatal);

  return (
    <div className="space-y-6" data-qa-scorecard="open">
      
      {/* ============================================================= */}
      {/* INTERACTIVE SCORECARD FORM (COMPLETELY SUPPRESSED IN PRINT)  */}
      {/* ============================================================= */}
      <div className="space-y-6 print:hidden">

        {/* Active Call / Historical Audit Banner */}
        {auditTarget && (
        <div className={`border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
          auditTarget.isHistorical 
            ? 'bg-amber-500/10 border-amber-500/30' 
            : 'bg-indigo-500/10 border-indigo-500/30'
        }`}>
          <div className="flex items-center gap-3">
            <span className={`p-2 rounded-xl font-bold flex items-center gap-1.5 ${
              auditTarget.isHistorical 
                ? 'bg-amber-500/20 text-amber-400' 
                : 'bg-indigo-500/20 text-indigo-400'
            }`}>
              {auditTarget.isHistorical ? '📋 Historical Audit' : '🎧 Selected Call for Audit'}
            </span>
            <div>
              <div className="font-bold text-white flex items-center gap-2 flex-wrap">
                <span>{auditTarget.rm_name || auditTarget.agent_id}</span>
                {auditTarget.overall_score !== undefined && (
                  <>
                    <span className="text-slate-500">•</span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono font-bold text-[11px]">
                      Score: {auditTarget.overall_score}%
                    </span>
                  </>
                )}
                {auditTarget.auditor_name && (
                  <>
                    <span className="text-slate-500">•</span>
                    <span className="text-slate-300">Auditor: {auditTarget.auditor_name}</span>
                  </>
                )}
              </div>
              <div className="text-[11px] text-slate-400 font-mono truncate max-w-lg mt-0.5">
                {auditTarget.isHistorical ? (
                  <span>Audit #{auditTarget.id} • Date: {auditTarget.audit_date} • Team: {auditTarget.team_name || auditTarget.franchise || 'Unity-II'}</span>
                ) : (
                  <span>Phone: {auditTarget.phone_no} • Duration: {auditTarget.duration} • Status: {auditTarget.status || 'Completed'}</span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onBackToHistory && (
              <button
                type="button"
                onClick={onBackToHistory}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer transition-all flex items-center gap-1 shrink-0"
              >
                <span>← Back to History</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleResetForm}
              className="px-3 py-1.5 rounded-xl bg-slate-800/80 hover:bg-rose-900/40 text-slate-400 hover:text-rose-300 border border-slate-700/60 font-semibold cursor-pointer transition-all flex items-center gap-1 shrink-0"
              title="Clear target and start a new blank audit"
            >
              <span>New Blank Audit</span>
            </button>
          </div>
        </div>
      )}

      {/* Title & Instructions */}
      <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600"></span>
              <span>Official CenturyPly QA Call Scorecard</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Standardized evaluation across 10 core scoring parameters and 3 fatal compliance categories.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {lockMessage && (
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300">
                {lockMessage}
              </span>
            )}
          </div>
        </div>

        {(() => {
          const directRecs = (auditTarget?.recordings && auditTarget.recordings.length > 0)
            ? auditTarget.recordings
            : (auditTarget?.recording_file ? [{ url: auditTarget.recording_file, duration: auditTarget.call_duration || callDuration }] : []);
          const fallbackCall = directRecs.length === 0 && auditTarget
            ? (dialerCalls || []).find((c) => {
                if (auditTarget.dialer_call_id && String(c.id) === String(auditTarget.dialer_call_id)) return Boolean(c.recording_file || (c.recordings && c.recordings.length));
                const pA = String(auditTarget.mobile_number || auditTarget.phone_no || '').replace(/\D/g, '').slice(-10);
                const pB = String(c.phone_no || c.mobile_number || '').replace(/\D/g, '').slice(-10);
                return pA && pB && pA === pB && Boolean(c.recording_file || (c.recordings && c.recordings.length));
              })
            : null;
          const recs = directRecs.length > 0
            ? directRecs
            : (fallbackCall?.recordings?.length
                ? fallbackCall.recordings
                : (fallbackCall?.recording_file ? [{ url: fallbackCall.recording_file, duration: fallbackCall.call_duration || auditTarget?.call_duration || callDuration }] : []));
          if (recs.length === 0) return null;
          return (
            <div className="mt-4 p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/60">
              <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 mb-2">
                Call Recording Playback
              </div>
              <div className="flex flex-col gap-2">
                {recs.map((rec, idx) => {
                  const audioHref = resolveAudioPlaybackUrl(rec.url);
                  return (
                    <div key={idx} className="flex flex-wrap items-center gap-3">
                      <audio
                        controls
                        preload="metadata"
                        src={audioHref}
                        className="h-8 w-full max-w-md"
                      />
                      {rec.duration && (
                        <span className="text-xs font-mono font-bold text-slate-600 dark:text-slate-300">
                          {rec.duration}
                        </span>
                      )}
                      {audioHref && (
                        <a
                          href={audioHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                        >
                          Open Call Link ↗
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {msg && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold">
            {msg}
          </div>
        )}

        {!canAudit && (
          <div className="mt-4 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center space-x-3 text-amber-700 dark:text-amber-300 text-xs font-semibold">
            <ShieldAlert className="w-5 h-5 text-amber-500 flex-shrink-0" />
            <div>
              <span className="font-bold">Auditing Restricted: </span>
              <span>Only designated QA auditors (Nabonita Roy, Arindam Mitra, Sayan Banik, Arnab Chakladaar) are authorized to submit call evaluations. Current view is in preview/read-only mode.</span>
            </div>
          </div>
        )}

        {/* Row 1: Organizational Hierarchy & Governance (4 Columns) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6 text-xs">
          
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span>Franchise / Team</span>
              {isTargetLocked && (
                <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-wider flex items-center gap-1">
                  <Lock className="w-3 h-3 inline" /> Locked to Call
                </span>
              )}
            </label>
            {isTargetLocked ? (
              <input
                type="text"
                value={franchise || selectedRmObj?.team_name || "—"}
                readOnly
                disabled
                className="w-full p-2 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 font-bold cursor-not-allowed"
              />
            ) : (
              <select
                value={franchise}
                onChange={(e) => {
                  setFranchise(e.target.value);
                  setRmName("");
                }}
                className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl"
              >
                <option value="">-- All Teams --</option>
                {franchises.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span>Relationship Manager (RM)</span>
              {isTargetLocked && (
                <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-wider flex items-center gap-1">
                  <Lock className="w-3 h-3 inline" /> Locked to Call
                </span>
              )}
            </label>
            {isTargetLocked ? (
              <input
                type="text"
                value={rmName || "—"}
                readOnly
                disabled
                className="w-full p-2 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 font-bold cursor-not-allowed"
              />
            ) : (
              <select
                value={rmName}
                onChange={(e) => {
                  setRmName(e.target.value);
                  const matched = rmDirectory.find((r) => r.rm_name === e.target.value);
                  if (matched && !franchise) setFranchise(matched.team_name);
                }}
                className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl font-bold"
                required
              >
                <option value="">-- Select RM --</option>
                {availableRms.map((rm) => (
                  <option key={rm.rm_name} value={rm.rm_name}>{rm.rm_name}</option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span>Assigned Team Captain</span>
              {isCaptainResigned && (
                <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider">
                  Failover Mode
                </span>
              )}
            </label>
            <input
              type="text"
              value={
                !selectedRmObj
                  ? "—"
                  : activeCaptain
                  ? activeCaptain
                  : "— (Vacant • In Failover to Senior Manager)"
              }
              readOnly
              className={`w-full p-2 border rounded-xl font-semibold text-xs transition-all ${
                !selectedRmObj || activeCaptain
                  ? "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                  : "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800/60 text-amber-700 dark:text-amber-300"
              }`}
            />
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">Senior Manager</label>
            <input
              type="text"
              value={currentManager || "—"}
              readOnly
              className="w-full p-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-500 font-semibold"
            />
          </div>

        </div>

        {/* Row 2: Telephony & Evaluation Timing (5 Columns) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mt-4 text-xs">

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300 flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5">
                <span>{secondaryNumber ? 'Primary Mobile No.' : 'Customer Mobile No.'}</span>
                {mobileNumber && (
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                    secondaryNumber
                      ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                      : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  }`}>
                    {secondaryNumber ? 'Primary' : '✓ Primary'}
                  </span>
                )}
              </span>
              <span className="flex items-center gap-1.5">
                {auditTarget && !auditTarget.isHistorical && auditTarget.phone_no && (
                  <button
                    type="button"
                    onClick={() => setNumberConfirmModal({
                      open: true,
                      dialedPhone: String(auditTarget.phone_no).trim(),
                      choice: secondaryNumber ? 'no' : 'yes',
                      primaryInput: secondaryNumber ? mobileNumber : '',
                      error: ''
                    })}
                    className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline font-bold cursor-pointer"
                  >
                    Change
                  </button>
                )}
                {isTargetLocked && (
                  <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-wider flex items-center gap-1">
                    <Lock className="w-3 h-3 inline" /> Locked
                  </span>
                )}
              </span>
            </label>
            <input
              type="text"
              value={mobileNumber}
              onChange={(e) => setMobileNumber(e.target.value)}
              placeholder="e.g. 9830012345"
              readOnly={isTargetLocked}
              disabled={isTargetLocked}
              className={`w-full p-2 rounded-xl border ${
                isTargetLocked
                  ? "bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-mono font-semibold cursor-not-allowed"
                  : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800"
              }`}
            />
            {secondaryNumber && (
              <div className="mt-1 px-2 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-semibold">
                Dialed (Secondary): {secondaryNumber}
              </div>
            )}
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span>Call Duration (MM:SS)</span>
              {isTargetLocked && (
                <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-wider flex items-center gap-1">
                  <Lock className="w-3 h-3 inline" /> Locked
                </span>
              )}
            </label>
            <input
              type="text"
              value={callDuration}
              onChange={(e) => setCallDuration(e.target.value)}
              placeholder="02:45"
              readOnly={isTargetLocked}
              disabled={isTargetLocked}
              className={`w-full p-2 rounded-xl border ${
                isTargetLocked
                  ? "bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-mono font-semibold cursor-not-allowed"
                  : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800"
              }`}
            />
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span>Call Date</span>
              {isTargetLocked && (
                <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold uppercase tracking-wider flex items-center gap-1">
                  <Lock className="w-3 h-3 inline" /> Locked
                </span>
              )}
            </label>
            <input
              type="date"
              value={callDate}
              onChange={(e) => setCallDate(e.target.value)}
              readOnly={isTargetLocked}
              disabled={isTargetLocked}
              className={`w-full p-2 rounded-xl border ${
                isTargetLocked
                  ? "bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold cursor-not-allowed"
                  : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800"
              }`}
            />
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span>Audit Date</span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold uppercase tracking-wider">
                Editable
              </span>
            </label>
            <input
              type="date"
              value={auditDate}
              onChange={(e) => setAuditDate(e.target.value)}
              className="w-full p-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl font-semibold text-slate-900 dark:text-white"
              title="Date of evaluation (defaults to today; can be set to next day or future dates)"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span>Auditor Name</span>
              {currentUser?.name && <span className="text-[10px] text-emerald-500 font-semibold">✓ Verified</span>}
            </label>
            <input
              type="text"
              value={auditorName}
              readOnly={Boolean(currentUser?.name)}
              onChange={(e) => setAuditorName(e.target.value)}
              className={`w-full p-2 rounded-xl font-medium border ${
                currentUser?.name
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 cursor-not-allowed'
                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              }`}
            />
          </div>

        </div>
      </div>

      {/* Redesigned Option 2: Minimalist Frosted Capsule Scoring Ribbon */}
      <div className="sticky top-20 z-30 bg-slate-900/95 dark:bg-[#0b0f19]/95 text-white rounded-2xl p-4 md:px-6 md:py-3.5 shadow-xl border border-slate-700/80 dark:border-slate-800 backdrop-blur-xl transition-all">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          
          {/* Left: Minimalist Frosted Capsule */}
          <div className="flex items-center space-x-4">
            {/* Glowing Capsule Pill */}
            <div className={`flex items-center space-x-2.5 px-3.5 py-2 rounded-xl shadow-sm border transition-all duration-300 ${
              hasFatalError 
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 shadow-rose-900/30 ring-1 ring-rose-500/20' 
                : pctNum >= 85 
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 shadow-emerald-900/20 ring-1 ring-emerald-500/20'
                  : pctNum >= 70
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-400 shadow-amber-900/20 ring-1 ring-amber-500/20'
                    : 'bg-rose-500/15 border-rose-500/40 text-rose-400 shadow-rose-900/20 ring-1 ring-rose-500/20'
            }`}>
              <div className="flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 rounded-full ${
                  hasFatalError 
                    ? 'bg-rose-500 animate-ping' 
                    : pctNum >= 85 
                      ? 'bg-emerald-400 animate-pulse' 
                      : pctNum >= 70 
                        ? 'bg-amber-400 animate-pulse' 
                        : 'bg-rose-400'
                }`}></span>
                <span className="text-lg font-black tracking-tight font-mono leading-none">
                  {percentage}%
                </span>
              </div>
              <span className="opacity-30">|</span>
              <span className="text-[10px] font-extrabold uppercase tracking-wider">
                {hasFatalError ? 'FATAL 0%' : pctNum >= 85 ? 'BENCHMARK MET' : pctNum >= 70 ? 'COACHING' : 'BELOW TARGET'}
              </span>
            </div>

            <div>
              <div className="text-sm font-bold flex items-center space-x-2">
                <span className="text-white">Quality Audit Scorecard</span>
                {rmName && (
                  <span className="text-xs font-normal text-slate-400">
                    · <strong className="text-blue-400">{rmName}</strong>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-300 mt-0.5">
                <span className="flex items-center space-x-1">
                  <Award className="w-3.5 h-3.5 text-amber-400" />
                  <span>Awarded: <strong className="text-white font-mono">{totalScore}</strong> / {totalPossible || (100 - naPoints)} Pts</span>
                </span>
                <span className="text-slate-600 dark:text-slate-500">•</span>
                <span className="flex items-center space-x-1 text-slate-300">
                  <CheckSquare className="w-3.5 h-3.5 text-blue-400" />
                  <span>{scoredApplicableCount} of {applicableParamsCount} Evaluated{naCount > 0 ? ` (${naCount} N/A)` : ''}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Center Progress Track (Desktop) */}
          <div className="hidden xl:flex flex-col flex-1 max-w-xs mx-6 space-y-1">
            <div className="flex justify-between text-[10px] text-slate-400 font-semibold">
              <span>Pass Ratio</span>
              <span className="font-mono text-slate-200">{percentage}%</span>
            </div>
            <div className="w-full bg-slate-800/80 rounded-full h-2 overflow-hidden border border-slate-700/60">
              <div 
                className={`h-full rounded-full transition-all duration-500 ease-out ${
                  hasFatalError
                    ? 'bg-rose-600 w-full'
                    : pctNum >= 85
                      ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                      : pctNum >= 70
                        ? 'bg-gradient-to-r from-amber-500 to-orange-400'
                        : 'bg-gradient-to-r from-rose-500 to-pink-500'
                }`}
                style={{ width: hasFatalError ? '100%' : `${Math.min(100, Math.max(0, pctNum))}%` }}
              />
            </div>
          </div>

          {/* Right: Submit Button & Feedback Toast */}
          <div className="flex items-center space-x-3 self-end lg:self-auto">
            {msg && (
              <span className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                {msg}
              </span>
            )}
            <button
              type="button"
              onClick={handlePrintScorecard}
              className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all flex items-center space-x-1.5 cursor-pointer shadow-sm"
              title="Print official scorecard report (A4 clean format)"
            >
              <Printer className="w-4 h-4 text-blue-400" />
              <span className="hidden sm:inline">Print Scorecard</span>
            </button>
            <button
              onClick={canAudit && !isSubmitting ? handleSubmit : null}
              disabled={!canAudit || isSubmitting}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold shadow-md transition-all flex items-center space-x-2 ${
                canAudit && !isSubmitting
                  ? 'bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white cursor-pointer shadow-emerald-600/25'
                  : 'bg-slate-700/60 text-slate-400 cursor-not-allowed border border-slate-600'
              }`}
              title={canAudit ? "Submit and save audit evaluation" : "Auditor access required to submit evaluations"}
            >
              <Save className="w-4 h-4" />
              <span>{!canAudit ? "Auditor Only (Locked)" : isSubmitting ? "Saving..." : (auditTarget?.isHistorical ? "Update & Save Audit" : "Submit & Save Audit")}</span>
            </button>
          </div>

        </div>
      </div>

      {/* Standard Scoring Cards Grid (8 Core Parameters) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {standardParams.map((p) => {
          const isExpanded = expandedCards[p.id];
          const currentScore = scores[p.id];
          const isEvaluated = currentScore !== undefined && currentScore !== "";

          return (
            <div 
              key={p.id} 
              className={`bg-white dark:bg-[#0e1320] border rounded-2xl p-4 shadow-sm flex flex-col justify-between transition-all ${
                isExpanded ? 'lg:col-span-2 ring-2 ring-blue-500/50' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              {!isExpanded ? (
                /* Compact Card View */
                <div className="space-y-3">
                  <div className="flex items-start justify-between min-h-[36px]">
                    <span className="font-bold text-xs text-slate-900 dark:text-white leading-snug">{p.label}</span>
                    <span className="text-[11px] font-mono text-slate-400 font-semibold ml-2">Max: {p.max}</span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                    <span className="text-slate-500 font-medium">Awarded:</span>
                    <span className={`px-2.5 py-1 rounded-lg font-bold text-xs ${
                      currentScore === "NA" 
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' 
                        : isEvaluated 
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' 
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                    }`}>
                      {currentScore === "NA" ? "N/A" : isEvaluated ? `${currentScore} Pts` : "--"}
                    </span>
                  </div>

                  <input
                    type="text"
                    placeholder="Feedback / Remarks..."
                    value={paramFeedback[p.id] || ""}
                    onChange={(e) => setParamFeedback((prev) => ({ ...prev, [p.id]: e.target.value }))}
                    className="w-full px-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={() => toggleCardExpand(p.id)}
                    className="w-full py-1.5 px-3 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 rounded-lg text-xs font-bold transition-colors border border-blue-200/60 dark:border-blue-800/60"
                  >
                    📋 Open Checklist ({p.subParameters.length} Pointers)
                  </button>
                </div>
              ) : (
                /* Expanded Card View with 3-Way Checkpoints */
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                    <span className="font-bold text-xs text-blue-600 dark:text-blue-400">{p.label}</span>
                    <span className="text-xs text-slate-400">Max Score: {p.max}</span>
                  </div>

                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {p.subParameters.map((sub, idx) => {
                      const key = `${p.id}_${idx}`;
                      const state = pointerStates[key] || "pass";
                      const subWt = p.subWeights?.[idx];

                      return (
                        <div key={idx} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-100 dark:border-slate-800 text-[11px] space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-slate-700 dark:text-slate-300 leading-snug">{idx + 1}. {sub}</p>
                            {subWt !== undefined && (
                              <span className="shrink-0 px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 font-mono font-bold text-[10px]">
                                {subWt} Pt{subWt === 1 ? '' : 's'}
                              </span>
                            )}
                          </div>
                          <div className="flex justify-end space-x-1">
                            <button
                              type="button"
                              onClick={() => handlePointerStateChange(p.id, idx, 'pass')}
                              className={`px-2 py-0.5 rounded font-bold text-[10px] transition-all ${
                                state === 'pass' ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              ✓ Pass
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePointerStateChange(p.id, idx, 'missed')}
                              className={`px-2 py-0.5 rounded font-bold text-[10px] transition-all ${
                                state === 'missed' ? 'bg-rose-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              ✗ Missed
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePointerStateChange(p.id, idx, 'na')}
                              className={`px-2 py-0.5 rounded font-bold text-[10px] transition-all ${
                                state === 'na' ? 'bg-amber-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              ⚪ N/A
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100 dark:border-slate-800">
                    <span className="font-medium text-slate-500">Calculated:</span>
                    <span className="font-bold text-blue-600 dark:text-blue-400 text-sm">{scores[p.id] ?? "--"} / {p.max}</span>
                  </div>

                  <input
                    type="text"
                    placeholder="Feedback / Remarks..."
                    value={paramFeedback[p.id] || ""}
                    onChange={(e) => setParamFeedback((prev) => ({ ...prev, [p.id]: e.target.value }))}
                    className="w-full px-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-200 focus:outline-none"
                  />

                  <button
                    type="button"
                    onClick={() => toggleCardExpand(p.id)}
                    className="w-full py-1.5 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition-colors"
                  >
                    ✓ Done / OK (Roll Back)
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Fatal Parameters Section (3 Compliance Categories) */}
      <div className="border-2 border-red-500 dark:border-red-800 bg-red-50/50 dark:bg-red-950/20 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b-2 border-red-300 dark:border-red-900 pb-3">
          <div className="flex items-center space-x-2 text-red-600 dark:text-red-400 font-bold">
            <span className="text-xl">🚨</span>
            <span className="text-sm uppercase tracking-wider">Fatal Parameters (Non-Negotiable)</span>
          </div>
          <span className="text-xs text-red-600 font-semibold">
            Scoring 0 on any fatal item results in a 0% overall score.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {fatalParams.map((p) => {
            const isExpanded = expandedCards[p.id];
            const currentScore = scores[p.id];
            const isFatalZero = currentScore === 0;

            return (
              <div key={p.id} className="bg-white dark:bg-[#0e1320] border border-red-300 dark:border-red-900/60 rounded-xl p-4 shadow-sm flex flex-col justify-between space-y-3">
                {!isExpanded ? (
                  <div className="space-y-3">
                    <div className="flex items-start justify-between min-h-[36px]">
                      <span className="font-bold text-xs text-red-600 dark:text-red-400 leading-snug">{p.label}</span>
                      <span className="text-[11px] font-mono text-slate-400 font-semibold ml-2">Max: {p.max}</span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-red-100 dark:border-red-950 text-xs">
                      <span className="text-slate-500">Status:</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        isFatalZero 
                          ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300' 
                          : currentScore === p.max 
                            ? 'bg-emerald-100 text-emerald-800' 
                            : 'bg-slate-100 text-slate-500'
                      }`}>
                        {isFatalZero ? "🚨 Fatal Violation" : currentScore === "NA" ? "N/A" : currentScore ? "✓ Passed" : "--"}
                      </span>
                    </div>

                    <input
                      type="text"
                      placeholder="Remarks..."
                      value={paramFeedback[p.id] || ""}
                      onChange={(e) => setParamFeedback((prev) => ({ ...prev, [p.id]: e.target.value }))}
                      className="w-full px-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none"
                    />

                    <button
                      type="button"
                      onClick={() => toggleCardExpand(p.id)}
                      className="w-full py-1.5 px-3 bg-red-50 hover:bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300 rounded-lg text-xs font-bold transition-colors border border-red-200"
                    >
                      📋 Open Checklist ({p.subParameters.length} Pointers)
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-red-200 dark:border-red-900">
                      <span className="font-bold text-xs text-red-600">{p.label}</span>
                      <span className="text-xs text-slate-400">Max: {p.max}</span>
                    </div>

                    <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                      {p.subParameters.map((sub, idx) => {
                        const key = `${p.id}_${idx}`;
                        const state = pointerStates[key] || "pass";

                        return (
                          <div key={idx} className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-red-100 dark:border-red-950 text-[11px] space-y-1.5">
                            <p className="text-slate-700 dark:text-slate-300 leading-snug">{idx + 1}. {sub}</p>
                            <div className="flex justify-end space-x-1">
                              <button
                                type="button"
                                onClick={() => handlePointerStateChange(p.id, idx, 'pass')}
                                className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                  state === 'pass' ? 'bg-emerald-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600'
                                }`}
                              >
                                ✓ Pass
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePointerStateChange(p.id, idx, 'missed')}
                                className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                  state === 'missed' ? 'bg-rose-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600'
                                }`}
                              >
                                ✗ Missed (Fatal)
                              </button>
                              <button
                                type="button"
                                onClick={() => handlePointerStateChange(p.id, idx, 'na')}
                                className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                  state === 'na' ? 'bg-amber-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-600'
                                }`}
                              >
                                ⚪ N/A
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleCardExpand(p.id)}
                      className="w-full py-1.5 px-3 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition-colors"
                    >
                      ✓ Done / OK (Roll Back)
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Auto-Populated Missed Pointers & Observations */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-2">
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
            Auto-Populated Missed Pointers:
          </label>
          <textarea
            value={pointerMissed}
            onChange={(e) => setPointerMissed(e.target.value)}
            placeholder="Missed checkpoints will appear here automatically..."
            rows={4}
            className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-none"
          />
        </div>

        <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-2">
          <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
            Overall Auditor Observation / Summary:
          </label>
          <textarea
            value={observation}
            onChange={(e) => setObservation(e.target.value)}
            placeholder="Enter general call remarks, coaching suggestions, or compliance notes..."
            rows={4}
            className="w-full p-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-none"
          />
        </div>
      </div>

      </div> {/* END OF INTERACTIVE SCORECARD (print:hidden) */}

      {/* ============================================================= */}
      {/* 1. FATAL PARAMETER ALERT - PRE-DISPATCH CONFIRMATION MODAL    */}
      {/* ============================================================= */}
      {isFatalModalOpen && pendingPayload && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-in fade-in duration-150 print:hidden">
          <div className="bg-[#0e1320] border border-rose-800/80 rounded-3xl max-w-2xl w-full p-6 text-white shadow-2xl space-y-5 my-8">
            
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-rose-900/60 pb-4">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-950/80 border border-rose-800 flex items-center justify-center text-rose-400">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <span>🚨 Fatal Call Audit Breach — Email Alert Dispatch</span>
                  </h3>
                  <p className="text-xs text-rose-300/80 mt-0.5">
                    Non-negotiable fatal defect detected. Review and confirm recipient chain before dispatching notification.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFatalModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Breach Context Pill */}
            <div className="bg-rose-950/30 border border-rose-900/50 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-rose-200">
                  RM: <strong className="text-white">{pendingPayload.rm_name}</strong> • Team: <strong className="text-white">{pendingPayload.team_name}</strong>
                </div>
                <div className="px-2.5 py-0.5 rounded-full bg-rose-900/60 border border-rose-700 text-rose-200 font-bold text-[11px]">
                  Score: 0.00% (Fatal Override)
                </div>
              </div>
              <div className="text-slate-300 flex items-center gap-2">
                <span className="text-slate-400">Breached Categories:</span>
                <span className="font-bold text-rose-400">
                  {PARAMETERS.filter(p => p.fatal && pendingPayload[p.id] === 0).map(p => p.label).join(', ') || 'Fatal Parameter Breach'}
                </span>
              </div>
            </div>

            {/* Email Chain Configuration (TO & CC) */}
            <div className="space-y-4 text-xs">
              
              {/* TO Field */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-300 flex items-center justify-between">
                  <span>TO (Primary Captain / Supervised Recipient):</span>
                  <span className="text-[10px] text-slate-400">Press Enter or click Add to append</span>
                </label>
                <div className="flex flex-wrap items-center gap-1.5 p-2 bg-slate-900/90 border border-slate-800 rounded-xl min-h-[42px]">
                  {modalTo.map((email) => (
                    <span 
                      key={email}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-950/80 border border-indigo-800 text-indigo-300 font-medium text-[11px]"
                    >
                      <span>{email}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveToRecipient(email)}
                        className="hover:text-white hover:bg-indigo-800 rounded-full p-0.5"
                        title="Remove recipient"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  <div className="flex items-center gap-1 flex-1 min-w-[200px]">
                    <input
                      type="email"
                      value={newToInput}
                      onChange={(e) => setNewToInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddToRecipient();
                        }
                      }}
                      placeholder="Add TO recipient (e.g. captain@centuryply.com)..."
                      className="w-full bg-transparent border-0 text-white placeholder-slate-500 focus:outline-none text-xs px-1"
                    />
                    <button
                      type="button"
                      onClick={handleAddToRecipient}
                      className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[10px] font-bold flex items-center gap-0.5"
                    >
                      <Plus className="w-3 h-3" /> Add
                    </button>
                  </div>
                </div>
              </div>

              {/* CC Field */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-300 flex items-center justify-between">
                  <span>CC (Senior Manager & Quality Leadership):</span>
                  <span className="text-[10px] text-slate-400">Press Enter or click Add to append</span>
                </label>
                <div className="flex flex-wrap items-center gap-1.5 p-2 bg-slate-900/90 border border-slate-800 rounded-xl min-h-[42px]">
                  {modalCc.map((email) => (
                    <span 
                      key={email}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800/80 border border-slate-700 text-slate-300 font-medium text-[11px]"
                    >
                      <span>{email}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCcRecipient(email)}
                        className="hover:text-white hover:bg-slate-700 rounded-full p-0.5"
                        title="Remove recipient"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  <div className="flex items-center gap-1 flex-1 min-w-[200px]">
                    <input
                      type="email"
                      value={newCcInput}
                      onChange={(e) => setNewCcInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCcRecipient();
                        }
                      }}
                      placeholder="Add CC recipient (e.g. manager@centuryply.com)..."
                      className="w-full bg-transparent border-0 text-white placeholder-slate-500 focus:outline-none text-xs px-1"
                    />
                    <button
                      type="button"
                      onClick={handleAddCcRecipient}
                      className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-[10px] font-bold flex items-center gap-0.5"
                    >
                      <Plus className="w-3 h-3" /> Add
                    </button>
                  </div>
                </div>
              </div>

            </div>

            {/* Email Preview Snippet */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Email Dispatch Preview</span>
                </div>
                {smtpConfigured === true ? (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-700/70 text-emerald-300 text-[10px] font-bold">
                    ✓ Auto-SMTP Active: Scorecard PDF will attach automatically
                  </span>
                ) : smtpConfigured === false ? (
                  <span className="px-2 py-0.5 rounded-full bg-amber-950/80 border border-amber-700/70 text-amber-300 text-[10px] font-bold">
                    ⚠ SMTP Pending: Gmail Web opens & Scorecard PDF auto-downloads
                  </span>
                ) : null}
              </div>
              <div className="p-2.5 bg-slate-950/80 rounded-xl font-mono text-[11px] text-slate-300 space-y-1">
                <div><strong className="text-white">Subject:</strong> [CRITICAL FATAL QA BREACH] Call Audit Failure: {pendingPayload.rm_name} ({pendingPayload.team_name})</div>
                <div><strong className="text-white">Directive:</strong> Mandatory coaching session required within 24 hours. Performance tier shifted to At Risk.</div>
                {pendingPayload.pointer_missed && (
                  <div className="text-rose-300 truncate"><strong className="text-white">Checkpoints:</strong> {pendingPayload.pointer_missed}</div>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                💡 <span className="font-semibold text-slate-300">Permanent Memory:</span> Any additions or removals to TO/CC will be automatically remembered for all future audits of <strong className="text-white">{pendingPayload.team_name}</strong>.
              </p>
            </div>

            {/* Error Banner Inside Modal */}
            {fatalModalError && (
              <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-700 text-xs text-rose-200 font-medium">
                {fatalModalError}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsFatalModalOpen(false)}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs cursor-pointer transition-all"
              >
                Cancel / Keep Editing
              </button>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={handleSkipFatalDispatch}
                  className="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-300 border border-slate-700 font-semibold text-xs cursor-pointer transition-all"
                  title="Submit the fatal audit record without sending an email notification"
                >
                  Submit Without Email
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const violations = PARAMETERS.filter(p => p.fatal && pendingPayload[p.id] === 0).map(p => p.label);
                    const pdfUri = await generateScorecardPdfBase64(pendingPayload, violations);
                    triggerPdfDownload(pdfUri, pendingPayload.id);
                    window.open(buildGmailWebUrl(pendingPayload, modalTo, modalCc, violations), '_blank', 'noopener,noreferrer');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-rose-300 border border-rose-800/60 font-semibold text-xs cursor-pointer transition-all flex items-center gap-1.5"
                  title="Download Scorecard PDF and open pre-filled fatal breach notification in Gmail Web composer"
                >
                  <Mail className="w-3.5 h-3.5 text-rose-400" />
                  <span>Launch Gmail Web</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const violations = PARAMETERS.filter(p => p.fatal && pendingPayload[p.id] === 0).map(p => p.label);
                    const pdfUri = await generateScorecardPdfBase64(pendingPayload, violations);
                    triggerPdfDownload(pdfUri, pendingPayload.id);
                    window.location.href = buildFatalMailtoUrl(pendingPayload, modalTo, modalCc, violations);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 text-rose-300 border border-rose-800/60 font-semibold text-xs cursor-pointer transition-all flex items-center gap-1.5"
                  title="Download Scorecard PDF and open pre-filled fatal breach notification directly in your email app"
                >
                  <Mail className="w-3.5 h-3.5 text-rose-400" />
                  <span>Open in Mail App</span>
                </button>
                <button
                  type="button"
                  disabled={isDispatching}
                  onClick={handleConfirmFatalDispatch}
                  className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-bold text-xs cursor-pointer shadow-lg shadow-rose-900/30 flex items-center gap-2 transition-all"
                >
                  {isDispatching ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Dispatching...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Confirm & Send Dispatch</span>
                    </>
                  )}
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* 1b. PRIMARY / SECONDARY NUMBER CONFIRMATION POPUP             */}
      {/* ============================================================= */}
      {numberConfirmModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 print:hidden">
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Confirm Customer Number Type</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Verify whether the dialed CDR number is the customer&apos;s Primary Number.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNumberConfirmModal((prev) => ({ ...prev, open: false }))}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                title="Keep dialed number as Primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-semibold">Dialed Number (from CDR):</span>
              <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">{numberConfirmModal.dialedPhone}</span>
            </div>

            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Is this dialed number the customer&apos;s <strong>Primary Number</strong>?
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsPrimaryNumber(true);
                  setSecondaryNumber("");
                  setMobileNumber(numberConfirmModal.dialedPhone);
                  setNumberConfirmModal({ open: false, dialedPhone: "", choice: null, primaryInput: "", error: "" });
                }}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                  numberConfirmModal.choice === 'yes'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                    : 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                }`}
              >
                ✓ Yes, Primary Number
              </button>
              <button
                type="button"
                onClick={() => setNumberConfirmModal((prev) => ({ ...prev, choice: 'no', error: '' }))}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                  numberConfirmModal.choice === 'no'
                    ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
                    : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                No, Secondary Number
              </button>
            </div>

            {numberConfirmModal.choice === 'no' && (
              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Enter Customer Primary Mobile No. <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={numberConfirmModal.primaryInput}
                    onChange={(e) => setNumberConfirmModal((prev) => ({ ...prev, primaryInput: e.target.value, error: '' }))}
                    placeholder="e.g. 9876543210"
                    autoFocus
                    className="w-full px-3 py-2 rounded-xl border-2 border-indigo-500 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-sm font-bold focus:outline-none"
                  />
                  {numberConfirmModal.error && (
                    <p className="text-[11px] text-rose-500 font-semibold mt-1">{numberConfirmModal.error}</p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={!/^\d{10}$/.test(String(numberConfirmModal.primaryInput || '').replace(/\D/g, '')) || /^(\d)\1{9}$/.test(String(numberConfirmModal.primaryInput || '').replace(/\D/g, ''))}
                  onClick={() => {
                    const digits = String(numberConfirmModal.primaryInput || '').replace(/\D/g, '');
                    if (digits.length !== 10 || /^(\d)\1{9}$/.test(digits)) {
                      setNumberConfirmModal((prev) => ({ ...prev, error: 'Please enter an exact valid 10-digit Primary Mobile Number.' }));
                      return;
                    }
                    setIsPrimaryNumber(false);
                    setSecondaryNumber(numberConfirmModal.dialedPhone);
                    setMobileNumber(digits);
                    setNumberConfirmModal({ open: false, dialedPhone: "", choice: null, primaryInput: "", error: "" });
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Confirm &amp; Open Scorecard
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* 2. PRINTABLE SCORECARD (ONLY VISIBLE DURING window.print())   */}
      {/* ============================================================= */}
      <style>{`
        @media print {
          html, body {
            background: white !important;
            color: black !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * {
            visibility: hidden !important;
          }
          .printable-scorecard-root, .printable-scorecard-root * {
            visibility: visible !important;
          }
          .printable-scorecard-root {
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 8px 14px !important;
            background: white !important;
            color: black !important;
            box-sizing: border-box !important;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif !important;
          }
          nav, header, footer, .no-print, .print\\:hidden, #antigravity-watermark-kushalkar {
            display: none !important;
          }
          @page {
            size: A4 portrait;
            margin: 5mm 6mm 5mm 6mm;
          }
          tr, .break-inside-avoid {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>

      <div className="hidden print:block printable-scorecard-root">
        {/* Printable Header */}
        <div className="border-b-2 border-slate-900 pb-2 mb-2.5">
          <div className="relative flex items-center justify-between min-h-[58px]">
            <div className="w-32"></div>

            <div className="flex-1 flex justify-center items-center">
              <img
                src="/century-joy-logo-card.png"
                alt="Century Joy"
                className="h-14 w-auto object-contain rounded-xl"
              />
            </div>

            <div className="w-32 text-right">
              <div className="text-[11px] font-mono font-bold text-slate-900">
                Audit #{auditTarget?.id || 'NEW'}
              </div>
              <div className="text-[9px] text-slate-600">
                Printed: {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
              </div>
            </div>
          </div>
        </div>

        {/* Call & Evaluation Details Grid */}
        <div className="grid grid-cols-2 gap-2 border border-slate-300 rounded-lg p-2.5 mb-2.5 text-[10px]">
          <div className="space-y-1">
            <div><span className="font-semibold text-slate-600">Relationship Manager:</span> <strong className="text-slate-900 font-bold">{rmName || "—"}</strong></div>
            <div><span className="font-semibold text-slate-600">Franchise / Team:</span> <strong className="text-slate-900">{franchise || selectedRmObj?.team_name || "—"}</strong></div>
            <div><span className="font-semibold text-slate-600">Assigned Team Captain:</span> <strong className="text-slate-900">{activeCaptain || "—"}</strong></div>
            <div><span className="font-semibold text-slate-600">Senior Manager:</span> <strong className="text-slate-900">{currentManager || "—"}</strong></div>
          </div>
          <div className="space-y-1">
            <div>
              <span className="font-semibold text-slate-600">Customer Mobile (Primary):</span>{' '}
              <strong className="text-slate-900 font-mono">{mobileNumber || "—"}</strong>
              {secondaryNumber && (
                <span className="ml-2 text-amber-800 font-mono text-[9px]">(Dialed Secondary: {secondaryNumber})</span>
              )}
            </div>
            <div><span className="font-semibold text-slate-600">Call Duration:</span> <strong className="text-slate-900 font-mono">{callDuration || "—"}</strong></div>
            <div><span className="font-semibold text-slate-600">Call Date:</span> <strong className="text-slate-900">{callDate || "—"}</strong> • <span className="font-semibold text-slate-600">Audit Date:</span> <strong className="text-slate-900">{auditDate || "—"}</strong></div>
            <div><span className="font-semibold text-slate-600">Quality Auditor:</span> <strong className="text-slate-900">{auditorName || "—"}</strong></div>
          </div>
        </div>

        {/* Result Capsule */}
        <div className="flex items-center justify-between border-2 border-slate-900 rounded-lg p-2.5 mb-2.5 bg-slate-50">
          <div>
            <div className="text-[9px] font-bold uppercase tracking-wider text-slate-600">Overall Quality Score</div>
            <div className="text-2xl font-black text-slate-900 font-mono leading-tight">
              {percentage}%
            </div>
            <div className="text-[10px] text-slate-700 mt-0.5">
              Awarded: <strong className="font-mono">{totalScore}</strong> of {totalPossible || (100 - naPoints)} Points • ({scoredApplicableCount} of {applicableParamsCount} parameters evaluated)
            </div>
          </div>
          <div className="text-right">
            <span className={`inline-block px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-wider border-2 ${
              hasFatalError 
                ? 'bg-red-100 border-red-600 text-red-900' 
                : pctNum >= 85 
                  ? 'bg-emerald-100 border-emerald-600 text-emerald-900' 
                  : pctNum >= 70 
                    ? 'bg-amber-100 border-amber-600 text-amber-900' 
                    : 'bg-red-100 border-red-600 text-red-900'
            }`}>
              {hasFatalError ? '🚨 FATAL BREACH (0.00%)' : pctNum >= 85 ? 'BENCHMARK MET' : pctNum >= 70 ? 'COACHING REQUIRED' : 'BELOW TARGET'}
            </span>
          </div>
        </div>

        {/* 11 Parameters Breakdown Table */}
        <div className="mb-2.5">
          <h3 className="text-[10px] font-bold uppercase tracking-wider text-slate-900 mb-1">Detailed Parameter Evaluation</h3>
          <table className="w-full text-left border-collapse text-[10px] border border-slate-300">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-bold uppercase">
                <th className="py-1 px-2 border-r border-slate-300 w-8 text-center">#</th>
                <th className="py-1 px-2 border-r border-slate-300">Evaluation Parameter</th>
                <th className="py-1 px-2 border-r border-slate-300 w-24">Category</th>
                <th className="py-1 px-2 border-r border-slate-300 w-12 text-center">Max</th>
                <th className="py-1 px-2 border-r border-slate-300 w-14 text-center">Awarded</th>
                <th className="py-1 px-2">Remarks / Feedback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300">
              {PARAMETERS.map((p, idx) => {
                const s = scores[p.id];
                const isFatalZero = p.fatal && s === 0;
                return (
                  <tr key={p.id} className={isFatalZero ? "bg-red-50" : ""}>
                    <td className="py-1 px-2 border-r border-slate-300 text-center font-mono">{idx + 1}</td>
                    <td className="py-1 px-2 border-r border-slate-300 font-semibold">
                      {p.label}
                      {p.fatal && <span className="ml-1 text-[9px] font-bold text-red-700">(Fatal)</span>}
                    </td>
                    <td className="py-1 px-2 border-r border-slate-300 text-slate-600 text-[9px]">
                      {p.fatal ? 'Fatal Compliance' : 'Core Parameter'}
                    </td>
                    <td className="py-1 px-2 border-r border-slate-300 text-center font-mono font-bold">{p.max}</td>
                    <td className="py-1 px-2 border-r border-slate-300 text-center font-mono font-bold">
                      {s === "NA" ? "N/A" : s !== undefined ? s : "—"}
                    </td>
                    <td className="py-1 px-2 text-slate-700 text-[9px]">
                      {paramFeedback[p.id] || (isFatalZero ? "🚨 Breached Fatal Compliance" : "—")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Missed Checkpoints & Summary Observations */}
        <div className="space-y-1.5 mb-2.5 text-[10px] border border-slate-300 rounded-lg p-2.5">
          <div>
            <strong className="text-slate-900 block font-bold mb-0.5">Missed Checklist Pointers:</strong>
            <p className="text-slate-700 font-mono text-[9px] leading-relaxed">
              {pointerMissed || "None recorded • All applicable checkpoints fulfilled."}
            </p>
          </div>
          <div className="pt-1.5 border-t border-slate-200">
            <strong className="text-slate-900 block font-bold mb-0.5">Auditor General Remarks & Coaching Directives:</strong>
            <p className="text-slate-700 text-[10px] leading-relaxed">
              {observation || "Call meets standard quality guidelines."}
            </p>
          </div>
        </div>

        {/* Sign-Off Block */}
        <div className="grid grid-cols-2 gap-6 pt-3 border-t-2 border-slate-900 text-[10px] mt-2 break-inside-avoid">
          <div>
            <div className="border-b border-slate-400 pb-8"></div>
            <div className="mt-1 font-bold text-slate-900">Evaluated By: {auditorName || "Designated QA Auditor"}</div>
            <div className="text-[9px] text-slate-600">Quality Assurance Department • Signature & Date</div>
          </div>
        </div>

      </div>

    </div>
  );
}
