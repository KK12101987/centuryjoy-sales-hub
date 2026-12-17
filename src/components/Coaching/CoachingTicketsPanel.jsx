import React, { useMemo, useState } from 'react';
import { useData } from '../../context/DataContext';
import { ROLES } from '../../utils/auth';
import { exportToCsv } from '../../utils/exportCsv';
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  GraduationCap,
  Lock,
  Search,
  Video,
  X
} from 'lucide-react';

const STATUS_BADGE = {
  Open: 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
  Scheduled: 'bg-cyan-100 text-cyan-800 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800',
  Acknowledged: 'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
  Closed: 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
};

const fmtIst = (iso) => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata',
    });
  } catch {
    return iso;
  }
};

export default function CoachingTicketsPanel({ title = 'Coaching Tickets & Audit Log', filterManager = '', filterTeam = '' }) {
  const {
    coachingLogs,
    currentUser,
    acceptCoachingTicket,
    signOffCoachingTicket,
    closeCoachingTicket,
  } = useData();

  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [acceptModalTicket, setAcceptModalTicket] = useState(null);
  const [gmeetLink, setGmeetLink] = useState('');
  const [scheduledAt, setScheduledAt] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() + 30);
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(now).replace(' ', 'T');
  });
  const [busyId, setBusyId] = useState(null);
  const [bannerMsg, setBannerMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const isQaOrAdmin = currentUser && (currentUser.role === ROLES.ADMIN || currentUser.role === ROLES.AUDITOR);
  const isCaptain = currentUser?.role === ROLES.CAPTAIN;
  const isRm = currentUser?.role === ROLES.RM;
  const isAdmin = currentUser?.role === ROLES.ADMIN;

  const tickets = useMemo(() => {
    const mFilter = String(filterManager || '').trim().toLowerCase();
    const tFilter = String(filterTeam || '').trim().toLowerCase();
    return (coachingLogs || [])
      .filter((c) => {
        if (mFilter && String(c.managerName || '').trim().toLowerCase() !== mFilter) return false;
        if (tFilter && String(c.teamName || '').trim().toLowerCase() !== tFilter) return false;
        return true;
      })
      .map((c) => ({
        ...c,
        ticketId: c.ticketId || `CT-${String(c.id || '').slice(-5)}`,
        status: c.status === 'Completed' && !c.raisedAt ? 'Closed' : (c.status || 'Open'),
      }));
  }, [coachingLogs, filterManager, filterTeam]);

  const counts = useMemo(() => {
    return {
      All: tickets.length,
      Open: tickets.filter((t) => t.status === 'Open').length,
      Scheduled: tickets.filter((t) => t.status === 'Scheduled').length,
      Acknowledged: tickets.filter((t) => t.status === 'Acknowledged').length,
      Closed: tickets.filter((t) => t.status === 'Closed').length,
    };
  }, [tickets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (q) {
        const hay = `${t.ticketId} ${t.rmName} ${t.teamName} ${t.targetAuditor} ${t.raisedBy} ${t.focus}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, statusFilter, search]);

  const handleOpenAccept = (ticket) => {
    setAcceptModalTicket(ticket);
    setGmeetLink(ticket.gmeetLink || '');
    setErrorMsg('');
  };

  const handleAcceptSubmit = async (e) => {
    e.preventDefault();
    if (!acceptModalTicket) return;
    setErrorMsg('');
    setBusyId(acceptModalTicket.ticketId);
    try {
      const res = await acceptCoachingTicket(acceptModalTicket.id || acceptModalTicket.ticketId, {
        gmeetLink: gmeetLink.trim(),
        scheduledAt,
      });
      setAcceptModalTicket(null);
      setGmeetLink('');
      setBannerMsg(
        res?.emailResult?.delivered
          ? `Ticket ${acceptModalTicket.ticketId} accepted & GMeet invite emailed to RM/Captain/Leadership.`
          : `Ticket ${acceptModalTicket.ticketId} scheduled with GMeet link!`
      );
      setTimeout(() => setBannerMsg(''), 5000);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to accept coaching ticket.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSignOff = async (ticket, signOffRole) => {
    setErrorMsg('');
    setBusyId(`${ticket.ticketId}-${signOffRole}`);
    try {
      const res = await signOffCoachingTicket(ticket.id || ticket.ticketId, signOffRole);
      setBannerMsg(
        res?.justCompletedAck
          ? `Coaching acknowledged for ${ticket.ticketId}! Automated completion email dispatched to Nabonita Roy (CC: Arpan Ghosh, Arindam Mitra, Manager & QA).`
          : `Sign-off recorded for ${ticket.ticketId}.`
      );
      setTimeout(() => setBannerMsg(''), 6000);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to record sign-off.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCloseTicket = async (ticket) => {
    setErrorMsg('');
    setBusyId(`${ticket.ticketId}-close`);
    try {
      await closeCoachingTicket(ticket.id || ticket.ticketId);
      setBannerMsg(`Ticket ${ticket.ticketId} closed and archived in the Coaching Log.`);
      setTimeout(() => setBannerMsg(''), 5000);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to close coaching ticket.');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const rows = filtered.map((t) => ({
      'Ticket ID': t.ticketId,
      'Status': t.status,
      'RM Name': t.rmName || '',
      'Team': t.teamName || '',
      'Captain': t.captainName || '',
      'Manager': t.managerName || '',
      'Subjected QA': t.targetAuditor || '',
      'Raised By': t.raisedBy || '',
      'Raised At (IST)': fmtIst(t.raisedAt || t.loggedAt),
      'Focus Area': t.focus || '',
      'Accepted By': t.acceptedBy || '',
      'Scheduled At': t.scheduledAt || '',
      'GMeet Link': t.gmeetLink || '',
      'RM Sign-Off': t.rmSignedOff ? `${t.rmSignedBy} (${fmtIst(t.rmSignedAt)})` : 'Pending',
      'Captain Sign-Off': t.requiresCaptainSignOff
        ? (t.captainSignedOff ? `${t.captainSignedBy} (${fmtIst(t.captainSignedAt)})` : 'Pending')
        : 'Not Required (No Active Captain)',
      'Closed By': t.closedBy ? `${t.closedBy} (${fmtIst(t.closedAt)})` : '—',
    }));
    exportToCsv(`coaching_tickets_log_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  return (
    <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-indigo-500" />
            <span>{title}</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            End-to-end QA Coaching workflow: Raise Ticket → QA Accept &amp; GMeet → RM/Captain Sign-Off → Close &amp; Log.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Coaching Log CSV</span>
        </button>
      </div>

      {bannerMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
          {bannerMsg}
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-800 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', 'Open', 'Scheduled', 'Acknowledged', 'Closed'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                statusFilter === st
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-400'
              }`}
            >
              {st} ({counts[st]})
            </button>
          ))}
        </div>
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ticket, RM, team, QA..."
            className="pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none"
          />
        </div>
      </div>

      {/* Ticket List */}
      {filtered.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          No coaching tickets found for the current filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => {
            const canRmSign = t.status === 'Scheduled' && !t.rmSignedOff && (isRm || isAdmin);
            const canCapSign = t.status === 'Scheduled' && t.requiresCaptainSignOff && !t.captainSignedOff && (isCaptain || isAdmin);
            const canAccept = t.status === 'Open' && isQaOrAdmin;
            const canClose = t.status === 'Acknowledged' && isQaOrAdmin;

            return (
              <div
                key={t.ticketId + (t.id || '')}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-indigo-600 dark:text-indigo-400">
                        #{t.ticketId}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${STATUS_BADGE[t.status] || STATUS_BADGE.Open}`}>
                        {t.status}
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">{t.rmName}</span>
                      <span className="text-xs text-slate-500">({t.teamName})</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      Raised by <strong className="text-slate-700 dark:text-slate-300">{t.raisedBy || t.supervisor || 'Supervisor'}</strong>
                      {' • '}Assigned QA: <strong className="text-slate-700 dark:text-slate-300">{t.targetAuditor || 'QA Team'}</strong>
                      {' • '}{fmtIst(t.raisedAt || t.loggedAt)}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    {canAccept && (
                      <button
                        type="button"
                        onClick={() => handleOpenAccept(t)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <Video className="w-3.5 h-3.5" />
                        <span>Accept &amp; Send GMeet</span>
                      </button>
                    )}
                    {canRmSign && (
                      <button
                        type="button"
                        disabled={busyId === `${t.ticketId}-rm`}
                        onClick={() => handleSignOff(t, 'rm')}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>RM Sign Off</span>
                      </button>
                    )}
                    {canCapSign && (
                      <button
                        type="button"
                        disabled={busyId === `${t.ticketId}-captain`}
                        onClick={() => handleSignOff(t, 'captain')}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Captain Sign Off</span>
                      </button>
                    )}
                    {canClose && (
                      <button
                        type="button"
                        disabled={busyId === `${t.ticketId}-close`}
                        onClick={() => handleCloseTicket(t)}
                        className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:opacity-90 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Close Ticket</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Focus & Notes */}
                <div className="text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-950/60 p-2.5 rounded-lg border border-slate-200/80 dark:border-slate-800">
                  <div><span className="font-semibold text-slate-500">Focus:</span> {t.focus || '—'}</div>
                  {t.notes && <div className="mt-1"><span className="font-semibold text-slate-500">Notes:</span> {t.notes}</div>}
                </div>

                {/* GMeet & Sign-off Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-md border font-semibold ${t.rmSignedOff ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800' : 'bg-white text-slate-500 border-slate-200 dark:bg-slate-900 dark:border-slate-800'}`}>
                      {t.rmSignedOff ? `✓ RM Signed (${t.rmSignedBy})` : 'RM Sign-Off: Pending'}
                    </span>
                    {t.requiresCaptainSignOff ? (
                      <span className={`px-2 py-0.5 rounded-md border font-semibold ${t.captainSignedOff ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800' : 'bg-white text-slate-500 border-slate-200 dark:bg-slate-900 dark:border-slate-800'}`}>
                        {t.captainSignedOff ? `✓ Captain Signed (${t.captainSignedBy})` : 'Captain Sign-Off: Pending'}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md border bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700">
                        Captain Sign-Off: Not Required (No Active Captain)
                      </span>
                    )}
                    {t.closedBy && (
                      <span className="px-2 py-0.5 rounded-md border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 font-semibold">
                        Closed by {t.closedBy}
                      </span>
                    )}
                  </div>

                  {t.gmeetLink && (
                    <a
                      href={t.gmeetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 font-bold hover:underline"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>Join GMeet ({t.scheduledAt || t.date})</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Accept & Schedule GMeet Modal */}
      {acceptModalTicket && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0e1320] border border-slate-200 dark:border-slate-800 rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Video className="w-4 h-4 text-emerald-500" />
                <span>Accept &amp; Schedule GMeet — #{acceptModalTicket.ticketId}</span>
              </h4>
              <button
                type="button"
                onClick={() => setAcceptModalTicket(null)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAcceptSubmit} className="space-y-3 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div><strong>RM:</strong> {acceptModalTicket.rmName} ({acceptModalTicket.teamName})</div>
                <div className="mt-0.5 text-slate-500"><strong>Focus:</strong> {acceptModalTicket.focus}</div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">Google Meet Link *</label>
                  <button
                    type="button"
                    onClick={() => window.open('https://meet.google.com/new', '_blank', 'noopener,noreferrer')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold hover:bg-emerald-200 cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Generate GMeet Link</span>
                  </button>
                </div>
                <input
                  type="url"
                  required
                  value={gmeetLink}
                  onChange={(e) => setGmeetLink(e.target.value)}
                  placeholder="https://meet.google.com/xxx-xxxx-xxx"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Scheduled Date &amp; Time (IST)
                </label>
                <input
                  type="datetime-local"
                  required
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-white focus:outline-none"
                />
              </div>

              {errorMsg && (
                <div className="text-rose-600 dark:text-rose-400 font-semibold">{errorMsg}</div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAcceptModalTicket(null)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyId === acceptModalTicket.ticketId}
                  className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {busyId === acceptModalTicket.ticketId ? 'Scheduling...' : 'Accept & Send Meet Invite'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
