// Shared pure helpers for RM Telephony calculations and multi-day cumulative APR support.

export function countWorkingDays(startIso, endIso) {
  if (!startIso || !endIso) return 1;
  const s = new Date(`${startIso}T00:00:00Z`);
  const e = new Date(`${endIso}T00:00:00Z`);
  if (isNaN(s.getTime()) || isNaN(e.getTime()) || e < s) return 1;
  let count = 0;
  for (let d = new Date(s); d <= e; d.setUTCDate(d.getUTCDate() + 1)) {
    if (d.getUTCDay() !== 0) count++; // Exclude Sundays
  }
  return Math.max(1, count);
}

/**
 * Aggregate telephony records into summary metrics.
 * Supports single-day rows (days=1) and multi-day cumulative rows (isCumulative / days > 1).
 * When attendanceByRmDate is provided (Map of `${normRm}__${date}` -> { isCallingDay, status }),
 * calling-day rows marked Out Of Office / Absent / Leave / WeeklyOff are excluded from the
 * working-day denominator (`rd`/`vd`) if they have 0 calls, or tracked cleanly.
 */
export function aggregateTelephonyRows(rs, incx = false) {
  const a = { avg: true, n: 0, k: 0, nc: 0, h: 0, l: 0, i: 0, b: 0, bp: 0, bnp: 0, tp: 0, rd: 0, vd: 0 };
  const rm = new Set(), dd = new Set(), dv = new Set();

  for (const r of rs) {
    const n = r.n !== undefined ? r.n : (r.t || 0);
    const k = r.k !== undefined ? r.k : (r.conn || 0);
    const nc = r.nc !== undefined ? r.nc : Math.max(0, n - k);
    const h = r.h !== undefined ? r.h : (r.dur || 0);
    const rowDays = r.excludeNonCalling ? 0 : Math.max(1, Number(r.days) || 1);

    a.n += n;
    a.k += k;
    a.nc += nc;
    a.h += h;
    a.rd += rowDays;
    rm.add(r.r);
    dd.add(r.d);

    // Multi-day cumulative rows legitimately exceed 16h; never hide them behind single-day open-session guard.
    const isOpenSingleDay = Boolean(r.x) && !r.isCumulative && !(Number(r.days) > 1);
    if (isOpenSingleDay && !incx) continue;

    const l = r.l || 0;
    const i = r.i || 0;
    const b = r.b || 0;
    const bp = r.bp || 0;
    const bnp = r.bnp || 0;
    const tp = r.tp || 0;

    a.l += l;
    a.i += i;
    a.b += b;
    a.bp += bp;
    a.bnp += bnp;
    a.tp += tp;
    a.vd += rowDays;
    dv.add(r.d);
  }

  a.rms = rm.size;
  a.nd = dd.size;
  a.nv = dv.size;
  return a;
}
