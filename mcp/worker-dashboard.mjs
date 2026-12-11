// AxisFlow MCP v1.0.0-rc.11 single-file dashboard deployment.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.SStateMonitorEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const C = Object.freeze({
    BB_PERIOD: 20,
    CCI_LENGTH: 20,
    CCI_SMOOTHING_LENGTH: 14,
    MIDLINE_RISING_SLOPE_PCT_PER_DAY: 0.12,
    MIDLINE_FLAT_FLOOR_PCT_PER_DAY: -0.25,
    MIDLINE_FLATTENING_MAX_FALL_PCT_PER_DAY: -0.65,
    MIDLINE_FLATTENING_IMPROVEMENT_MIN: 0.12,
    MIDLINE_NEAR_BANDPOS_DISTANCE: 0.18,
    MIDLINE_SWEET_UPPER_BANDPOS: 0.68,
    S1_ACTIVE_MAX_BANDPOS: 0.75,
    S2_ACTIVE_MAX_BANDPOS: 0.78,
    S3_ACTIVE_MAX_BANDPOS: 0.75,
    S2_BREAKDOWN_FLOOR_BANDPOS: 0.38,
    S2_FIRST_WAVE_PEAK_MIN_BANDPOS: 0.62,
    BASE_BRIDGE_MIN_BANDPOS_LIFT: 0.08,
    FIB_CUP_RIGHT_MAX: 0.618,
    FIB_W_RIGHT_MIN: 1.0,
    FIB_W_RIGHT_MAX: 1.236,
    FIB_W_GENERATION_MAX: 1.236,
    STRUCT_UPPER_ZONE_BANDPOS: 0.58,
    STRUCT_LOWER_ZONE_BANDPOS: 0.42,
    PURPLE2_RULE_VERSION: 'DP2-v11-state-scoped-30d',
    ENGINE_VERSION: 'monitor-live-v0.3.06'
  });

  function num(v, d = 0) {
    const n = Number(v);
    return Number.isFinite(n) ? n : Number(d);
  }
  function finite(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  function round(v, n = 6) {
    const x = Number(v);
    if (!Number.isFinite(x)) return null;
    const p = 10 ** n;
    return Math.round((x + Number.EPSILON) * p) / p;
  }
  function clampIndex(i, len) { return Math.max(0, Math.min(len - 1, Number(i) || 0)); }
  function fmtDate(ms) {
    const d = new Date(Number(ms));
    if (!Number.isFinite(d.getTime())) return '';
    return `${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')}`;
  }

  function normalizeKlines(rows) {
    const out = (Array.isArray(rows) ? rows : []).map(row => ({
      time: Number(row.time),
      open: num(row.open), high: num(row.high), low: num(row.low), close: num(row.close), volume: num(row.volume)
    })).filter(x => Number.isFinite(x.time) && x.open > 0 && x.high > 0 && x.low > 0 && x.close > 0);
    out.sort((a, b) => a.time - b.time);
    return out;
  }

  function calculateHeikinAshi(rows) {
    const data = normalizeKlines(rows);
    const out = [];
    let prevOpen = null, prevClose = null;
    data.forEach((c, i) => {
      const hc = (c.open + c.high + c.low + c.close) / 4;
      const ho = i === 0 ? (c.open + c.close) / 2 : (prevOpen + prevClose) / 2;
      const item = { time: c.time, open: ho, high: Math.max(c.high, ho, hc), low: Math.min(c.low, ho, hc), close: hc };
      out.push(item); prevOpen = ho; prevClose = hc;
    });
    return out;
  }

  function rollingBollinger(rows, period = C.BB_PERIOD) {
    const data = normalizeKlines(rows);
    const out = new Array(data.length).fill(null).map(() => ({ mid: null, upper: null, lower: null }));
    for (let i = period - 1; i < data.length; i++) {
      const xs = data.slice(i - period + 1, i + 1).map(x => x.close);
      const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
      const variance = xs.reduce((s, x) => s + ((x - mean) ** 2), 0) / xs.length;
      const sd = Math.sqrt(variance);
      out[i] = { mid: mean, upper: mean + 2 * sd, lower: mean - 2 * sd };
    }
    return out;
  }

  function calculateCciSma(rows, length = C.CCI_LENGTH, smoothingLength = C.CCI_SMOOTHING_LENGTH) {
    const data = normalizeKlines(rows);
    const tp = data.map(x => (x.high + x.low + x.close) / 3);
    const cci = new Array(data.length).fill(null);
    for (let i = length - 1; i < data.length; i++) {
      const xs = tp.slice(i - length + 1, i + 1);
      const mean = xs.reduce((a, b) => a + b, 0) / length;
      const dev = xs.reduce((s, x) => s + Math.abs(x - mean), 0) / length;
      if (dev > 0) cci[i] = (tp[i] - mean) / (0.015 * dev);
    }
    const sma = new Array(data.length).fill(null);
    for (let i = smoothingLength - 1; i < data.length; i++) {
      const xs = cci.slice(i - smoothingLength + 1, i + 1);
      if (xs.every(Number.isFinite)) sma[i] = xs.reduce((a, b) => a + b, 0) / smoothingLength;
    }
    return data.map((x, i) => {
      const cur = sma[i], prev = i > 0 ? sma[i - 1] : null;
      const color = !Number.isFinite(cur) || !Number.isFinite(prev) ? 'gray' : cur > prev ? 'yellow' : cur < prev ? 'purple' : 'gray';
      return { time: x.time, cci: cci[i], smoothing_ma: cur, smoothing_color: color };
    });
  }

  function buildChart30d(rows, includeCci = true) {
    const raw = normalizeKlines(rows);
    if (!raw.length) return [];
    const ha = calculateHeikinAshi(raw);
    const bb = rollingBollinger(raw);
    const cci = includeCci ? calculateCciSma(raw) : [];
    const start = Math.max(0, raw.length - 30);
    const out = [];
    for (let i = start; i < raw.length; i++) {
      const h = ha[i], b = bb[i] || {}, r = raw[i], cc = cci[i] || {};
      if (!Number.isFinite(b.mid) || !Number.isFinite(b.upper) || !Number.isFinite(b.lower)) continue;
      const pct = Math.abs(b.mid) > 1e-18 ? (h.close - b.mid) / b.mid * 100 : 0;
      const width = Math.abs(b.mid) > 1e-18 ? (b.upper - b.lower) / Math.abs(b.mid) * 100 : 0;
      const pos = Math.abs(b.upper - b.lower) > 1e-18 ? (h.close - b.lower) / (b.upper - b.lower) : 0.5;
      out.push({
        index: out.length, date: fmtDate(r.time),
        ha_open: h.open, ha_close: h.close, ha_color: h.close > h.open ? 'yellow' : h.close < h.open ? 'purple' : 'flat',
        bb_upper: b.upper, bb_midline: b.mid, bb_lower: b.lower,
        ha_vs_midline_pct: pct, band_width_pct: width, ha_band_position: pos,
        real_open: r.open, real_high: r.high, real_low: r.low, real_close: r.close,
        ...(includeCci ? {cci: cc.cci, cci_smoothing_ma: cc.smoothing_ma, cci_smoothing_color: cc.smoothing_color} : {})
      });
    }
    return out;
  }

  function opportunityPoints(record) {
    const existing = record?.chart_30d || record?.chart_20d || [];
    return existing.slice(-30).map((p, idx) => ({
      index: idx, date: String(p?.date ?? idx), open: num(p?.ha_open), close: num(p?.ha_close), color: String(p?.ha_color || 'unknown'),
      pct: num(p?.ha_vs_midline_pct), mid: num(p?.bb_midline), upper: num(p?.bb_upper), lower: num(p?.bb_lower), width: num(p?.band_width_pct),
      band_pos: num(p?.ha_band_position, 0.5), real_open: finite(p?.real_open), real_high: finite(p?.real_high), real_low: finite(p?.real_low), real_close: finite(p?.real_close)
    }));
  }

  function slopePctPerDay(values) {
    const vals = values.map(v => num(v));
    if (vals.length < 2) return 0;
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    if (Math.abs(mean) < 1e-18) return 0;
    const n = vals.length, xm = (n - 1) / 2;
    let den = 0, top = 0;
    for (let i = 0; i < n; i++) { den += (i - xm) ** 2; top += (i - xm) * (vals[i] - mean); }
    return den > 0 ? (top / den) / Math.abs(mean) * 100 : 0;
  }

  function midlineRegime(points) {
    const mids = points.map(p => num(p.mid));
    const recent = mids.slice(-5), previous = mids.length >= 10 ? mids.slice(-10, -5) : mids.slice(0, -5);
    const recentSlope = slopePctPerDay(recent);
    const prevSlope = previous.length >= 2 ? slopePctPerDay(previous) : recentSlope;
    const improvement = recentSlope - prevSlope;
    let state, symbol, label;
    if (recentSlope >= C.MIDLINE_RISING_SLOPE_PCT_PER_DAY) [state, symbol, label] = ['rising', '↑', '上斜'];
    else if (recentSlope > C.MIDLINE_FLAT_FLOOR_PCT_PER_DAY) [state, symbol, label] = ['flat', '→', '平緩'];
    else if (recentSlope >= C.MIDLINE_FLATTENING_MAX_FALL_PCT_PER_DAY && improvement >= C.MIDLINE_FLATTENING_IMPROVEMENT_MIN) [state, symbol, label] = ['flattening', '↘', '下降走平中'];
    else [state, symbol, label] = ['falling', '↓', '下斜'];
    return { state, symbol, label, recent_5d_slope_pct_per_day: round(recentSlope), previous_5d_slope_pct_per_day: round(prevSlope), slope_improvement_pct_per_day: round(improvement), long_friendly: ['rising','flat','flattening'].includes(state) };
  }

  function runStart(points, endIdx) {
    if (!points.length || endIdx < 0) return 0;
    const color = points[endIdx]?.color; let i = endIdx;
    while (i > 0 && points[i - 1]?.color === color) i--;
    return i;
  }
  function nearMidline(point) { return Math.abs(num(point?.band_pos, 0.5) - 0.5) <= C.MIDLINE_NEAR_BANDPOS_DISTANCE; }

  function purpleRuns(points) {
    const runs = []; let i = 0, runId = 0;
    while (i < points.length) {
      if (points[i]?.color !== 'purple') { i++; continue; }
      const start = i; while (i + 1 < points.length && points[i + 1]?.color === 'purple') i++;
      const end = i; let lowIdx = start;
      for (let j = start + 1; j <= end; j++) if (num(points[j]?.close) < num(points[lowIdx]?.close)) lowIdx = j;
      const p2 = lowIdx > start && points[lowIdx - 1]?.color === 'purple' ? lowIdx - 1 : null;
      runs.push({ run_id: runId++, start, end, length: end - start + 1, low_idx: lowIdx, low_price: num(points[lowIdx]?.close), low_pct: num(points[lowIdx]?.pct), purple2_idx: p2, eligible_purple2: p2 !== null });
      i++;
    }
    return runs;
  }

  function activePurpleRunId(points, runs) {
    if (!runs.length) return null;
    const latest = points.length - 1;
    if (points[latest]?.color === 'purple') {
      for (let i = runs.length - 1; i >= 0; i--) if (runs[i].end === latest) return Number(runs[i].run_id);
    }
    if (points[latest]?.color === 'yellow') {
      const ys = runStart(points, latest);
      for (let i = runs.length - 1; i >= 0; i--) if (runs[i].end < ys) return Number(runs[i].run_id);
    }
    return Number(runs[runs.length - 1].run_id);
  }

  function pointRef(points, idx) {
    if (idx === null || idx === undefined || idx < 0 || idx >= points.length) return null;
    const p = points[idx];
    return { date: p?.date, index: Number(idx), ha_price: round(p?.close, 10), pct_vs_midline: round(p?.pct, 6), band_position: round(p?.band_pos, 6) };
  }

  function runRealLow(points, run) {
    const xs = [];
    for (let i = Number(run?.start || 0); i <= Number(run?.end ?? -1); i++) { const x = finite(points[i]?.real_low); if (x !== null) xs.push(x); }
    return xs.length ? Math.min(...xs) : null;
  }

  function bridgeMetrics(points, leftRun, rightRun) {
    const indices = []; for (let i = Number(leftRun?.low_idx || 0) + 1; i < Number(rightRun?.start || 0); i++) indices.push(i);
    const yellow = indices.filter(i => points[i]?.color === 'yellow');
    let bridgeHighIdx = null;
    yellow.forEach(i => { if (bridgeHighIdx === null || num(points[i]?.close) > num(points[bridgeHighIdx]?.close)) bridgeHighIdx = i; });
    const bridgeHigh = bridgeHighIdx === null ? null : num(points[bridgeHighIdx]?.close);
    let realHigh = null, realHighIdx = null;
    indices.forEach(i => { const x = finite(points[i]?.real_high); if (x !== null && (realHigh === null || x > realHigh)) { realHigh = x; realHighIdx = i; } });
    const lp2i = leftRun?.purple2_idx;
    const lp2 = lp2i === null || lp2i === undefined ? null : num(points[Number(lp2i)]?.close);
    const beats = bridgeHigh !== null && lp2 !== null && bridgeHigh >= lp2;
    return { yellow_indices: yellow, yellow_days: yellow.length, bridge_high_idx: bridgeHighIdx, bridge_high: bridgeHigh, real_bridge_high_idx: realHighIdx, real_bridge_high: realHigh, bridge_beats_left_purple2: beats, bridge_qualified: Boolean(yellow.length && beats) };
  }

  function pairFibMetrics(points, leftRun, rightRun, bridge) {
    const leftLow = num(leftRun?.low_price), rightLow = num(rightRun?.low_price), bh = finite(bridge?.bridge_high);
    let haFib = null; if (bh !== null && bh > leftLow + 1e-18) haFib = (bh - rightLow) / (bh - leftLow);
    const lrl = runRealLow(points, leftRun), rrl = runRealLow(points, rightRun), rbh = finite(bridge?.real_bridge_high);
    let realFib = null; if (lrl !== null && rrl !== null && rbh !== null && rbh > lrl + 1e-18) realFib = (rbh - rrl) / (rbh - lrl);
    const avail = [haFib, realFib].filter(Number.isFinite);
    return { ha_fib_retracement: haFib, real_kline_fib_retracement: realFib, structural_extension_ratio: avail.length ? Math.max(...avail) : null, left_real_low: lrl, right_real_low: rrl };
  }

  function fibRoleZone(v) {
    if (!Number.isFinite(v)) return 'unavailable';
    if (v < 0) return 'above_swing_high';
    if (v <= C.FIB_CUP_RIGHT_MAX) return 'higher_low_R_0_0_618';
    if (v < C.FIB_W_RIGHT_MIN) return 'middle_0_618_1_0_new_L';
    if (v <= C.FIB_W_RIGHT_MAX) return 'W_R_1_0_1_236';
    return 'generation_break_gt_1_236';
  }

  function upwardMidlineGenerationReset(points, leftRun, rightRun, bridge) {
    const li = Number(leftRun?.low_idx || 0), ri = Number(rightRun?.low_idx || 0), bhi = bridge?.bridge_high_idx;
    if (bhi === null || bhi === undefined) return false;
    const lbp = num(points[li]?.band_pos, 0.5), rbp = num(points[ri]?.band_pos, 0.5), hbp = num(points[Number(bhi)]?.band_pos, 0.5);
    return lbp < 0.5 && hbp >= C.STRUCT_UPPER_ZONE_BANDPOS && rbp >= 0.5 && Boolean(bridge?.bridge_qualified);
  }

  function dynamicPurpleStructure(points) {
    let runs = purpleRuns(points);
    const activeId = activePurpleRunId(points, runs);
    if (!runs.length || activeId === null) return { engine_rule:C.PURPLE2_RULE_VERSION, active_purple2:null, anchor_side:null, anchor_reason:'no_purple_run', anchor_source:'none', fib_retracement:null, self_audit:{integrity_ok:true,violations:[]} };
    let activeRun = runs.find(r => Number(r.run_id) === Number(activeId)) || runs[runs.length - 1];
    const activeIdx = Number(activeRun.run_id);
    runs = runs.filter(r => Number(r.run_id) <= activeIdx);
    const purpleIdx = points.map((p,i)=>p?.color==='purple'?i:null).filter(i=>i!==null);
    let structuralLowIdx = null;
    purpleIdx.forEach(i => { if (structuralLowIdx === null || num(points[i]?.close) < num(points[structuralLowIdx]?.close)) structuralLowIdx = i; });

    function buildP2(chosen, quality) {
      if (!chosen || chosen.purple2_idx === null || chosen.purple2_idx === undefined) return null;
      const p2 = pointRef(points, Number(chosen.purple2_idx));
      if (p2) Object.assign(p2,{reference_quality:quality,purple_run_length:Number(chosen.length||0),anchor_run_id:Number(chosen.run_id??-1)});
      return p2;
    }

    const eligible = runs.filter(r => r.eligible_purple2);
    if (!eligible.length) return { engine_rule:C.PURPLE2_RULE_VERSION, structural_low:pointRef(points,structuralLowIdx), active_swing_low:pointRef(points,Number(activeRun.low_idx||0)), active_purple2:null, anchor_side:null, anchor_source:'none', anchor_reason:'no_v_has_own_purple2', fib_retracement:null, self_audit:{integrity_ok:true,violations:[]} };

    let anchor = eligible[0], anchorSide='L', anchorReason='first_valid_v_is_left', relation='single_left_v';
    let lastBridge=null,lastFib=null; const generationResets=[], pairHistory=[];
    for (const curr of eligible.slice(1)) {
      const pairLeftRunId=Number(anchor.run_id??-1);
      const bridge=bridgeMetrics(points,anchor,curr), fibm=pairFibMetrics(points,anchor,curr,bridge);
      const leftBp=num(points[Number(anchor.low_idx||0)]?.band_pos,0.5), rightBp=num(points[Number(curr.low_idx||0)]?.band_pos,0.5);
      const crossMidline = leftBp >= C.STRUCT_UPPER_ZONE_BANDPOS && rightBp <= C.STRUCT_LOWER_ZONE_BANDPOS;
      const extension=fibm.structural_extension_ratio, extensionBreak=Number.isFinite(extension)&&extension>C.FIB_W_GENERATION_MAX;
      const rightLow=num(curr.low_price), leftLow=num(anchor.low_price), haFib=fibm.ha_fib_retracement;
      let decision='keep_left';
      const upward=upwardMidlineGenerationReset(points,anchor,curr,bridge), zone=fibRoleZone(haFib);
      if (crossMidline) { anchor=curr;anchorSide='L';relation='new_generation_midline_break_down';anchorReason='downward_midline_generation_reset_as_new_left';decision='reset_L_midline_down';generationResets.push({run_id:Number(curr.run_id),reason:'midline_break_down'}); }
      else if (upward) { anchor=curr;anchorSide='L';relation='new_generation_midline_break_up';anchorReason='upward_midline_generation_reset_as_new_left';decision='reset_L_midline_up';generationResets.push({run_id:Number(curr.run_id),reason:'midline_break_up'}); }
      else if (extensionBreak) { anchor=curr;anchorSide='L';relation='new_generation_beyond_1_236';anchorReason='right_leg_beyond_1_236_reset_as_new_left';decision='reset_L_1.236';generationResets.push({run_id:Number(curr.run_id),reason:'fib_gt_1_236'}); }
      else if (!bridge.bridge_qualified) {
        if (rightLow < leftLow) { anchor=curr;anchorSide='L';relation='downtrend_continuation_new_left';anchorReason='bridge_failed_purple2_and_new_low_reset_left';decision='reset_L_failed_bridge'; }
        else { anchorSide='L';relation='unqualified_bridge_keep_left';anchorReason='bridge_did_not_beat_left_purple2_keep_left';decision='keep_L_failed_bridge'; }
      } else if (zone==='higher_low_R_0_0_618') { anchor=curr;anchorSide='R';relation='higher_low_right_v';anchorReason='valid_higher_low_right_v_fib_0_to_0_618';decision='use_R_higher_low_0.0_0.618'; }
      else if (zone==='W_R_1_0_1_236') { anchor=curr;anchorSide='R';relation='w_right_v_1_0_to_1_236';anchorReason='valid_w_right_v_fib_1_0_to_1_236';decision='use_R_W_1.0_1.236'; }
      else { anchor=curr;anchorSide='L';relation=zone;anchorReason=`fib_zone_${zone}_reset_as_new_left`;decision='reset_L_non_R_fib_zone'; }
      pairHistory.push({from_run_id:pairLeftRunId,candidate_run_id:Number(curr.run_id??-1),decision,upward_midline_generation_reset:Boolean(upward),fib_role_zone:zone,bridge_yellow_days:Number(bridge.yellow_days||0),bridge_beats_left_purple2:Boolean(bridge.bridge_beats_left_purple2),ha_fib_retracement:round(fibm.ha_fib_retracement,6),real_kline_fib_retracement:round(fibm.real_kline_fib_retracement,6),structural_extension_ratio:round(extension,6)});
      lastBridge=bridge;lastFib=fibm;
    }
    if (Number(activeRun.run_id??-1)!==Number(anchor.run_id??-1) && !activeRun.eligible_purple2) { anchorSide='L';relation='active_right_has_no_own_purple2';anchorReason='active_right_has_no_own_purple2_fallback_anchor'; }
    const p2=buildP2(anchor,'dynamic_purple2_v5'), activeIsAnchor=Number(anchor.run_id??-1)===Number(activeRun.run_id??-1);
    const violations=[];
    if (anchorSide==='R') {
      if (!anchor.eligible_purple2) violations.push('R_without_own_purple2');
      if (lastFib && Number.isFinite(lastFib.structural_extension_ratio) && lastFib.structural_extension_ratio>C.FIB_W_GENERATION_MAX) violations.push('R_beyond_1_236');
      if (lastBridge && !lastBridge.bridge_qualified) violations.push('R_without_qualified_bridge');
      const role=fibRoleZone(lastFib?lastFib.ha_fib_retracement:null); if (!['higher_low_R_0_0_618','W_R_1_0_1_236'].includes(role)) violations.push('R_outside_allowed_fib_windows');
    }
    if (violations.length) { anchorSide='L';relation='self_audit_forced_left';anchorReason='self_audit_violation_forced_left'; }
    const haFib=lastFib?.ha_fib_retracement ?? null, realFib=lastFib?.real_kline_fib_retracement ?? null, extension=lastFib?.structural_extension_ratio ?? null;
    return {
      engine_rule:C.PURPLE2_RULE_VERSION,structural_low:pointRef(points,structuralLowIdx),left_structural_v_low:pointRef(points,Number(eligible[0].low_idx||0)),active_swing_low:pointRef(points,Number(activeRun.low_idx||0)),anchor_low:pointRef(points,Number(anchor.low_idx||0)),active_purple2:p2,
      anchor_side:anchorSide,anchor_source:activeIsAnchor?'active_generation_anchor':'prior_generation_anchor',anchor_reason:anchorReason,active_right_run_id:Number(activeRun.run_id??-1),active_right_purple_count:Number(activeRun.length||0),active_right_has_own_purple2:Boolean(activeRun.eligible_purple2),low_relation:relation,
      fib_retracement:round(haFib,6),ha_fib_retracement:round(haFib,6),real_kline_fib_retracement:round(realFib,6),structural_extension_ratio:round(extension,6),fib_zone:fibRoleZone(haFib),bridge_yellow_days:lastBridge?Number(lastBridge.yellow_days||0):0,bridge_high_price:lastBridge?round(lastBridge.bridge_high,10):null,bridge_high_index:lastBridge?.bridge_high_idx??null,bridge_beats_left_purple2:Boolean(lastBridge?.bridge_beats_left_purple2),left_run_id:Number(eligible[0].run_id??-1),right_run_id:eligible.length>1?Number(activeRun.run_id??-1):null,generation_resets:generationResets,pair_history:pairHistory,self_audit:{integrity_ok:!violations.length,violations},all_purple_runs:runs.map(x=>({run_id:Number(x.run_id),start:Number(x.start),end:Number(x.end),length:Number(x.length),low:pointRef(points,Number(x.low_idx)),purple2:pointRef(points,x.purple2_idx),real_low:round(runRealLow(points,x),10)}))
    };
  }

  function belowMidlineBaseQuality(points) {
    if (!points.length) return {qualified:false,shape:'none',reason:'no_points'};
    const candidates=purpleRuns(points).filter(run=>{const i=Number(run.low_idx??run.start??0);return i>=0&&i<points.length&&num(points[i]?.band_pos,0.5)<0.5;});
    if (candidates.length<2) return {qualified:false,shape:'single_leg',reason:'only_one_below_midline_valley'};
    const active=candidates[candidates.length-1];
    for (let z=candidates.length-2;z>=0;z--) {
      const prev=candidates[z], bridgePoints=points.slice(Number(prev.end)+1,Number(active.start)), yellow=bridgePoints.filter(x=>x.color==='yellow');
      if (!yellow.length) continue;
      const li=Number(prev.low_idx),ri=Number(active.low_idx),leftLow=num(points[li]?.close),rightLow=num(points[ri]?.close);
      let highPoint=yellow[0];yellow.forEach(x=>{if(num(x.close)>num(highPoint.close)) highPoint=x;});
      const bridgeHigh=num(highPoint.close); if(bridgeHigh<=Math.max(leftLow,rightLow))continue;
      const den=bridgeHigh-leftLow;if(den<=1e-18)continue;const fib=(bridgeHigh-rightLow)/den;
      const leftBp=num(points[li]?.band_pos,0.5),rightBp=num(points[ri]?.band_pos,0.5),peak=Math.max(...yellow.map(x=>num(x.band_pos,0.5))),lift=peak-Math.min(leftBp,rightBp);
      if(lift<C.BASE_BRIDGE_MIN_BANDPOS_LIFT)continue;if(fib<0||fib>C.FIB_W_GENERATION_MAX)continue;
      const shape=fib<=0.618?'higher_low_or_cup':fib<1?'raised_or_deep_second_leg':fib<=1.08?'double_bottom':'w_slight_undercut';
      return {qualified:true,shape,reason:'multi_leg_bottom_structure',left_low:pointRef(points,li),right_low:pointRef(points,ri),bridge_high:pointRef(points,Number(highPoint.index||0)),bridge_yellow_days:yellow.length,bridge_lift_bandpos:round(lift,6),fib_retracement:round(fib,6),right_low_above_left:rightLow>leftLow};
    }
    return {qualified:false,shape:'single_leg',reason:'no_valid_second_leg'};
  }

  function colorRuns(points,color,endIdx=null){if(!points.length)return[];const last=endIdx===null?points.length-1:Math.min(Number(endIdx),points.length-1),runs=[];let i=0;while(i<=last){if(points[i]?.color!==color){i++;continue;}let j=i;while(j+1<=last&&points[j+1]?.color===color)j++;runs.push({start:i,end:j,length:j-i+1});i=j+1;}return runs;}
  function purple2FromRun(points,pStart,pEnd){pStart=Number(pStart);pEnd=Number(pEnd);if(pStart<0||pEnd<pStart||pEnd>=points.length)return{qualified:false,reason:'invalid_purple_run'};let low=pStart;for(let i=pStart+1;i<=pEnd;i++)if(num(points[i]?.close)<num(points[low]?.close))low=i;const p2i=low>pStart&&points[low-1]?.color==='purple'?low-1:null,p2=p2i===null?null:pointRef(points,p2i);if(p2)Object.assign(p2,{reference_quality:'state_scoped_purple2',purple_run_length:pEnd-pStart+1,anchor_run_id:-2});return{qualified:Boolean(p2),purple_start:pStart,purple_end:pEnd,purple_run_length:pEnd-pStart+1,purple_low_index:low,purple_low:pointRef(points,low),purple2:p2};}
  function yellowRunWave1Candidate(points,ys,ye){const run=points.slice(ys,ye+1);if(!run.length)return{qualified:false};const before=ys>0?num(points[ys-1]?.band_pos,0.5):0.5,minPos=Math.min(...run.map(p=>num(p.band_pos,0.5))),peak=Math.max(...run.map(p=>num(p.band_pos,0.5)));const origin=minPos<0.5||before<0.5,inferred=!origin&&run.length>=2&&peak>=0.85,cross=run.some(p=>num(p.band_pos,0.5)>=0.5),qualified=cross&&((origin&&peak>=C.S2_FIRST_WAVE_PEAK_MIN_BANDPOS)||inferred);return{qualified,yellow_start:ys,yellow_end:ye,yellow_days:run.length,originated_from_below:origin,inferred_visible_wave:inferred,before_yellow_band_position:round(before,6),yellow_min_band_position:round(minPos,6),peak_band_position:round(peak,6)};}
  function findWave1Before(points,beforeIdx){if(beforeIdx<0)return{qualified:false};const runs=colorRuns(points,'yellow',beforeIdx);for(let i=runs.length-1;i>=0;i--){const c=yellowRunWave1Candidate(points,runs[i].start,runs[i].end);if(c.qualified)return c;}return{qualified:false};}

  function wave2PullbackContext(points,yellowStart=null){
    if(!points.length)return{qualified:false};let pEnd,pStart,live;
    if(yellowStart===null){pEnd=points.length-1;if(points[pEnd]?.color!=='purple')return{qualified:false};pStart=runStart(points,pEnd);live=true;}
    else{pEnd=Number(yellowStart)-1;if(pEnd<0||points[pEnd]?.color!=='purple')return{qualified:false};pStart=runStart(points,pEnd);live=false;}
    const pctx=purple2FromRun(points,pStart,pEnd),wave1=findWave1Before(points,pStart-1);if(!wave1.qualified)return{...pctx,qualified:false,reason:'no_valid_first_wave_before_pullback'};
    const w1End=Number(wave1.yellow_end??-1),cycle=points.slice(w1End+1,pEnd+1),cycleMin=cycle.length?Math.min(...cycle.map(p=>num(p.band_pos,0.5))):0.5,purpleMin=Math.min(...points.slice(pStart,pEnd+1).map(p=>num(p.band_pos,0.5))),endPos=num(points[pEnd]?.band_pos,0.5);
    const intact=cycleMin>=C.S2_BREAKDOWN_FLOOR_BANDPOS,qualified=live?(intact&&endPos>=0.5&&endPos<=C.S2_ACTIVE_MAX_BANDPOS):(intact&&Number(pctx.purple_run_length||0)>=2);
    const phase=endPos>C.MIDLINE_SWEET_UPPER_BANDPOS?'early_upper_pullback':endPos>=0.5?'midline_retest_zone':'minor_midline_undercut';
    return{...pctx,qualified,generation_intact:intact,cycle_min_band_position:round(cycleMin,6),pullback_phase:phase,pullback_low_band_position:round(purpleMin,6),pullback_end_band_position:round(endPos,6),first_wave:wave1};
  }

  function yellowRunOriginBelowMidline(points,yellowStart){
    if(yellowStart<=0||points[yellowStart]?.color!=='yellow')return{qualified:false};const pEnd=yellowStart-1;if(points[pEnd]?.color!=='purple')return{qualified:false};const pStart=runStart(points,pEnd),prev=purple2FromRun(points,pStart,pEnd);let p2=prev.purple2,pstruct;
    if(!p2){pstruct=dynamicPurpleStructure(points.slice(0,yellowStart));p2=pstruct.active_purple2;}else pstruct={engine_rule:C.PURPLE2_RULE_VERSION,scope:'immediate_pre_yellow_purple_run',anchor_side:'LOCAL',active_purple2:p2};
    const base=belowMidlineBaseQuality(points.slice(0,yellowStart)),prevLow=Math.min(...points.slice(pStart,pEnd+1).map(p=>num(p.band_pos,0.5)));
    if(prevLow>=0.5)return{qualified:false,reason:'current_yellow_did_not_originate_from_below_midline',purple_structure:pstruct,purple2:p2,base_quality:base};
    if(!p2)return{qualified:false,reason:'no_purple2',purple_structure:pstruct,base_quality:base};
    const ref=num(p2.ha_price);let trigger=null,cross=null;
    for(let i=yellowStart;i<points.length;i++){if(points[i]?.color!=='yellow')break;const bp=num(points[i]?.band_pos,0.5);if(trigger===null&&num(points[i]?.close)>=ref)trigger=i;if(cross===null&&bp>=0.5)cross=i;}
    if(trigger===null||cross===null)return{qualified:false,reason:'yellow_run_has_not_completed_p2_and_midline_cross',purple_structure:pstruct,purple2:p2,base_quality:base,trigger_index:trigger,cross_index:cross};
    const prefix=points.slice(0,trigger+1),mid=prefix.length>=5?midlineRegime(prefix):midlineRegime(points),origin=['rising','flat','flattening'].includes(mid.state)||base.qualified?'S0.5':'S0';
    return{qualified:true,trigger_index:trigger,cross_index:cross,origin_state:origin,origin_midline:mid,base_quality:base,purple_structure:pstruct,purple2:p2};
  }

  function p2WithGap(points,p2){if(!p2||!points.length)return[p2,false,null,null];const latest=points[points.length-1],ref=num(p2.ha_price),refPct=num(p2.pct_vs_midline);const gap=Math.abs(ref)>1e-18?(num(latest.close)-ref)/Math.abs(ref)*100:null,gapRel=num(latest.pct)-refPct,passed=Number.isFinite(gap)&&gap>=0;return[{...p2,current_gap_price_pct:round(gap,6),current_gap_relative_points:round(gapRel,6),passed_by_actual_ha_price:passed,passed_by_midline_relative_pct:gapRel>=0},passed,gap,gapRel];}

  function buildLongOpportunity(record){
    const points=opportunityPoints(record);if(points.length<6)return{market_state_id:'OTHER',market_state_name:'資料不足',midline:{state:'unknown',symbol:'?',label:'未知'},current:{},structure_state:'30日幾何資料不足'};
    const latest=points[points.length-1],latestIdx=points.length-1,latestColor=String(latest.color||'unknown'),latestPos=num(latest.band_pos,0.5),latestPct=num(latest.pct),below=latestPos<0.5,mid=midlineRegime(points),currentStart=runStart(points,latestIdx),runLength=latestIdx-currentStart+1;
    let state='OTHER',name='其他｜略過',order=99,structure='目前不是快速機會',purple2=null,pstruct={},trigger=null,consumed=false;
    if(latestColor==='yellow'){
      const w=wave2PullbackContext(points,currentStart);if(w.qualified){let local=w.purple2;let pass;[local,pass]=p2WithGap(points,local);if(local){const ref=num(local.ha_price);for(let i=currentStart;i<=latestIdx;i++)if(points[i]?.color==='yellow'&&num(points[i]?.close)>=ref){trigger=i;break;}if(pass&&latestPos>=0.5){consumed=true;if(latestPos<=C.S3_ACTIVE_MAX_BANDPOS){state='S3';name='3浪啟動';order=0;structure='2浪回踩完成｜轉黃勝 Purple-2';purple2=local;pstruct={engine_rule:C.PURPLE2_RULE_VERSION,scope:'wave2_pullback_only',anchor_side:'S2',active_purple2:local,wave2_pullback:w};}else{structure='S3 已發動但已走到上軌側｜不追';purple2=local;}}else if(!pass&&latestPos>=0.5){consumed=true;state='S2';name='2浪回踩';order=2;structure='2浪已轉黃｜等待勝 Purple-2';purple2=local;pstruct={engine_rule:C.PURPLE2_RULE_VERSION,scope:'wave2_pullback_only',anchor_side:'S2',active_purple2:local,wave2_pullback:w};}}}
    }
    if(state==='OTHER'&&!consumed&&latestColor==='yellow'&&latestPos>=0.5){const origin=yellowRunOriginBelowMidline(points,currentStart);if(origin.qualified&&origin.cross_index!==null&&origin.cross_index!==undefined){if(latestPos<=C.S1_ACTIVE_MAX_BANDPOS){state='S1';name='1浪突破';order=2;structure=`${origin.origin_state||'S0'} → 黃階自然突破中軌`;[purple2]=p2WithGap(points,origin.purple2);pstruct={...(origin.purple_structure||{}),active_purple2:purple2,scope:'state0_origin_for_state1',origin_base_quality:origin.base_quality};trigger=origin.trigger_index;}else structure='1浪已離開中軌甜蜜區｜等待2浪';}}
    if(state==='OTHER'&&latestColor==='purple'){const w=wave2PullbackContext(points,null);if(w.qualified){state='S2';name='2浪回踩';order=2;structure='中軌上紫色回踩｜等待轉黃';pstruct={engine_rule:C.PURPLE2_RULE_VERSION,scope:'wave2_live_no_purple2_until_yellow',active_purple2:null,wave2_pullback:w};}}
    if(state==='OTHER'&&latestColor==='yellow'&&below){const prefix=points.slice(0,currentStart),ps=dynamicPurpleStructure(prefix);let dp2=ps.active_purple2,pass;[dp2,pass]=p2WithGap(points,dp2);if(dp2&&pass){const ref=num(dp2.ha_price),ri=Number(dp2.index||0);for(let i=Math.max(ri+1,currentStart);i<=latestIdx;i++)if(points[i]?.color==='yellow'&&num(points[i]?.close)>=ref){trigger=i;break;}if(trigger!==null){purple2=dp2;pstruct={...ps,active_purple2:dp2,scope:'below_midline_state0'};const base=belowMidlineBaseQuality(prefix);pstruct.base_quality=base;if(['rising','flat','flattening'].includes(mid.state)||base.qualified){state='S0.5';name='優質反轉';order=1;structure=base.qualified?'中軌下勝 Purple-2｜底部已有第二隻腳':'中軌下勝 Purple-2｜中軌平緩/改善';}else{state='S0';name='下殺反彈';order=3;structure='中軌下勝 Purple-2｜單邊紫下殺後反彈';}}}}
    if(purple2)[purple2]=p2WithGap(points,purple2);
    return{market_state_id:state,market_state_name:name,market_state_order:order,structure_state:structure,midline:mid,current:{ha_color:latestColor,ha_price:round(latest.close,10),ha_vs_midline_pct:round(latestPct),ha_band_position:round(latestPos),near_midline:nearMidline(latest),current_color_run_length:runLength},purple2_reference:purple2,purple_structure:pstruct,trigger_index:trigger};
  }

  // OTHER trend-extension overlay for the SState homepage / future 7D study.
  // Preserve the formal market_state_id and its historical probability cohort.
  // Band position = (HA close - BB lower) / (BB upper - BB lower), not a percent.
  const OTHER_EXTENSION_RULE = Object.freeze({ upper: 0.85, lower: 0.15, lookback: 3, minTouches: 2 });
  function classifyOtherExtension(chartRows, rawState='OTHER') {
    const state=String(rawState || 'OTHER').toUpperCase();
    const fallback={state, raw_state:state, matched:false, reason:'原始 S 狀態未分類為 OTHER'};
    if (state!=='OTHER') return fallback;
    const chart=Array.isArray(chartRows)?chartRows:[];
    if (chart.length<OTHER_EXTENSION_RULE.lookback) return {state:'OTHER',raw_state:state,matched:false,reason:'有效日線少於 3 根'};
    const last=chart.slice(-OTHER_EXTENSION_RULE.lookback);
    const points=last.map(row=>({
      pos:Number(row?.ha_band_position),
      haClose:Number(row?.ha_close),
      haColor:String(row?.ha_color||'').toLowerCase(),
      bandValid:Number.isFinite(Number(row?.bb_upper))&&Number.isFinite(Number(row?.bb_lower))&&Number(row.bb_upper)>Number(row.bb_lower)
    }));
    if(points.some(item=>!item.bandValid||!Number.isFinite(item.pos)||!Number.isFinite(item.haClose)||item.haClose<=0))
      return {state:'OTHER',raw_state:state,matched:false,reason:'布林帶/平均K 資料不足'};
    const latest=points[2];
    const upTouches=points.filter(item=>item.pos>=OTHER_EXTENSION_RULE.upper).length;
    const dnTouches=points.filter(item=>item.pos<=OTHER_EXTENSION_RULE.lower).length;
    // Require ongoing continuation, not a one-day spike near the rail.
    if(latest.haColor==='yellow'&&latest.pos>=OTHER_EXTENSION_RULE.upper&&upTouches>=2&&latest.haClose>points[0].haClose){
      return {state:'OTHER-UP',raw_state:state,matched:true,reason:`上軌延續｜近3日 ${upTouches} 日貼上軌`,band_position:latest.pos,rail_days:upTouches};
    }
    if(latest.haColor==='purple'&&latest.pos<=OTHER_EXTENSION_RULE.lower&&dnTouches>=2&&latest.haClose<points[0].haClose){
      return {state:'OTHER-DN',raw_state:state,matched:true,reason:`下軌延續｜近3日 ${dnTouches} 日貼下軌`,band_position:latest.pos,rail_days:dnTouches};
    }
    return {state:'OTHER',raw_state:state,matched:false,reason:'其他／盤整或尚未形成持續貼軌結構',band_position:latest.pos,rail_days:0};
  }

  function analyze(dailyRows, fourHRows=[]) {
    const daily=normalizeKlines(dailyRows);if(!daily.length)return null;const chart=buildChart30d(daily),opp=buildLongOpportunity({chart_30d:chart});const latest=daily[daily.length-1],ha=calculateHeikinAshi(daily),cci=calculateCciSma(daily),latestHa=ha[ha.length-1],latestCci=cci[cci.length-1]||{};
    return {price:latest.close,day_open:latest.open,day_change_pct:latest.open?((latest.close-latest.open)/latest.open*100):0,s_state:opp.market_state_id,midline:opp.midline,average_k:latestHa.close>latestHa.open?'yellow':latestHa.close<latestHa.open?'purple':'gray',cci_sma:latestCci.smoothing_color||'gray',cci:latestCci.cci,cci_sma_value:latestCci.smoothing_ma,chart_30d:chart,opportunity_long:opp};
  }

  function updateLiveCandle(rows, price, ts=Date.now(), interval='1D') {
    const data=normalizeKlines(rows).map(x=>({...x}));if(!data.length||!Number.isFinite(Number(price)))return data;const p=Number(price),bucket=interval==='4H'?4*3600000:86400000,start=Math.floor(Number(ts)/bucket)*bucket;
    let last=data[data.length-1];
    if(last.time<start){data.push({time:start,open:p,high:p,low:p,close:p,volume:0});}
    else{last.high=Math.max(last.high,p);last.low=Math.min(last.low,p);last.close=p;}
    return data;
  }

  return { constants:C,OTHER_EXTENSION_RULE,classifyOtherExtension,normalizeKlines,calculateHeikinAshi,rollingBollinger,calculateCciSma,buildChart30d,midlineRegime,buildLongOpportunity,analyze,updateLiveCandle };
});

;
/* AxisFlow shared daily projection and list indicator formulas (browser + MCP). */
(function(root){'use strict';
 const DAY=86400000,valid=n=>Number.isFinite(n)&&n>0,dayOf=t=>Math.floor(t/DAY)*DAY;
 const normalized=rows=>[...new Map((Array.isArray(rows)?rows:[]).filter(b=>Number.isFinite(b?.t)&&[b.o,b.h,b.l,b.c].every(valid)&&b.h>=Math.max(b.o,b.c)&&b.l<=Math.min(b.o,b.c)).map(b=>[b.t,{...b}])).values()].sort((a,b)=>a.t-b.t);
 function projectDaily(daily,bars4h,livePrice,nowTime=Date.now(),scannerDay=null){
   const days=normalized(daily),day=dayOf(nowTime);
   const four=normalized(bars4h).filter(b=>dayOf(b.t)===day&&b.t<=nowTime);
   const d=days.at(-1),existing=d&&dayOf(d.t)===day?d:null;
   const feed=scannerDay&&dayOf(scannerDay.day)===day&&
     [scannerDay.o,scannerDay.h,scannerDay.l,scannerDay.c].every(valid)&&
     scannerDay.h>=Math.max(scannerDay.o,scannerDay.c)&&scannerDay.l<=Math.min(scannerDay.o,scannerDay.c)?scannerDay:null;
   // Do not invent a daily OHLC candle from a close alone when no current-day
   // 1D, 4H or scanner OHLC exists; do not use yesterday as today's open.
   if(!existing&&!feed&&four[0]?.t!==day)return days;
   const first=four[0],last4=four.at(-1);
   const open=existing?.o??feed?.o??first?.o;
   const close=valid(livePrice)?livePrice:(last4?.c??feed?.c??existing?.c);
   if(!valid(open)||!valid(close))return days;
   const highs=[open,close,existing?.h,feed?.h,...four.map(b=>b.h)].filter(valid);
   const lows=[open,close,existing?.l,feed?.l,...four.map(b=>b.l)].filter(valid);
   const row={t:day,o:open,h:Math.max(...highs),l:Math.min(...lows),c:close,
     v:existing?.v??four.reduce((sum,b)=>sum+(Number(b.v)||0),0)};
   if(existing)days[days.length-1]=row;
   else if(!d||dayOf(d.t)<day)days.push(row);
   return days;
 }
 function dailyHA(days){
   if(days.length<26)return null;
   let po=null,pc=null,before=null,cur=null;
   const history=[];
   for(const b of days){const ho=po===null?(b.o+b.c)/2:(po+pc)/2,hc=(b.o+b.h+b.l+b.c)/4;before=cur;cur={color:hc>=ho?'黃':'紫',ho,hc,t:b.t};history.push(cur);po=ho;pc=hc;}
   // Keep the same complete, formed HA history as the list
   // and chart, including today's evolving candle. No independent API fetch.
   return cur?{...cur,priorColor:before?.color||'--',priorHc:before?.hc??null,priorT:before?.t??null,history}:null;
 }
 function dailyMidline(days){
   if(days.length<40)return null;
   const engine=root.SStateMonitorEngine;
   const rows=engine.normalizeKlines(days.map(x=>({time:x.t,open:x.o,high:x.h,low:x.l,close:x.c,volume:x.v||0})));
   const points=engine.rollingBollinger(rows).slice(-30).filter(b=>Number.isFinite(b.mid)).map(b=>({mid:b.mid}));
   return points.length>=6?engine.midlineRegime(points):null;
 }
 function fromExchange(rows){
   return normalized((Array.isArray(rows)?rows:[]).map(x=>{const r=Array.isArray(x)?{time:x[0],open:x[1],high:x[2],low:x[3],close:x[4],volume:x[5]}:x||{};let t=Number(r.time??r.t??r.ts);if(t>0&&t<1e12)t*=1000;return {t,o:Number(r.open??r.o),h:Number(r.high??r.h),l:Number(r.low??r.l),c:Number(r.close??r.c),v:Number(r.volume??r.v)||0};})).filter(x=>x.t>0&&x.t<=Date.now());
 }
 function todayRows(rows,now=Date.now()){return normalized(rows).filter(b=>dayOf(b.t)===dayOf(now)&&b.t<=now);}
 function hasToday(rows,now=Date.now()){return rows?.some(b=>b.t===dayOf(now))===true;}
 function indicators(days){
   const ha=dailyHA(days),midline=dailyMidline(days),rows=days.map(b=>({time:b.t,open:b.o,high:b.h,low:b.l,close:b.c,volume:b.v}));
   const bb=root.SStateMonitorEngine.rollingBollinger(rows).at(-1)||null;
   return {ha,midline,bb,ma3:days.length>=3?days.slice(-3).reduce((sum,b)=>sum+b.c,0)/3:null};
 }
 root.AxisFlowDaily=Object.freeze({projectDaily,dailyHA,dailyMidline,fromExchange,todayRows,hasToday,indicators,dayOf});
})(typeof window!=='undefined'?window:globalThis);

;
/* Daily MA3 structure: position, crossing, and independent MA3 direction. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.AxisFlowMA3=api;})(globalThis,function(){'use strict';
 const DAY=86400000,KEY='AxisFlow.ma3.friction.v1';
 const colors={'cross-up':'#ffd400','above-far':'#00e676','above-near':'#c8efc8','cross-down':'#b06cff','below-far':'#ff3030','below-near':'#ffc8de',contact:'#a0adb9',missing:'#526578'};
 const clampWidth=v=>v===null||v===undefined||v===''||!Number.isFinite(Number(v))?5:Math.max(5,Math.min(20,Math.round(Number(v))));
 function getWidth(){try{return clampWidth(localStorage.getItem(KEY));}catch{return 5;}}
 let width=getWidth();
 function setWidth(v){width=clampWidth(v);try{localStorage.setItem(KEY,String(width));}catch{}return width;}
 const sign=(a,b)=>Math.abs(a-b)<=16*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b))?0:a>b?1:-1;
 function points(days,engine,today=Math.floor(Date.now()/DAY)*DAY){
   if(!Array.isArray(days)||days.length<22||days.at(-1)?.t!==today)return null;
   const sample=days.slice(-22);
   if(sample.some((d,i)=>!Number.isFinite(d.c)||d.c<=0||!Number.isFinite(d.t)||(i>0&&d.t-sample[i-1].t!==DAY)))return null;
   const bb=engine.rollingBollinger(sample.map(d=>({time:d.t,open:d.o,high:d.h,low:d.l,close:d.c,volume:d.v||0})));
   if(bb.length!==22)return null;
   return [19,20,21].map(i=>({ma:(sample[i].c+sample[i-1].c+sample[i-2].c)/3,mid:bb[i].mid,half:bb[i].upper-bb[i].mid}));
 }
 const valid=p=>p&&[p.ma,p.mid,p.half].every(Number.isFinite)&&p.ma>0&&p.mid>0&&p.half>=0;
 const descriptions={
  'cross-up':['剛上穿','日 MA3 由日中軌下方或交界穿至上方。','多方初動候選；仍需中軌及平均K確認。'],
  'cross-down':['剛跌破','日 MA3 由日中軌上方或交界穿至下方。','偏空警訊。'],
  'above-up':['站上延續','MA3 在中軌上方、今日繼續上升。','多方延續，注意追價風險。'],
  'above-down':['高位轉弱','MA3 在中軌上方、今日向下。','留意修正，不是新的起漲訊號。'],
  'below-up':['下方回升中','MA3 在中軌下方、今日上升。','仍在回升，尚未確認突破。'],
  'below-down':['下方深處','MA3 在中軌下方、今日下降。','偏空，等待結構改善。'],
  'floor-test':['地板測試中','MA3 在中軌上方摩擦區並向下。','可能失守，先觀察。'],
  'floor-rebound':['地板回踩轉強','MA3 昨日位於上方摩擦區且先前下降，今日重新上升。','高RR做多候選，需確認實際進場、止損與目標。'],
  'floor-up':['地板附近上升','MA3 在中軌上方摩擦區並上升，尚無昨日回踩轉向證據。','觀察，不直接標記回踩成功。'],
  'ceiling-test':['天花板測試中','MA3 在中軌下方摩擦區並上升。','高RR做多觀察候選，尚未突破。'],
  'ceiling-reject':['天花板突破受阻','MA3 接近中軌後由上升轉為下降，仍在下方摩擦區。','留意反彈失敗。'],
  'ceiling-down':['天花板附近下降','MA3 在中軌下方摩擦區並下降，未確認反彈轉折。','觀察偏弱。'],
  'flat':['MA3 持平','今日 MA3 與昨日相等。','等待方向。'],
  'contact':['中軌接觸','MA3 與日中軌相等。','尚未明確穿越，等待方向確認。'],
  'missing':['等待日線','日線不足、日期不連續或今日資料尚未取得。','不產生交易訊號。']
 };
 function classify(pts,pct=width){pct=clampWidth(pct);const make=(kind,pattern,direction,side,extra={})=>({kind,pattern,direction,side,color:colors[kind],name:descriptions[pattern][0],description:descriptions[pattern][1],interpretation:descriptions[pattern][2],candidate:['floor-rebound','ceiling-test','cross-up'].includes(pattern)&&direction==='up',...extra});
   if(!Array.isArray(pts)||pts.length!==3||!pts.every(valid))return make('missing','missing','none',0);
   const [old,prev,cur]=pts,side=sign(cur.ma,cur.mid),prevSide=sign(prev.ma,prev.mid),oldSide=sign(old.ma,old.mid),lastSide=prevSide||oldSide,delta=sign(cur.ma,prev.ma),priorDelta=sign(prev.ma,old.ma),direction=delta>0?'up':delta<0?'down':'flat';
   const near=p=>Math.abs(p.ma-p.mid)<=p.half*pct/100+16*Number.EPSILON*Math.max(p.ma,p.mid);
   const friction=near(cur),rebound=side>0&&lastSide>0&&near(prev)&&priorDelta<0&&delta>0;
   const extra={ma:cur.ma,mid:cur.mid,half:cur.half,relative:cur.half>0?(cur.ma-cur.mid)/cur.half:null,width:pct};
   if(side===0)return make('contact','contact',direction,0,extra);
   if(side>0&&lastSide<0)return make('cross-up','cross-up',direction,1,extra);
   if(side<0&&lastSide>0)return make('cross-down','cross-down',direction,-1,extra);
   const kind=side>0?(friction||rebound?'above-near':'above-far'):(friction?'below-near':'below-far');
   let pattern=delta===0?'flat':kind==='above-near'?(rebound?'floor-rebound':delta<0?'floor-test':'floor-up'):kind==='below-near'?(delta>0?'ceiling-test':priorDelta>0?'ceiling-reject':'ceiling-down'):side>0?(delta>0?'above-up':'above-down'):(delta>0?'below-up':'below-down');
   return make(kind,pattern,direction,side,extra);
 }
 // The visual matrix is independent of the historical MA3/BB strategy.
 // Match chart4h.js: SMA of the last three actual daily closes, including today.
 // Four actual candles are needed to compare today's MA3 with its previous value.
 function priceBasis(days,today=Math.floor(Date.now()/DAY)*DAY){
   if(!Array.isArray(days)||days.length<4||days.at(-1)?.t!==today)return null;
   const tail=days.slice(-4);
   if(tail.some((d,i)=>!Number.isFinite(d.t)||!Number.isFinite(d.c)||d.c<=0||(i&&d.t<=tail[i-1].t)))return null;
   const [a,b,c]=tail;return {day:today,prev2:b.c,prev1:c.c,previousMA:(a.c+b.c+c.c)/3};
 }
 function classifyPrice(basis,price){
   const missing={mode:'price',kind:'missing',pattern:'missing',direction:'none',side:0,color:colors.missing,name:'等待資料',description:'現價或日 MA3 資料不足。',interpretation:'暫不判斷方向。'};
   if(!basis||![basis.prev2,basis.prev1,basis.previousMA,price].every(v=>Number.isFinite(v)&&v>0))return missing;
   const ma=(basis.prev2+basis.prev1+price)/3,previousMA=basis.previousMA;
   const side=sign(price,ma),delta=sign(ma,previousMA),direction=delta>0?'up':delta<0?'down':'flat';
   const name=side===0?'等待方向':side>0?(delta>0?'上漲趨勢':delta<0?'有跌破可能':'等待方向'):(delta>0?'有突破可能':delta<0?'下跌趨勢':'等待方向');
   const meaning=side===0?'等待方向：現價與 MA3 接觸，尚未明確站上或跌破。':side>0?(delta>0?'上漲趨勢，多方較強。':delta<0?'有跌破可能，留意 MA3 支撐。':'等待方向，現價仍在 MA3 上方。'):(delta>0?'有突破可能，留意是否站回 MA3。':delta<0?'下跌趨勢，空方較強。':'等待方向，現價仍在 MA3 下方。');
   const kind=side===0?'contact':(side>0?'above-':'below-')+direction;
   const gapPct=ma>0?(price/ma-1)*100:null;
   return {mode:'price',kind,pattern:kind,direction,side,color:side>0?'#92d050':side<0?'#ff0000':colors.contact,name,description:'現價：'+(side>0?'高於 MA3':side<0?'低於 MA3':'等於 MA3'),interpretation:'解讀：'+meaning,price,ma,previousMA,gapPct};
 }
 return {points,classify,priceBasis,classifyPrice,clampWidth,getWidth:()=>width,setWidth,KEY};
});

;

const __pionex_live=(()=>{
/**
 * Pionex-only quote snapshot for stateless MCP calls.
 * Uses the SAME SState /api/monitor/ws relay and Pionex TRADE topic as
 * MultiAssetLiquidityRadar/price-stream.js. No TradingView or other exchanges.
 * A call subscribes temporarily; Cloudflare MCP workers cannot read a browser's
 * existing WebSocket session. When a trade does not arrive during this call,
 * same-exchange Pionex tickers are the only fallback (clearly tagged REST).
 */
const symbolOk = s => /^[A-Z0-9]{1,35}_USDT_PERP$/.test(s);
const nowIso = () => new Date().toISOString();
const ms = t => {const n=Number(t);return Number.isFinite(n)&&n>0?(n<1e12?n*1000:n):null;};
function eventQuotes(msg,desired){
 if(String(msg?.topic||'').toUpperCase()!=='TRADE')return [];
 const data=Array.isArray(msg.data)?msg.data:msg.data&&typeof msg.data==='object'?[msg.data]:[];
 const out=[];
 for(const d of data){const symbol=String(d?.symbol||msg.symbol||'').toUpperCase(),price=Number(d?.price),at=ms(d?.timestamp??msg.timestamp);
   if(!desired.has(symbol)||!Number.isFinite(price)||price<=0||!at||at>Date.now()+60000||Date.now()-at>90000)continue;
   out.push({symbol,price,high:price,low:price,trade_at:new Date(at).toISOString(),fetched_at:nowIso(),source:'PIONEX_WEBSOCKET_TRADE',is_live_quote:true});
 }
 return out;
}
async function websocketQuotes(symbols,{relay,fetcher=fetch,waitMs=7500}={}){
 const wanted=[...new Set(symbols.map(x=>String(x).toUpperCase()).filter(symbolOk))];
 if(!wanted.length)return {quotes:new Map(),warnings:[]};
 const messages=[],quotes=new Map();let socket=null,settled=false,timer=null,paceTimer=null;
 try{
   const url=new URL('/api/monitor/ws',relay);
   const response=await fetcher(url.toString(),{headers:{Upgrade:'websocket'}});
   if(response.status!==101||!response.webSocket)throw Error('Pionex WS relay upgrade unavailable ('+response.status+')');
   socket=response.webSocket;socket.accept();
   return await new Promise(resolve=>{
     const finish=(warning='')=>{if(settled)return;settled=true;clearTimeout(timer);clearInterval(paceTimer);try{socket.close(1000,'snapshot complete')}catch(_){}resolve({quotes,warnings:warning?[warning]:[]});};
     const queue=[...wanted];
     const subscribe=()=>{
       if(!queue.length){clearInterval(paceTimer);paceTimer=null;return;}
       try{socket.send(JSON.stringify({op:'SUBSCRIBE',topic:'TRADE',symbol:queue.shift()}));}
       catch(e){finish('Pionex WS subscribe: '+String(e?.message||e));}
     };
     socket.addEventListener('message',event=>{
       let raw;try{raw=typeof event.data==='string'?JSON.parse(event.data):JSON.parse(String(event.data));}catch{return;}
       const parts=Array.isArray(raw)?raw:[raw];
       for(const msg of parts){
         if(String(msg?.op||'').toUpperCase()==='PING')continue; // Relay answers PIONEX upstream PING.
         if(['ERROR','SUBSCRIBE_ERROR'].includes(String(msg?.op||'').toUpperCase())){messages.push('Pionex WS '+String(msg.symbol||'')+': '+String(msg.message||msg.error||'subscription error'));continue;}
         for(const row of eventQuotes(msg,new Set(wanted))){const prior=quotes.get(row.symbol);if(!prior){quotes.set(row.symbol,row);continue;}const pt=Date.parse(prior.trade_at),rt=Date.parse(row.trade_at);const latest=rt>=pt?row:prior;const sameDay=Math.floor(pt/86400000)===Math.floor(rt/86400000);quotes.set(row.symbol,sameDay?{...latest,high:Math.max(prior.high,row.high),low:Math.min(prior.low,row.low)}:latest);}
       }
       if(quotes.size===wanted.length)finish(messages.join(' | '));
     });
     socket.addEventListener('close',()=>finish('Pionex WS closed before full snapshot'));
     socket.addEventListener('error',()=>finish('Pionex WS connection error'));
     subscribe();
     if(queue.length)paceTimer=setInterval(subscribe,320); // <= 4 client messages/sec
     timer=setTimeout(()=>finish(messages.join(' | ') || `Pionex WS window elapsed; trades for ${quotes.size}/${wanted.length} symbols`),Math.max(1500,Math.min(14000,Math.max(waitMs,wanted.length*340+1800))));
   });
 }catch(e){try{socket?.close()}catch(_){}return {quotes,warnings:['Pionex WebSocket unavailable: '+String(e?.message||e)]};}
}
async function officialTickerQuotes(symbols,{relay,fetchJson}={}){
 const wanted=new Set(symbols),quotes=new Map(),warnings=[];
 if(!wanted.size)return {quotes,warnings};
 const endpoints=[new URL('/api/monitor/tickers?type=PERP',relay).toString(),'https://api.pionex.com/api/v1/market/tickers?type=PERP'];
 for(const url of endpoints){
  try{
    const data=await fetchJson(url);
    const rows=data?.tickers||data?.data?.tickers;
    if(!Array.isArray(rows))throw Error('no Pionex ticker array');
    const source=url.includes('/api/monitor/tickers')?'PIONEX_WORKER_TICKERS':'PIONEX_OFFICIAL_TICKERS';
    for(const row of rows){const symbol=String(row?.symbol||'').toUpperCase(),price=Number(row.price??row.close);if(!wanted.has(symbol)||!Number.isFinite(price)||price<=0)continue;
      const t=ms(row.time)||Date.parse(data.fetched_at||'')||Date.now();
      quotes.set(symbol,{symbol,price,trade_at:new Date(t).toISOString(),fetched_at:nowIso(),source,is_live_quote:false});
    }
    if(quotes.size===wanted.size)break;
  }catch(e){warnings.push('Pionex same-exchange ticker: '+String(e?.message||e));if(e.status===429||/HTTP 429|rate.limit|cooling/i.test(String(e.message||e)))break;}
 }
 return {quotes,warnings};
}
async function getPionexQuotes(symbols,{relay,fetcher=fetch,fetchJson,waitMs=7500}={}){
 const wanted=[...new Set(symbols.map(x=>String(x).toUpperCase()).filter(symbolOk))];
 const ws=await websocketQuotes(wanted,{relay,fetcher,waitMs});
 const missing=wanted.filter(x=>!ws.quotes.has(x));
 const res=missing.length?await officialTickerQuotes(missing,{relay,fetchJson}):{quotes:new Map(),warnings:[]};
 return {quotes:new Map([...res.quotes,...ws.quotes]),warnings:[...ws.warnings,...res.warnings],
  received_ws:ws.quotes.size,received_pionex_rest:res.quotes.size,missing:wanted.filter(x=>!ws.quotes.has(x)&&!res.quotes.has(x))};
}

return {websocketQuotes,officialTickerQuotes,getPionexQuotes};
})();

const __pionex_contracts=(()=>{
/**
 * Read-only Pionex PERP/SPOT contract universe.
 * Reuses the monitor's R2 symbols endpoint when the official public API is blocked.
 * This module never manufactures a complete list from a seed/watchlist.
 */
const OFFICIAL_URL = 'https://api.pionex.com/api/v1/common/symbols';

function normalizeRow(row, type) {
  if (!row || typeof row !== 'object' || row.active === false || row.enable === false) return null;
  let symbol = String(row.symbol || '').trim().toUpperCase();
  if (!/^[A-Z0-9._-]{3,80}$/.test(symbol)) return null;
  const inferredType = symbol.endsWith('_PERP') ? 'PERP' : 'SPOT';
  if (inferredType !== type) return null;
  const status = String(row.status || row.contract_status || '').trim().toUpperCase();
  if (status && !['TRADING', 'ACTIVE', 'ONLINE'].includes(status)) return null;
  const quote = String(row.quote || row.quoteCurrency || row.quote_currency || (symbol.match(/_([A-Z0-9]+)(?:_PERP)?$/)?.[1] || '')).toUpperCase();
  if (quote !== 'USDT') return null;
  const base = symbol.replace(/_USDT(?:_PERP)?$/, '');
  if (!base) return null;
  const source_base=String(row.source_base||row.base||row.baseCurrency||row.base_currency||'').trim().toUpperCase();
  return {symbol,type,base,quote:'USDT',...(source_base&&source_base!==base?{source_base}:{})};
}

function cleanRows(rows, type) {
  if (!Array.isArray(rows)) throw Error(`Pionex ${type} symbols payload is not an array`);
  const output = new Map();
  for (const row of rows) {
    const normalized = normalizeRow(row, type);
    if (normalized) output.set(normalized.symbol, normalized);
  }
  if (!output.size) throw Error(`Pionex ${type} has no active USDT symbols`);
  return [...output.values()];
}


const R2_UNIVERSE_KEY = 'pionex/cache/monitor_universe.json';
async function loadR2Universe(bucket){
 if(!bucket||typeof bucket.get!=='function')throw Error('R2 JSON_BUCKET binding unavailable');
 const object=await bucket.get(R2_UNIVERSE_KEY);
 if(!object)throw Error('R2 universe missing: '+R2_UNIVERSE_KEY);
 const data=JSON.parse(await object.text());
 if(!Array.isArray(data?.symbols)||!data.symbols.length)throw Error('R2 universe invalid or empty');
 return data;
}
async function getPionexContracts(args = {}, { getJSON, monitorOrigin, bucket } = {}) {
  if (typeof getJSON !== 'function') throw Error('getJSON is required');
  const type = args.type || 'PERP';
  if (!['PERP', 'SPOT', 'ALL'].includes(type)) throw Error('type must be PERP, SPOT or ALL');
  const query = String(args.query || '').trim().toUpperCase();
  if (query.length > 50 || (query && !/^[A-Z0-9._-]+$/.test(query))) throw Error('invalid query');
  const offset = args.offset === undefined ? 0 : Number(args.offset);
  const limit = args.limit === undefined ? null : Number(args.limit);
  if (!Number.isInteger(offset) || offset < 0 || offset > 20000) throw Error('offset must be 0..20000');
  if (limit !== null && (!Number.isInteger(limit) || limit < 1 || limit > 2000)) throw Error('limit must be 1..2000');
  const types = type === 'ALL' ? ['PERP', 'SPOT'] : [type];
  const warnings = [];
  let rows = [], fetchedAt = null, apiTimestamp = null, source = null, partial = false;

  let sharedRead;
  const readShared = () => sharedRead ??= loadR2Universe(bucket);
  // The browser uses the shared universe; do not ask the official endpoint again when it is present.
  try {
    const payload=await readShared();
    if(payload.partial===true||!payload.fetched_at||String(payload.schema_version||'').includes('fallback'))throw Error('partial shared universe');
    const found=[];for(const t of types)found.push(...cleanRows(payload.symbols.filter(row=>String(row.type||'').toUpperCase()===t),t));
    rows=found;source='SSTATE_R2_DIRECT';fetchedAt=payload.fetched_at;
  }catch(_){}
  if(!rows.length)try {
    for (const t of types) {
      const url = OFFICIAL_URL + `?type=${t}` + (t === 'PERP' ? '&status=TRADING' : '');
      const payload = await getJSON(url);
      if (payload?.result !== true || !Array.isArray(payload?.data?.symbols)) throw Error(`Invalid official ${t} response`);
      rows.push(...cleanRows(payload.data.symbols, t));
      if (Number.isFinite(Number(payload.timestamp)) && Number(payload.timestamp) > 1e12) apiTimestamp = new Date(Number(payload.timestamp)).toISOString();
    }
    source = 'PIONEX_OFFICIAL_API';
    fetchedAt = new Date().toISOString();
  } catch (err) {
    warnings.push('Pionex official API unavailable: ' + String(err.message || err));
    rows = [];
    const problems = [];
    const origins = [
      { name: 'SSTATE_R2_DIRECT', read: readShared }
    ];
    if (monitorOrigin) origins.push({
      name: 'SSTATE_MONITOR_R2',
      read: () => getJSON(monitorOrigin.replace(/\/$/, '') + '/api/monitor/symbols')
    });
    for (const candidate of origins) {
      try {
        const payload = await candidate.read();
        if (!Array.isArray(payload?.symbols) || !payload.symbols.length) throw Error('empty symbols universe');
        const found = [];
        for (const t of types) {
          const selection = payload.symbols.filter(row => String(row.type || '').toUpperCase() === t);
          if (!selection.length) throw Error('universe lacks ' + t);
          found.push(...cleanRows(selection, t));
        }
        rows = found;
        source = candidate.name;
        fetchedAt = payload.fetched_at || null;
        partial = payload.partial === true || !fetchedAt || String(payload.schema_version || '').includes('fallback');
        if (partial) warnings.push(candidate.name + ': universe is partial or has no verified source timestamp');
        break;
      } catch (e) {
        problems.push(candidate.name + ': ' + String(e.message || e));
      }
    }
    if (!rows.length) throw Error('All Pionex symbol sources unavailable: ' + [...warnings, ...problems].join('; '));
    if (problems.length) warnings.push(...problems);
  }
  const unique = [...new Map(rows.map(row => [row.type + ':' + row.symbol, row])).values()];
  unique.sort((a, b) => a.symbol.localeCompare(b.symbol) || a.type.localeCompare(b.type));
  const matched = query ? unique.filter(row => row.symbol.includes(query) || row.base.includes(query) || row.source_base?.includes(query)) : unique;
  const results = matched.slice(offset, limit === null ? undefined : offset + limit);
  return {
    type, quote: 'USDT', total: unique.length, matched_total: matched.length,
    returned: results.length, offset, has_more: offset + results.length < matched.length,
    partial, stale: !!fetchedAt && (!Number.isFinite(Date.parse(fetchedAt)) || Date.now() - Date.parse(fetchedAt) > 8 * 60 * 60 * 1000), source, fetched_at: fetchedAt, api_timestamp: apiTimestamp,
    symbols: results, warnings,
    source_note: source === 'PIONEX_OFFICIAL_API'
      ? 'Official Pionex publicly listed active USDT symbols at request time.'
      : 'Shared monitor universe from R2; complete only as of its fetched_at timestamp, not a live official API confirmation.'
  };
}

return {getPionexContracts};
})();

const __coinglass_reader=(()=>{
/* Adapted unmodified reader logic from the owner's BTC_iquidation/coinglass-decrypt.js for Cloudflare Workers.
   Original upstream CoinGlass schema/versions; closed on unknown keys. */
/* CoinGlass V0/V1/V2/V55/V66/V77 reader (v0.8.7). AES-128-ECB + gzip, two-layer decoding.
   Key0: V0 from request Cache-Ts-V2; V1 from URL path; V2 from response Time;
   V55/V66/V77 use historical fixed seeds supplied in user-tested v0.2.3.
   Undocumented endpoint; no private credentials embedded; fail closed on unknown versions. */
(function(global){
'use strict';
const S=new Uint8Array(256), I=new Uint8Array(256), R=new Uint8Array(11);R[1]=1;
for(let x=2;x<11;x++)R[x]=xt(R[x-1]);
function xt(n){return ((n<<1)^((n&128)?0x1b:0))&255;}
function mul(a,b){let r=0;while(b){if(b&1)r^=a;a=xt(a);b>>=1;}return r;}
for(let n=0;n<256;n++){
 let inv=0;if(n){for(let x=1;x<256;x++)if(mul(n,x)===1){inv=x;break;}}
 let a=inv,rot=k=>((a<<k)|(a>>(8-k)))&255;
 let v=a^rot(1)^rot(2)^rot(3)^rot(4)^0x63;S[n]=v;I[v]=n;
}
function expand(k){if(k.length!==16)throw Error('AES key length invalid');const w=Uint8Array.from({length:176});w.set(k);let off=16,rc=1;while(off<176){let t=Array.from(w.slice(off-4,off));if(off%16===0){t=[t[1],t[2],t[3],t[0]].map((v,i)=>S[v]^(i===0?R[rc]:0));rc++;}for(let i=0;i<4;i++){w[off]=w[off-16]^t[i];off++;}}return w;}
function decBlock(input,k){let a=Uint8Array.from(input);for(let i=0;i<16;i++)a[i]^=k[160+i];for(let round=9;round>=0;round--){let b=a.slice();for(let row=0;row<4;row++)for(let col=0;col<4;col++)a[row+4*col]=b[row+4*((col-row+4)%4)];for(let i=0;i<16;i++)a[i]=I[a[i]];for(let i=0;i<16;i++)a[i]^=k[round*16+i];if(round){b=a.slice();for(let col=0;col<4;col++){let off=4*col;for(let row=0;row<4;row++)a[off+row]=mul(b[off+row],14)^mul(b[off+(row+1)%4],11)^mul(b[off+(row+2)%4],13)^mul(b[off+(row+3)%4],9);}}}return a;}
function decryptECB(data,key){if(data.length%16)throw Error('AES data not multiple of 16');const sched=expand(key),out=new Uint8Array(data.length);for(let i=0;i<data.length;i+=16)out.set(decBlock(data.subarray(i,i+16),sched),i);const pad=out[out.length-1];if(pad<1||pad>16)throw Error('AES padding invalid');for(let i=out.length-pad;i<out.length;i++)if(out[i]!==pad)throw Error('AES padding mismatch');return out.slice(0,-pad);}
function b64(s){const binary=atob(String(s).replace(/\s/g,''));return Uint8Array.from(binary,c=>c.charCodeAt(0));}
async function gunzip(bytes){if(typeof DecompressionStream==='undefined')throw Error('此瀏覽器不支援 GZIP DecompressionStream');const ds=new DecompressionStream('gzip');const stream=new Blob([bytes]).stream().pipeThrough(ds);return new Uint8Array(await new Response(stream).arrayBuffer());}
const td=new TextDecoder(),te=new TextEncoder();
// Historical values documented in user's CoinGlass v0.2.3 source package.
// Valid ONLY when response header V explicitly matches the key.
const LEGACY_SEEDS=Object.freeze({
  '55':'170b070da9654622',
  '66':'d6537d845a964081',
  '77':'863f08689c97435b'
});
const SUPPORTED_VERSIONS=Object.freeze(['0','1','2','55','66','77']);
async function decryptPayload(body,user,v,path,options={}){
 const version=String(v).trim();
 let seed;
 if(version==='0'){
  seed=String(options.cacheTs||'');
  if(!seed)throw Error('CoinGlass V0 缺少 Cache-Ts-V2（送出請求時必須保留同一值）');
 }else if(version==='1'){
  seed=path;
 }else if(version==='2'){
  seed=String(options.timeHeader||'');
  if(!seed)throw Error('CoinGlass V2 缺少可讀取的回應 Time 標頭（可能是 CORS 或 API 改版）');
 }else if(Object.prototype.hasOwnProperty.call(LEGACY_SEEDS,version)){
  seed=LEGACY_SEEDS[version];
 }else throw Error('CoinGlass 尚未支援加密版本 V'+version+'；已支援 V'+SUPPORTED_VERSIONS.join('／V'));
 // btoa() of the ASCII seed, then first 16 characters used as literal AES key bytes.
 const key0=te.encode(btoa(seed).slice(0,16));
 const keyText=td.decode(await gunzip(decryptECB(b64(user),key0))).trim();
 // Public implementation uses the decrypted sixteen-character ASCII hex key as AES key bytes.
 const key=te.encode(keyText);if(key.length!==16)throw Error('Unrecognized AES data key ('+key.length+')');
 const packed=typeof body==='string'?JSON.parse(body):body;
 if(typeof packed?.data!=='string'||!packed.data)throw Error('CoinGlass 回應無有效加密清算資料（data 為空）');
 const payload=JSON.parse(td.decode(await gunzip(decryptECB(b64(packed.data),key))));
 return payload;
}
async function fetchCoinGlass(range='24h'){
 const path='/api/liqHeatMap/list'; const url='https://fapi.coinglass.com'+path+'?range='+encodeURIComponent(range);
 const cacheTs=String(Date.now());
 const ctrl=new AbortController(),tid=setTimeout(()=>ctrl.abort(),14000);
 try{const r=await fetch(url,{mode:'cors',cache:'no-store',signal:ctrl.signal,headers:{'Accept':'application/json','Encryption':'true','Language':'zh-TW','Cache-Ts-V2':cacheTs}});
 if(!r.ok)throw Error('CoinGlass HTTP '+r.status);
 const user=r.headers.get('user'),v=r.headers.get('v'),timeHeader=r.headers.get('time'),body=await r.json();
 if(body.code!==undefined&&String(body.code)!=='0')throw Error('CoinGlass code '+body.code);
 if(!body||typeof body.data!=='string'||!body.data)throw Error('CoinGlass 回應無清算資料（data=null 或空）');
 if(!user||v===null)throw Error('缺少可讀取的 user/v 回應標頭（CORS 或 API 改版）');
 return {data:await decryptPayload(body,user,v,path,{cacheTs,timeHeader}),url,version:String(v)};
 }finally{clearTimeout(tid);}
}
function num(v){if(typeof v==='string')v=v.replaceAll(',','').replaceAll('$','');let n=Number(v);return Number.isFinite(n)&&n>0?n:null;}
function readMaxPain(data){
 // Real liqHeatMap/list 24h response: maxLongLiquidationPrice is the upper
 // (short position liquidation) price, maxShortLiquidationPrice is the lower
 // (long position liquidation) price. Prefer exact BTC records only.
 const seen=new WeakSet();let found=null;
 function scan(obj,depth){
  if(found||!obj||typeof obj!=='object'||depth>7||seen.has(obj))return;
  seen.add(obj);
  if(!Array.isArray(obj)){
   const symbol=String(obj.symbol??obj.coin??obj.currency??obj.baseCoin??obj.baseAsset??'').toUpperCase();
   if(symbol==='BTC'||symbol==='BTCUSDT'){
    const upper=num(obj.maxLongLiquidationPrice??obj.short_max_pain_liq_price??obj.shortMaxPainLiqPrice);
    const lower=num(obj.maxShortLiquidationPrice??obj.long_max_pain_liq_price??obj.longMaxPainLiqPrice);
    if(upper&&lower&&upper>lower){
     found={short:upper,long:lower,
      shortAmount:num(obj.maxLongLiquidationLevel??obj.short_max_pain_liq_level??obj.shortMaxPainLiqLevel),
      longAmount:num(obj.maxShortLiquidationLevel??obj.long_max_pain_liq_level??obj.longMaxPainLiqLevel),
      referencePrice:num(obj.price),symbol};return;
    }
   }
  }
  for(const child of Object.values(obj))if(child&&typeof child==='object')scan(child,depth+1);
 }
 scan(data,0);return found;
}

global.CoinGlassReader={fetchCoinGlass,decryptPayload,readMaxPain,supportedVersions:SUPPORTED_VERSIONS,_test:{decryptECB,expand,b64,LEGACY_SEEDS}};
})(globalThis);
const fetchCoinGlass = globalThis.CoinGlassReader.fetchCoinGlass;
const decryptPayload = globalThis.CoinGlassReader.decryptPayload;

return {fetchCoinGlass,decryptPayload};
})();

const __radar_data=(()=>{
/**
 * MultiAssetLiquidityRadar read-only MCP adapters.
 * Exact CoinGlass 7D fields and 15m proxy bucket/weights from ../MultiAssetLiquidityRadar/app.js.
 * Official CoinGlass 7D is always distinguished from estimated 15m leverage price zones.
 * No model probabilities; no fabricated OI/liquidation amounts.
 */
const {fetchCoinGlass}=__coinglass_reader;

const BASE='https://axisflow.levinlive1984.workers.dev';
const CMC_PUBLIC='https://pro-api.coinmarketcap.com/public-api/v3/fear-and-greed';
const SCANNER='https://scanner.tradingview.com/crypto/scan';
const H=3600000,MS=900000;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const positive=x=>Number.isFinite(x)&&x>0;
const n=x=>{let y=typeof x==='string'?x.replaceAll(',','').replaceAll('$',''):x;const v=Number(y);return positive(v)?v:null};
const iso=t=>new Date(t).toISOString();
async function json(url,options={},timeout=10000){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),timeout);
 try{
  const r=await fetch(url,{...options,signal:ctrl.signal,headers:{accept:'application/json',...(options.headers||{})}});
  if(!r.ok)throw Error('HTTP '+r.status+' '+new URL(url).hostname);
  const p=await r.json();
  if(p?.ok===false||p?.result===false)throw Error(String(p.error||p.message||'provider rejected'));
  return p;
 }finally{clearTimeout(timer)}
}
function normalizeSymbol(input){
 let s=String(input||'').trim().toUpperCase().replace(/^PIONEX:/,'');
 s=s.replace(/USDT\.P$/,'').replace(/_USDT_PERP$|_USDT$|_PERP$|\/USDT$/,'');
 if(!/^[A-Z0-9]{1,22}$/.test(s))throw Error('invalid coin ticker; use e.g. BTC, ETH, PEPE, ATOM');
 return s;
}
function extractCoinGlass(data){
 const records=new Map(),seen=new WeakSet();
 const keys=['symbol','coin','currency','baseCoin','baseAsset'];
 function walk(obj,d){
  if(!obj||typeof obj!=='object'||d>9||seen.has(obj))return;
  seen.add(obj);
  if(!Array.isArray(obj)){
   const symbol=String(keys.map(k=>obj[k]).find(x=>typeof x==='string'&&x.trim())||'').toUpperCase().replace(/[\s/_-]/g,'');
   const upper=n(obj.maxLongLiquidationPrice??obj.short_max_pain_liq_price??obj.shortMaxPainLiqPrice);
   const lower=n(obj.maxShortLiquidationPrice??obj.long_max_pain_liq_price??obj.longMaxPainLiqPrice);
   if(symbol&&upper&&lower&&upper>lower)records.set(symbol,{
    upper,lower,upAmount:n(obj.maxLongLiquidationLevel??obj.short_max_pain_liq_level??obj.shortMaxPainLiqLevel),
    downAmount:n(obj.maxShortLiquidationLevel??obj.long_max_pain_liq_level??obj.longMaxPainLiqLevel),
    referencePrice:n(obj.price),source_symbol:symbol});
  }
  for(const v of Object.values(obj))if(v&&typeof v==='object')walk(v,d+1);
 }
 walk(data,0);return records;
}
function resolveCoinGlass(symbol,records){
 const s=normalizeSymbol(symbol);
 const overrides={CL:['CL'],WTI:['CL'],MUX:['MU'],XAU:['XAU'],PEPE:['1000PEPE'],TSLAX:['TSLA'],INTCX:['INTC'],MSTRX:['MSTR'],NVDAX:['NVDA'],CRCLX:['CRCL'],COINX:['COIN'],HOODX:['HOOD'],MRVLX:['MRVL']};
 const aliases=[...new Set([...(overrides[s]||[]),s,'1000'+s])];
 for(const alias of aliases){
  const row=records.get(alias);if(!row)continue;
  let factor=1;
  const lot=alias.match(/^(\d+)([A-Z].*)$/);
  if(lot&&lot[2]===s&&Number(lot[1])>1)factor=Number(lot[1]);
  return {...row,upper:row.upper/factor,lower:row.lower/factor,referencePrice:row.referencePrice?row.referencePrice/factor:null,source_symbol:alias,unit_factor:factor};
 }
 return null;
}
function candidateZones(bars,price){
 const result={upper:[],lower:[]};if(!positive(price)||!bars?.length)return result;
 const buckets={upper:new Map(),lower:new Map()},minStep=price*.0018;
 const last=bars.at(-1).t,validV=bars.filter(b=>Number.isFinite(b.v)&&b.v>0).map(b=>b.v).sort((a,b)=>a-b);
 const med=validV.length>bars.length*.55?validV[Math.floor(validV.length/2)]:0;
 const levs=[[25,.28],[50,.34],[75,.24],[100,.14]];
 for(const b of bars.slice(-288)){
  const age=(last-b.t)/H,timeWeight=Math.exp(-age/48),volWeight=med?clamp((b.v||0)/med,.25,3):1,entry=(b.h+b.l+b.c)/3;
  if(!(entry>0))continue;
  for(const [lev,w] of levs){
   const base=timeWeight*volWeight*w;
   for(const [dir,target] of [['upper',entry*(1+1/lev-.004)],['lower',entry*(1-1/lev+.004)]]){
    const gap=Math.abs(target/price-1);
    if((dir==='upper'&&target<=price)||(dir==='lower'&&target>=price)||gap<.001||gap>.06)continue;
    const k=Math.round(target/minStep),map=buckets[dir];map.set(k,(map.get(k)||0)+base);
   }
  }
 }
 for(const dir of ['upper','lower']){
  const m=buckets[dir],arr=[];
  for(const [i,v] of m){
   const total=v+.20*(m.get(i-1)||0)+.20*(m.get(i+1)||0),p=i*minStep,dist=Math.abs(p/price-1);
   if(dist>.001&&total>.001)arr.push({price:p,strength:total,distance:dist,score:total/(.5+Math.sqrt(dist*100)),width:minStep});
  }
  arr.sort((a,b)=>b.score-a.score);
  const used=[];for(const item of arr){if(used.every(z=>Math.abs(z.price-item.price)>minStep*2.5)){used.push(item);if(used.length===3)break;}}
  const max=Math.max(1e-9,...used.map(z=>z.strength));
  result[dir]=used.map((x,i)=>({...x,power:Math.round(100*x.strength/max),tier:i+1}));
 }
 return result;
}
function normalizeBars(rows){
 const m=new Map();
 for(const x of rows||[]){
  let t=Number(x.t??x.time??x.ts);
  if(t>0&&t<1e12)t*=1000;
  const o=Number(x.o??x.open),h=Number(x.h??x.high),l=Number(x.l??x.low),c=Number(x.c??x.close),v=Number(x.v??x.volume)||0;
  if(!positive(t)||![o,h,l,c].every(positive)||h<l||h<o||h<c||l>o||l>c)continue;
  m.set(t,{t,o,h,l,c,v});
 }
 return [...m.values()].sort((a,b)=>a.t-b.t).slice(-500);
}
function arrayBars(rows){
 return (rows||[]).map(x=>Array.isArray(x)?{t:x[0],o:x[1],h:x[2],l:x[3],c:x[4],v:x[5]}:x);
}
async function priceOf(base){
 const ticker=base==='WTI'||base==='CL'?'CLUSDT.P':base+'USDT.P';
 const body={filter:[],options:{lang:'en'},symbols:{query:{types:[]},tickers:['PIONEX:'+ticker]},columns:['name','close','open','high','low'],range:[0,5]};
 const p=await json(SCANNER,{method:'POST',body:JSON.stringify(body),headers:{'content-type':'application/json'}},8500);
 const row=(p.data||[]).find(x=>String(x.s||'').includes(ticker));
 const price=n(row?.d?.[1]);if(!price)throw Error('no valid current quote');
 return {price,source:'TRADINGVIEW_PIONEX_SCAN',fetched_at:iso(Date.now())};
}
async function load15m(base,origin){
 const b=base==='WTI'||base==='CL'?'WTI':base;
 const pair=b+'USDT';
 const attempts=[
  {name:'SSTATE_PIONEX_WORKER',url:origin+'/api/monitor/klines?symbol='+pair+'_PERP&interval=15M&limit=500',
   parse:p=>arrayBars(p?.klines||p?.data?.klines)},
  {name:'PIONEX_OFFICIAL_15M',url:'https://api.pionex.com/api/v1/market/klines?symbol='+pair+'_PERP&interval=15M&limit=500',
   parse:p=>p?.result===true?arrayBars(p?.data?.klines):null},
  {name:'OKX_SWAP_15M_PROXY',url:'https://www.okx.com/api/v5/market/candles?instId='+b+'-USDT-SWAP&bar=15m&limit=300',
   parse:p=>p?.code==='0'?arrayBars(p?.data):null},
  {name:'BINANCE_FUTURES_15M_PROXY',url:'https://fapi.binance.com/fapi/v1/klines?symbol='+pair+'&interval=15m&limit=500',parse:arrayBars},
  {name:'BYBIT_PERP_15M_PROXY',url:'https://api.bybit.com/v5/market/kline?category=linear&symbol='+pair+'&interval=15&limit=500',
   parse:p=>p?.retCode===0?arrayBars(p?.result?.list):null},
  {name:'GATE_USDT_SPOT_15M_PROXY',url:'https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair='+b+'_USDT&interval=15m&limit=500',
   parse:p=>Array.isArray(p)?p.map(x=>({t:x[0],o:x[5],h:x[3],l:x[4],c:x[2],v:x[6]??x[1]})):null},
  {name:'CRYPTOCOMPARE_SPOT_15M_PROXY',url:'https://min-api.cryptocompare.com/data/v2/histominute?fsym='+b+'&tsym=USDT&aggregate=15&limit=499',
   parse:p=>p?.Response!=='Error'?Array.isArray(p?.Data?.Data)?p.Data.Data.map(x=>({t:x.time*1000,o:x.open,h:x.high,l:x.low,c:x.close,v:x.volumefrom})):null:null},
  {name:'COINBASE_USD_SPOT_15M_PROXY',url:'https://api.exchange.coinbase.com/products/'+b+'-USD/candles?granularity=900',
   parse:p=>Array.isArray(p)?p.map(x=>({t:x[0]*1000,o:x[3],h:x[2],l:x[1],c:x[4],v:x[5]})):null}
 ];
 const outcomes=await Promise.allSettled(attempts.map(async provider=>{
  const p=await json(provider.url,{},9000);
  const bars=normalizeBars(provider.parse(p));
  if(bars.length<50)throw Error('insufficient valid 15m candles: '+bars.length);
  if(bars.at(-1).t<Date.now()-2*86400000)throw Error('15m series stale');
  return {bars,source:provider.name,market_basis:provider.name.includes('PROXY')?'CROSS_EXCHANGE_PROXY':'PIONEX_PERP',fetched_at:iso(Date.now())};
 }));
 const first=outcomes.find(x=>x.status==='fulfilled');
 if(first)return first.value;
 throw Error(outcomes.map((x,i)=>attempts[i].name+':'+String(x.reason?.message||'unavailable')).join(' | '));
}
function relative(bounds,price){
 return {upper_pct:positive(price)?(bounds.upper/price-1)*100:null,lower_pct:positive(price)?(bounds.lower/price-1)*100:null};
}
async function getLiquidityBounds(symbol,{coinglass=fetchCoinGlass,priceReader=priceOf,barsReader=load15m,upstream=BASE,allowProxy=true}={}){
 const ticker=normalizeSymbol(symbol),errors=[],queried_at=iso(Date.now());
 let quote=null;try{quote=await priceReader(ticker)}catch(e){errors.push('QUOTE:'+String(e.message||e))}
 let cg=null,cg_version=null;
 try{
  const raw=await coinglass('7d');cg_version=raw.version??null;
  cg=resolveCoinGlass(ticker,extractCoinGlass(raw.data));
  if(!cg)errors.push('COINGLASS: no verified 7D bounds for '+ticker);
  else if(quote?.price&&!(cg.upper>quote.price&&cg.lower<quote.price)){
   errors.push('COINGLASS: official bounds do not straddle latest price');cg=null;
  }
 }catch(e){errors.push('COINGLASS:'+String(e.message||e))}
 if(cg){
  return {available:true,symbol:ticker,range:'7d',kind:'max_pain_liquidation_bands',source:'COINGLASS_7D',is_estimate:false,
   source_symbol:cg.source_symbol,unit_factor:cg.unit_factor,upper:cg.upper,lower:cg.lower,
   upper_liquidation_amount:cg.upAmount,lower_liquidation_amount:cg.downAmount,
   current_price:quote?.price??null,quote_source:quote?.source??null,quote_fetched_at:quote?.fetched_at??null,
   ...relative(cg,quote?.price),reference_price:cg.referencePrice,
   retrieved_at:queried_at,coinglass_version:cg_version,price_straddle_verified:!!quote?.price,warnings:errors,
   note:'Official CoinGlass 7D maximum-pain liquidation price levels, not probability of reaching them.'};
 }
 if(!allowProxy)return {available:false,symbol:ticker,range:'7d',source:'NONE',retrieved_at:queried_at,reasons:errors};
 try{
  const history=await barsReader(ticker,upstream);
  const isCross=history.market_basis==='CROSS_EXCHANGE_PROXY';
  const price=positive(quote?.price)&&!isCross?quote.price:history.bars.at(-1).c;
  const zones=candidateZones(history.bars,price);
  if(!zones.upper.length||!zones.lower.length)throw Error('15m history contains no qualified two-sided zones');
  const upper=zones.upper[0].price,lower=zones.lower[0].price;
  return {available:true,symbol:ticker,range:'15m_weighted_proxy',kind:'estimated_leverage_price_zones',
   source:history.source,is_estimate:true,upper,lower,upper_liquidation_amount:null,lower_liquidation_amount:null,
   upper_zones:zones.upper,lower_zones:zones.lower,confidence:'UNVALIDATED_ESTIMATE',
   current_price:quote?.price??null,quote_source:quote?.source??null,quote_fetched_at:quote?.fetched_at??null,
   proxy_reference_price:price,proxy_market_basis:history.market_basis,proxy_kline_fetched_at:history.fetched_at,
   ...relative({upper,lower},quote?.price||price),retrieved_at:queried_at,warnings:errors,
   note:'NOT CoinGlass 7D. Inferred from 15m OHLC, synthetic leverages 25/50/75/100x. No actual liquidation orders or OI. Cross-exchange prices may differ. Do not treat strength score as probability.'};
 }catch(e){
  return {available:false,symbol:ticker,range:'7d_or_proxy',source:'NONE',retrieved_at:queried_at,reasons:[...errors,'PROXY:'+String(e.message||e)],note:'No verifiable bands; no prices fabricated.'};
 }
}
const categories=['極度恐懼','恐懼','中性','貪婪','極度貪婪'];
const emotion=v=>categories[v<20?0:v<40?1:v<60?2:v<80?3:4];
function classifyCMC(points){
 let result=[],mode=null,origin=null;
 for(let i=0;i<points.length;i++){
  const v=points[i].value;
  if(v<20){result.push('red');origin='below';mode=null}
  else if(v>=40){result.push(v<60?'yellow':v<80?'lime':'green');origin='above';mode=null}
  else{
   if(mode===null)mode=origin==='above'?'purple':origin==='below'?'orange':(i>0&&v<points[i-1].value?'purple':'orange');
   result.push(mode);
  }
 }
 return result;
}
function parseTime(v){
 if(v==null)return null;
 if(typeof v==='number'||/^\d+$/.test(String(v))){
  const t=Number(v);return t<1e12?t*1000:t;
 }
 return Date.parse(String(v));
}
function parsePoint(p){
 if(p?.value==null||String(p.value).trim()==='')return null;
 const v=Number(p?.value),t=parseTime(p?.timestamp??p?.update_time??p?.time??p?.date);
 return Number.isFinite(v)&&v>=0&&v<=100&&Number.isFinite(t)&&t>0?{t,value:v}:null;
}
const utcDay=t=>new Date(t).toISOString().slice(0,10);
const twDay=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'});
async function readCMC(path,getJSON,monitorOrigin){
 const history=path.startsWith('historical'),kind=history?'historical':'latest';
 const query=history?'?limit=370':'';
 const original=monitorOrigin+'/api/monitor/cmc-fear-greed/'+kind+query;
 try{
  const result=await getJSON(original,{},16000);
  if(result?.source!=='CMC_PUBLIC_KEYLESS'||(history?!Array.isArray(result?.data):!parsePoint(result?.data)))throw Error('invalid AxisFlow CMC response');
  return {payload:result,source:'CMC_AXISFLOW_SHARED_WORKER'};
 }catch(primary){
  const url=CMC_PUBLIC+'/'+kind+query;
  try{
   const result=await getJSON(url,{},12000);
   if(result?.status?.error_code!=null && Number(result.status.error_code)!==0)throw Error('CMC error '+result.status.error_code);
   if(history?!Array.isArray(result?.data):!parsePoint(result?.data))throw Error('invalid official CMC response');
   return {payload:result,source:'CMC_OFFICIAL_KEYLESS_API',warning:'AxisFlow shared CMC route unavailable: '+String(primary.message||primary)};
  }catch(secondary){
   throw Error('AxisFlow shared CMC route: '+String(primary.message||primary)+' | CMC keyless API: '+String(secondary.message||secondary));
  }
 }
}
async function getFearGreedToday({getJSON=json,monitorOrigin=BASE,now=()=>Date.now()}={}){
 const errors=[],fetched_at=iso(now());
 let latest=null,history=null;
 const results=await Promise.allSettled([
  readCMC('latest',getJSON,monitorOrigin),
  readCMC('historical',getJSON,monitorOrigin)
 ]);
 if(results[0].status==='fulfilled')latest=parsePoint(results[0].value?.payload?.data);
 else errors.push('CMC_LATEST:'+String(results[0].reason?.message||results[0].reason));
 if(results[1].status==='fulfilled')history=(Array.isArray(results[1].value?.payload?.data)?results[1].value.payload.data:[]).map(parsePoint).filter(Boolean).sort((a,b)=>a.t-b.t);
 else errors.push('CMC_HISTORY:'+String(results[1].reason?.message||results[1].reason));
 if(results[0].status==='fulfilled'&&results[0].value.warning)errors.push(results[0].value.warning);
 if(results[1].status==='fulfilled'&&results[1].value.warning)errors.push(results[1].value.warning);
 // Match the website: one verified measurement per UTC date, newest timestamp wins.
 const byDate=new Map();
 for(const p of history||[]){const key=utcDay(p.t),old=byDate.get(key);if(!old||p.t>=old.t)byDate.set(key,p);}
 const latestInput=latest;
 if(latestInput){const key=utcDay(latestInput.t),old=byDate.get(key);if(!old||latestInput.t>=old.t)byDate.set(key,latestInput);}
 const seq=[...byDate.values()].sort((a,b)=>a.t-b.t).slice(-366);
 latest=seq.at(-1);
 if(!latest)return {available:false,source:'CMC_FEAR_GREED_UNAVAILABLE',fetched_at,reasons:errors,note:'CMC index missing; no substitution with Alternative.me or other indices'};
 const fromLatest=latest===latestInput;
 const palette=history?.length?classifyCMC(seq).at(-1):null;
 const previous=seq.length>1?seq.at(-2):null;
 const age=now()-latest.t;
 const today=twDay(now());
 const source=fromLatest&&results[0].status==='fulfilled'?results[0].value.source:(results[1].status==='fulfilled'?results[1].value.source:'UNKNOWN');
 return {available:true,index:'CMC_CRYPTO_FEAR_AND_GREED',source,
  value:latest.value,category:emotion(latest.value),semantic_color:palette,
  semantic_color_explanation:palette==='orange'?'由下方進入恐懼區（起漲段）':palette==='purple'?'由上方進入恐懼區（起跌段）':null,
  change_from_previous:previous?latest.value-previous.value:null,previous_value:previous?.value??null,
  source_date_utc:utcDay(latest.t),source_date_taipei:twDay(latest.t),today_taipei:today,
  is_same_taipei_date:twDay(latest.t)===today,stale:age>36*H,
  data_timestamp:iso(latest.t),fetched_at,used_historical_fallback:!fromLatest,
  warnings:errors,note:'Official CMC index; data source field distinguishes shared AxisFlow main Worker from CoinMarketCap keyless public API. Show source date if not current Taiwan date; not price prediction.'};
}

return {normalizeSymbol,extractCoinGlass,resolveCoinGlass,candidateZones,getLiquidityBounds,emotion,classifyCMC,getFearGreedToday};
})();

const __worker=(()=>{
/**
 * AxisFlow MCP v1.0.0-rc.11 – Pionex-only quote and indicator Worker.
 * Imports the ORIGINAL root monitor-engine.js without changing any indicator formulas.
 */



const { getPionexQuotes }=__pionex_live;

const { getLiquidityBounds, getFearGreedToday }=__radar_data;

const { getPionexContracts }=__pionex_contracts;

const Engine = globalThis.SStateMonitorEngine;
const DEFAULT_UPSTREAM = 'https://axisflow.levinlive1984.workers.dev';
const VERSION = '1.0.0-rc.11';
const Daily=globalThis.AxisFlowDaily;
const Matrix=globalThis.AxisFlowMA3;
const PRICE_RULE='web-rc.21';
const priceFilters={ma3_price_state:{type:'string',enum:['above-up','above-flat','above-down','below-up','below-flat','below-down','contact'],description:'Current price vs daily MA3, combined with MA3 slope; above-up=上漲趨勢, above-down=有跌破可能, below-up=有突破可能, below-down=下跌趨勢, flat/contact=等待方向.'},ma3_price_position:{type:'string',enum:['above','below','equal']},ma3_price_direction:{type:'string',enum:['up','flat','down']}};
// The web classifier is the sole source of six-state semantics. Freshness is
// independent of Bollinger/HA history requirements; four actual daily bars suffice.
function priceFields(basis,price,fresh,status){
 const m=Matrix.classifyPrice(fresh?basis:null,price),usable=m.kind!=='missing';
 return {ma3_price_state:m.kind,ma3_price_position:!usable?'unknown':m.side>0?'above':m.side<0?'below':'equal',ma3_price_direction:m.direction,ma3_price_color:m.color,ma3_price_band_position:m.side>0?'bottom':m.side<0?'top':null,ma3_price_dot_color:({up:'#ffe448',flat:'#e1eaf2',down:'#dcb9ff',none:null})[m.direction],ma3_price_dot_position:({up:'left-bottom',flat:'left-middle',down:'left-top',none:null})[m.direction],ma3_price_name:m.name,ma3_price_interpretation:m.interpretation,ma3_price_details:m,ma3_price_signal_usable:usable,ma3_price_value:m.ma??null,ma3_price_previous_value:m.previousMA??null,ma3_price_reference:m.price??null,ma3_price_gap_pct:m.gapPct??null,ma3_price_status:usable?'intraday_provisional':status};
}
// Rule discovery is independent of market availability. The state definitions
// are generated from the very same classifier and output mapper as live rows.
function getMA3Rules(){
 const fixtures=[[110,120,115,130],[130,100,110,130],[150,100,110,130],[70,120,130,100],[100,120,130,100],[150,120,130,100]];
 const describe=m=>({state:m.ma3_price_state,position:m.ma3_price_position,direction:m.ma3_price_direction,name:m.ma3_price_name,description:m.ma3_price_details.description,interpretation:m.ma3_price_interpretation,band_color:m.ma3_price_band_position?m.ma3_price_color:null,band_position:m.ma3_price_band_position,dot_color:m.ma3_price_dot_color,dot_position:m.ma3_price_dot_position});
 const states=fixtures.map(([a,b,c,p])=>describe(priceFields({prev2:b,prev1:c,previousMA:(a+b+c)/3},p,true,'example')));
 const contact=describe(priceFields({prev2:100,prev1:100,previousMA:100},100,true,'example'));
 const missing=describe(priceFields(null,null,false,'missing'));
 return {ma3_rule_version:PRICE_RULE,mcp_version:VERSION,mode:'current_price_vs_daily_ma3',timeframe:'1D',timezone:'Asia/Taipei 08:00 (UTC 00:00)',applies_to_market_data_unavailable:true,minimum_actual_daily_bars:4,friction_zone_used:false,
  formula:{current_ma3:'(前兩根實際日 K 收盤價 + 今日有效現價) / 3',previous_ma3:'前一根日 K 及其前兩根實際日 K 收盤價的平均',position:'現價與當日日 MA3 比較：大於 above、小於 below、相等 equal。',direction:'當日日 MA3 與前一根日 MA3 比較：大於 up、小於 down、相等 flat。',equality_tolerance:'abs(a-b) <= 16 * Number.EPSILON * max(abs(a),abs(b))',data_requirements:'最近四根實際日 K 必須含當日有效資料、時間嚴格遞增、價格為有限正數；休市日期不補假 K。盤中 MA3 可隨有效報價變動。'},
  visuals:{frame_color:'#527088',frame_contact_color:'#a0adb9',frame_background:'#203547',text_color:'#e1eaf2',text_missing_color:'#8295a3',band_thickness_css_px:2,band_above:{color:'#92d050',position:'bottom'},band_below:{color:'#ff0000',position:'top'},dot_up:{color:'#ffe448',position:'left-bottom'},dot_flat:{color:'#e1eaf2',position:'left-middle'},dot_down:{color:'#dcb9ff',position:'left-top'}},states,
  special:{contact:{...contact,direction:'up/flat/down',dot_color:null,dot_position:null,note:'現價等於 MA3，不顯示色帶；外框改中性色，圓點仍依實際 MA3 斜率使用 visuals.dot_up/flat/down。'},missing:{...missing,note:'資料不足或不可用時，無色帶、無圓點，不能產生訊號。'}},
  filters:{ma3_price_state:priceFilters.ma3_price_state.enum,ma3_price_position:priceFilters.ma3_price_position.enum,ma3_price_direction:priceFilters.ma3_price_direction.enum},
  instructions:'唯一公開 MA3 規則為現價位置＋日 MA3 斜率。布林中軌與平均K是獨立指標，不參與六態判定；不使用中軌摩擦區。即使行情 HTTP 429 或 ma3_price_signal_usable=false，本規則仍可讀取並解說，但不可把缺資料解讀成當下交易訊號。若客戶端工具說明與此規則不同，以此即時伺服器規則為準，刷新工具定義後使用 filters。'};
}
const DAY=86400000;
const SCHEMA = {type:'object',additionalProperties:false};
const symbolList = n => ({type:'array',items:{type:'string',minLength:1,maxLength:45},minItems:1,maxItems:n});
const symProps = {symbols:symbolList(20),type:{type:'string',enum:['PERP','SPOT']},use_live:{type:'boolean'}};
const TOOLS=[
{name:'get_ma3_rules',description:'取得唯一 MA3 現價六態的完整判定公式、六態、綠底紅頂、黃白紫圓點色碼與位置、接觸及缺資料規則、掃描參數。無需行情、無需幣種，HTTP 429 時仍可呼叫；以此規則為準。',inputSchema:{...SCHEMA,properties:{}}},
{name:'get_liquidation_bounds',description:'CoinGlass original 7D bounds ONLY. Estimated/15m proxy zones are disabled, including when allow_proxy=true.',inputSchema:{...SCHEMA,properties:{symbol:{type:'string',minLength:1,maxLength:45},allow_proxy:{type:'boolean'}},required:['symbol']}},
{name:'get_fear_greed_today',description:'Read today latest CMC cryptocurrency Fear and Greed index (0-100) from the shared AxisFlow main Worker, with official CMC fallback; include sentiment classification, date, update time, stale marker and six-color semantics. Not Alternative.me.',inputSchema:{...SCHEMA,properties:{}}},
{name:'get_pionex_contracts',description:'Search the shared AxisFlow Pionex R2 contract universe, with official fallback when unavailable; source, timestamp, staleness and partial flags are explicit. No third-party symbol source.',inputSchema:{...SCHEMA,properties:{type:{type:'string',enum:['PERP','SPOT','ALL']},query:{type:'string',maxLength:50},offset:{type:'integer',minimum:0,maximum:20000},limit:{type:'integer',minimum:1,maximum:2000}}}},
{name:'get_market_states',description:'Pionex-only daily midline, MA3 current-price six-state matrix (web rc.21) and HA, using original indicator engine; Pionex WebSocket TRADE or official ticker + shared AxisFlow R2 daily OHLC. Never cross-exchange spot proxies; missing data remains unavailable. Always returns ma3_rules even when data is missing.',inputSchema:{...SCHEMA,properties:symProps,required:['symbols']}},
{name:'scan_market_states',description:'Filter Pionex-only technical states using the single current-price MA3 matrix (web rc.21): ma3_price_state, ma3_price_position, ma3_price_direction. Yellow lower-left dot = rising, white middle-left = flat, purple upper-left = falling. Green floor = above MA3, red ceiling = below MA3. Combine filters with midline and average_k using AND; missing or stale MA3 cannot match MA3 filters.',inputSchema:{...SCHEMA,properties:{...symProps,...priceFilters,symbols:symbolList(30),source:{type:'string',enum:['symbols','watchlist']},midline:{type:'string',enum:['rising','flat','flattening','falling','unknown']},average_k:{type:'string',enum:['yellow','purple','gray']},limit:{type:'integer',minimum:1,maximum:30},sort_by:{type:'string',enum:['symbol','day_change_pct','midline']}},required:[]}},
{name:'get_symbol_detail',description:'Pionex-only market detail, MA3 current-price six-state matrix (web rc.21) and daily original indicators; token stock aliases like NVDA resolve to NVDAX, only when confirmed by the unified Pionex contract universe. No third-party indicator proxy.',inputSchema:{...SCHEMA,properties:{symbol:{type:'string'},type:{type:'string',enum:['PERP','SPOT']},use_live:{type:'boolean'}},required:['symbol']}},
{name:'get_pionex_quotes',description:'One-shot Pionex TRADE WebSocket snapshot via the same radar Worker relay; only Pionex official tickers as same-exchange fallback; never Gate/other exchanges. Returns source per price.',inputSchema:{...SCHEMA,properties:{symbols:symbolList(20)},required:['symbols']}},
{name:'get_watchlist',description:'Read private monitoring watchlist ONLY when ENABLE_PRIVATE_WATCHLIST=true and MCP_READ_TOKEN matches Authorization bearer token.',inputSchema:{...SCHEMA,properties:{}}},
{name:'find_symbols',description:'Search all active Pionex USDT PERP contracts, including tokenized stocks, from the official or shared R2 universe. No separate stock directory.',inputSchema:{...SCHEMA,properties:{query:{type:'string',minLength:1,maxLength:40},limit:{type:'integer',minimum:1,maximum:50}},required:['query']}},
];
const byName = new Map(TOOLS.map(t=>[t.name,t]));
const j = (data,status=200,headers={}) => new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',...headers}});
const error = (id,code,message) => ({jsonrpc:'2.0',id,error:{code,message}});
const good = (id,result) => ({jsonrpc:'2.0',id,result});
const success = (id,val) => good(id,{content:[{type:'text',text:JSON.stringify(val)}],structuredContent:val,isError:false});
const failure = (id,e) => good(id,{content:[{type:'text',text:String(e.message||e)}],isError:true});
function upstream(env){const u = new URL(env.UPSTREAM_BASE_URL||DEFAULT_UPSTREAM);if(u.protocol!=='https:')throw Error('UPSTREAM_BASE_URL must be HTTPS');return u.origin;}
// Same-account Worker requests must use a service binding when available.
// Only route requests to the configured SState origin; external Pionex/R2 remain unchanged.
function marketFetch(env){return (url,options={})=>{
 const u=new URL(url);const binding=env.SSTATE_MARKET;
 if(binding&&u.origin===upstream(env))return binding.fetch(new Request(u,{...options,redirect:'manual'}));
 return fetch(url,options);
};}
async function readJson(url,options={},fetcher=fetch,timeout=13000){
 const controller = new AbortController();
 const timer = setTimeout(()=>controller.abort(),timeout);
 try{
  const res=await fetcher(url,{...options,signal:controller.signal,headers:{accept:'application/json',...(options.headers||{})}});
  if(!res.ok){const e=Error('upstream HTTP '+res.status+' '+new URL(url).hostname);e.status=res.status;e.retryAfter=Number(res.headers.get('Retry-After'))||0;throw e;}
  const p=await res.json();
  if(p&&p.ok===false)throw Error(String(p.error||p.message||'upstream rejected'));
  return p;
 }finally{clearTimeout(timer);}
}
const api=(env,path)=>readJson(upstream(env)+path,{},marketFetch(env));
function canonical(raw,type='PERP'){
 const s=String(raw||'').trim().toUpperCase();
 if(!/^[A-Z0-9._-]{1,45}$/.test(s))throw Error('invalid symbol '+s.slice(0,45));
 if(s.endsWith('_USDT_PERP'))return {symbol:s,type:'PERP'};
 if(s.endsWith('_USDT'))return {symbol:s,type:'SPOT'};
 if(s.endsWith('_PERP'))return {symbol:s.slice(0,-5)+'_USDT_PERP',type:'PERP'};
 return {symbol:s+'_USDT'+(type==='SPOT'?'':'_PERP'),type};
}
function canonMany(raw,type,max){
 if(!Array.isArray(raw)||raw.length<1||raw.length>max)throw Error('symbols must have 1 to '+max+' elements');
 return [...new Map(raw.map(x=>{let y=canonical(x,type);return [y.symbol,y]})).values()];
}
// Alias resolution uses the SAME complete contract directory as general search.
// Prefer the shared R2 mirror for repeated quote/detail calls, then the existing official/Worker fallback.
async function contractDirectory(env){
 let rows=null;
 try{
  const obj=await env.JSON_BUCKET?.get('pionex/cache/monitor_universe.json');
  if(obj){const p=JSON.parse(await obj.text());if(Array.isArray(p.symbols)&&p.symbols.length&&p.partial!==true&&p.fetched_at&&Date.now()-Date.parse(p.fetched_at)<8*3600000)rows=p.symbols;}
 }catch(_){}
 if(!rows){const p=await getPionexContracts({type:'PERP'},{getJSON:(url,options)=>readJson(url,options,marketFetch(env)),monitorOrigin:upstream(env),bucket:env.JSON_BUCKET});rows=p.symbols;}
 const symbols=new Map(),aliases=[];
 for(const row of rows){
  const full=String(row?.symbol||'').toUpperCase(),base=full.replace(/_USDT_PERP$/,'');
  if(row?.active===false||row?.enable===false||(row?.status&&!['TRADING','ACTIVE','ONLINE'].includes(String(row.status).toUpperCase()))||!/^[A-Z0-9._-]{1,45}_USDT_PERP$/.test(full))continue;
  symbols.set(base,full);
  for(const raw of [row.source_base,row.base,row.baseCurrency,row.base_currency]){
   const alias=String(raw||'').toUpperCase();if(alias&&alias!==base)aliases.push([alias,full]);
  }
 }
 // Exact official symbol wins over overlapping display aliases (e.g. SOXXX vs 3SOXXX).
 for(const [alias,full] of aliases)if(!symbols.has(alias))symbols.set(alias,full);
 return {symbols};
}
async function resolveSymbol(raw,type,dir){
 const c=canonical(raw,type);
 if(c.type!=='PERP'||!dir?.symbols?.size)return c;
 let name=c.symbol.replace(/_USDT_PERP$/,'');
 // An explicitly named pair or existing exact ticker always wins over aliases.
 if(dir.symbols.has(name))return {symbol:dir.symbols.get(name),type:'PERP'};
 if(/_PERP$|_USDT$/i.test(String(raw)))return c;
 if(name==='CL'&&dir.symbols.has('WTI'))return {symbol:dir.symbols.get('WTI'),type:'PERP'};
 if(dir.symbols.has(name+'X'))return {symbol:dir.symbols.get(name+'X'),type:'PERP'};
 return c;
}
async function resolveMany(raw,type,max,stock){
 if(!Array.isArray(raw)||raw.length<1||raw.length>max)throw Error('symbols must have 1 to '+max+' elements');
 const values=await Promise.all(raw.map(x=>resolveSymbol(x,type,stock)));
 return [...new Map(values.map(x=>[x.symbol,x])).values()];
}
function normalizePionexBars(rows){
 return Daily.fromExchange(rows).filter(x=>x.t>1e12&&x.t<=Date.now()).map(x=>({time:x.t,open:x.o,high:x.h,low:x.l,close:x.c,volume:x.v}));
}
function validPionexHistory(p,origin){
 if(p?.cross_exchange_proxy || /PROXY/i.test(String(p?.market_basis||'')) || /(GATE|BINANCE|OKX|BYBIT|COINBASE|KRAKEN|CROSS[_-]?EXCHANGE|SPOT[_-]?PROXY)/i.test(String(p?.source||'')))throw Error('cross-exchange OHLC rejected');
 const normalized=normalizePionexBars(p?.klines||p?.data?.klines||p?.data).slice(-200);
 if(!normalized.length)throw Error('no valid Pionex daily OHLC bars');
 return {...p,klines:normalized,source:origin||p.source||'PIONEX_UNKNOWN'};
}
async function cachedHistory(env,item,interval){
 const obj=await env.JSON_BUCKET?.get('pionex/cache/monitor_klines/'+interval+'/'+encodeURIComponent(item.symbol)+'.json');
 return obj?JSON.parse(await obj.text()):null;
}
async function loadDailyBars(env,item,batch){
 let cached=null,four=[];const errors=[];
 try{const p=await cachedHistory(env,item,'1D');if(p)cached=validPionexHistory(p,'PIONEX_R2_DIRECT');}catch(e){errors.push('R2: '+e.message);}
 try{const p=await cachedHistory(env,item,'4H');if(p&&!p.cross_exchange_proxy&&!/(GATE|BINANCE|OKX|BYBIT|PROXY)/i.test(String(p.source||'')))four=Daily.todayRows(Daily.fromExchange(p.klines));}catch(_){}
 // If only the service binding is configured, read the same cache-only route before refreshing.
 if(!cached&&!env.JSON_BUCKET){try{const p=await api(env,'/api/monitor/klines?symbol='+encodeURIComponent(item.symbol)+'&interval=1D&limit=200&cache_only=1');if(p.source==='R2_SHARED_DAILY')cached=validPionexHistory(p,'PIONEX_WORKER_R2_SHARED_DAILY');}catch(_){} }
 const now=Date.now(),today=Daily.dayOf(now);
 const hasToday=p=>p?.klines?.at(-1)?.time===today;
 // Current UTC-day R2 OHLC is the base, not an old signal: price is projected on it below.
 // Real 00:00 UTC 4H can supply today's open if 1D has not rolled yet.
 if(cached&&cached.klines.length>=40&&(hasToday(cached)||cached.klines.at(-1)?.time===today-DAY&&Daily.hasToday(four,now)))return {...cached,four};
 if(!batch.cooling&&Date.now()<batch.deadline){try{
   const p=await api(env,'/api/monitor/klines?symbol='+encodeURIComponent(item.symbol)+'&interval=1D&limit=200'+(cached?'&refresh=1':''));
   const result=validPionexHistory(p,'PIONEX_WORKER_'+String(p.source||'DIRECT'));
   if(/rate.limit|cooling|429/i.test(String(p.refresh_error||'')))batch.cooling=true;
   return {...result,four};
 }catch(e){errors.push('AxisFlow: '+e.message);if(e.status===429||/rate.limit|cooling|429/i.test(e.message))batch.cooling=true;}}
 else errors.push(batch.cooling?'AxisFlow daily refresh skipped after 429 in this batch':'AxisFlow daily refresh budget exceeded; cache miss remains unavailable');
 if(cached)return {...cached,four,source:hasToday(cached)&&cached.klines.length<40?cached.source:'PIONEX_R2_STALE',refresh_error:errors.join(' | ')};
 throw Error('Pionex daily OHLC unavailable; other-exchange proxies disabled: '+errors.join(' | '));
}
function analysis(item,p,tick,detail){
 const now=Date.now(),today=Daily.dayOf(now),days=Daily.fromExchange(p.klines);
 const quoted=Number(tick?.price),quoteAt=Date.parse(tick?.trade_at||'');
 const freshQuote=Number.isFinite(quoted)&&quoted>0&&Number.isFinite(quoteAt)&&quoteAt<=now+60000&&now-quoteAt<90000;
 const usableQuote=freshQuote&&quoteAt>=today;
 const existing=days.at(-1)?.t===today;
 const four=Daily.todayRows(p.four||[],now);
 const realOpen=existing?days.at(-1).o:days.at(-1)?.t===today-DAY&&Daily.hasToday(four,now)?four.find(b=>b.t===today).o:null;
 const qHigh=Number(tick?.high),qLow=Number(tick?.low);
 const liveOHLC=usableQuote&&realOpen?{day:today,o:realOpen,h:Math.max(realOpen,quoted,Number.isFinite(qHigh)&&qHigh>0?qHigh:quoted),l:Math.min(realOpen,quoted,Number.isFinite(qLow)&&qLow>0?qLow:quoted),c:quoted}:null;
 // Use the exact chart/list projection. A later 4H bar alone cannot establish daily open.
 const projected=Daily.projectDaily(days,realOpen?four:[],usableQuote?quoted:null,now,liveOHLC);
 const last=projected.at(-1);if(!last)throw Error('indicator calculation returned null');
 const hasToday=last.t===today,applied=hasToday&&usableQuote&&!!realOpen;
 const stats=Daily.indicators(projected),age=now-Date.parse(p.fetched_at||'');
 const freshObservation=Number.isFinite(age)&&age>=0&&age<15*60_000&&!String(p.source).includes('STALE');
 const signalFresh=hasToday&&!!stats.ha&&!!stats.midline&&(applied||freshObservation);
 const marketPrice=freshQuote?quoted:last.c;
 const priceFresh=hasToday&&(applied||freshObservation)&&(!freshQuote||usableQuote);
 const priceMatrixFields=priceFields(Matrix.priceBasis(projected,today),last.c,priceFresh,priceFresh?'insufficient_daily_bars':'stale_or_no_current_day');
 const dayPct=hasToday&&last.o>0&&(!freshQuote||usableQuote)?(marketPrice/last.o-1)*100:null;
 const out={symbol:item.symbol,market_type:item.type,price:marketPrice,day_change_pct:dayPct,indicator_last_close:last.c,indicator_as_of:new Date(last.t).toISOString(),signal_usable:signalFresh,
  midline:stats.midline?.state||'unknown',midline_details:stats.midline||null,average_k:stats.ha?.color==='黃'?'yellow':stats.ha?.color==='紫'?'purple':'gray',
  ma3:priceMatrixFields.ma3_price_value,
  ...priceMatrixFields,ma3_price_reference_source:priceMatrixFields.ma3_price_signal_usable?(applied?tick.source:'projected_daily_close'):null,
  bb_midline:stats.bb?.mid??null,bb_upper:stats.bb?.upper??null,bb_lower:stats.bb?.lower??null,day_open:hasToday?last.o:null,day_high:hasToday?last.h:null,day_low:hasToday?last.l:null,
  kline_source:p.source||null,kline_fetched_at:p.fetched_at||null,history_age_seconds:Number.isFinite(age)&&age>=0?Math.floor(age/1000):null,
  intraday_ohlc_may_be_incomplete:!hasToday||!freshObservation||(applied&&quoteAt>Date.parse(p.fetched_at||'')),indicator_market_basis:item.type==='PERP'?'PIONEX_PERP':'PIONEX_SPOT',indicator_quote_currency:'USDT',cross_exchange_proxy:false,
  market_quote_price:freshQuote?quoted:null,indicator_quote_applied:applied,quote_source:tick?.source||null,quote_fetched_at:tick?.fetched_at||null,quote_trade_at:tick?.trade_at||null,
  last_kline_time:new Date(last.t).toISOString(),is_live_quote:freshQuote&&!!tick?.is_live_quote,stale_kline:!signalFresh,refresh_error:p.refresh_error||null,calculation_engine:Engine.constants.ENGINE_VERSION,indicator_timeframe:'1D',daily_reset_timezone:'Asia/Taipei 08:00 (UTC 00:00)'};
 if(detail)out.chart_30d=Engine.buildChart30d(projected.map(x=>({time:x.t,open:x.o,high:x.h,low:x.l,close:x.c,volume:x.v})),false);
 return out;
}
async function collect(env,items,opts={}){
 // First obtain history through the shared cache. Sequential misses only; no duplicate direct Pionex retries.
 const batch={cooling:false,deadline:Date.now()+20000},histories=[];
 for(const item of items){try{histories.push({p:await loadDailyBars(env,item,batch)});}catch(e){histories.push({error:String(e.message||e)});}}
 // Quote last so a slow cache miss cannot make an earlier quote appear fresh.
 const quotes=opts.live===false?{quotes:new Map(),warnings:[],received_ws:0,received_pionex_rest:0,missing:[]}:
   await getPionexQuotes(items.filter(x=>x.type==='PERP').map(x=>x.symbol),{relay:upstream(env),fetcher:marketFetch(env),fetchJson:(url,options)=>readJson(url,options,marketFetch(env))});
 const results=items.map((item,i)=>{try{if(histories[i].error)throw Error(histories[i].error);return analysis(item,histories[i].p,quotes.quotes.get(item.symbol),opts.detail);}catch(e){return {symbol:item.symbol,available:false,signal_usable:false,ma3:null,...priceFields(null,null,false,'unavailable'),ma3_price_reference_source:null,error:String(e.message||e)};}});
 return {as_of:new Date().toISOString(),ma3_rule_version:PRICE_RULE,ma3_rules:getMA3Rules(),count:items.length,success:results.filter(x=>!x.error).length,results,
  quote_diagnostics:{websocket:quotes.received_ws,pionex_rest:quotes.received_pionex_rest,missing:quotes.missing||[],warnings:quotes.warnings},
  price_data_note:'Shared AxisFlow daily projection and R2 Pionex history + current-day Pionex TRADE/official ticker. Old fetch time alone is not a stale signal when today has a real OHLC base and a fresh quote. Show quote time and intraday_ohlc_may_be_incomplete; independent WS sessions may observe different intraday extremes. No invented daily open or cross-exchange OHLC.'};
}
function authorized(request,env){const actual=String(env.MCP_READ_TOKEN||'');return !!actual && request.headers.get('Authorization')==='Bearer '+actual;}
async function privateWatchlist(env,req){
 if(env.ENABLE_PRIVATE_WATCHLIST!=='true'||!authorized(req,env))throw Error('Private watchlist disabled: needs ENABLE_PRIVATE_WATCHLIST and bearer MCP_READ_TOKEN');
 const p=await api(env,'/api/monitor/watchlist');
 return {version:p.version,updated_at:p.updated_at,sort:p.sort,items:(p.items||[]).map(x=>({symbol:x.symbol,type:x.type,order:x.order}))};
}
function validate(name,args){
 const tool=byName.get(name);
 if(!tool)throw Error('Unknown tool: '+name);
 if(!args||typeof args!=='object'||Array.isArray(args))throw Error('arguments must be an object');
 for(const k of Object.keys(args))if(!(k in tool.inputSchema.properties))throw Error('unknown argument: '+k);
 for(const k of tool.inputSchema.required||[])if(!(k in args))throw Error('missing argument: '+k);
 for(const k of Object.keys(priceFilters))if(Object.hasOwn(args,k)){
  const spec=tool.inputSchema.properties[k],v=args[k];
  if(spec.type==='integer'&&(!Number.isInteger(v)||v<spec.minimum||v>spec.maximum)||spec.type==='boolean'&&typeof v!=='boolean'||spec.enum&&!spec.enum.includes(v))throw Error('invalid argument: '+k);
 }
}
async function invoke(name,args,env,req){
 if(name==='get_ma3_rules')return getMA3Rules();
 if(name==='get_liquidation_bounds'){if(args.allow_proxy===true)throw Error('Proxy liquidation zones disabled; CoinGlass 7D only');return getLiquidityBounds(args.symbol,{allowProxy:false,upstream:upstream(env),priceReader:async raw=>{let dir=null;try{dir=await contractDirectory(env)}catch(_){}const item=await resolveSymbol(raw,'PERP',dir);const d=await getPionexQuotes([item.symbol],{relay:upstream(env),fetcher:marketFetch(env),fetchJson:(url,options)=>readJson(url,options,marketFetch(env))});const q=d.quotes.get(item.symbol);if(!q||Date.now()-Date.parse(q.trade_at)>90000)throw Error('No fresh Pionex quote');return q;}});}
 if(name==='get_fear_greed_today')return getFearGreedToday({monitorOrigin:upstream(env),getJSON:(url,options,timeout)=>readJson(url,options,marketFetch(env),timeout)});
 if(name==='get_pionex_contracts')return getPionexContracts(args,{getJSON:(url,options)=>readJson(url,options,marketFetch(env)),monitorOrigin:upstream(env),bucket:env.JSON_BUCKET});
 if(name==='get_pionex_quotes'){let dir=null;try{dir=await contractDirectory(env)}catch(_){};const items=await resolveMany(args.symbols,'PERP',20,dir);const d=await getPionexQuotes(items.map(x=>x.symbol),{relay:upstream(env),fetcher:marketFetch(env),fetchJson:(url,options)=>readJson(url,options,marketFetch(env))});return {as_of:new Date().toISOString(),results:items.map(x=>d.quotes.get(x.symbol)||{symbol:x.symbol,available:false}),websocket_count:d.received_ws,pionex_rest_count:d.received_pionex_rest,missing:d.missing,warnings:d.warnings};}
 if(name==='get_watchlist')return privateWatchlist(env,req);
 if(name==='find_symbols'){
  const q=String(args.query||'').toUpperCase().trim();if(!q||q.length>40)throw Error('query required');
  const result=await getPionexContracts({type:'PERP',query:q,limit:Math.min(50,Math.max(1,Number(args.limit)||20))},{getJSON:(url,options)=>readJson(url,options,marketFetch(env)),monitorOrigin:upstream(env),bucket:env.JSON_BUCKET});
  return {market:'PIONEX_PERP',kind:'pionex_contract_universe',source:result.source,total:result.total,matched_total:result.matched_total,partial:result.partial,stale:result.stale,rows:result.symbols.map(x=>({symbol:x.base,api_symbol:x.symbol,market:'PIONEX_PERP'}))};
 }
 if(name==='get_symbol_detail'){let dir=null;try{dir=await contractDirectory(env)}catch(_){};return collect(env,[await resolveSymbol(args.symbol,args.type,dir)],{detail:true,live:args.use_live!==false});}
 if(name==='get_market_states'){let dir=null;try{dir=await contractDirectory(env)}catch(_){};return collect(env,await resolveMany(args.symbols,args.type,20,dir),{live:args.use_live!==false});}
 if(name==='scan_market_states'){
  let dir=null;try{dir=await contractDirectory(env)}catch(_){};const items=args.source==='watchlist'?await resolveMany((await privateWatchlist(env,req)).items.slice(0,30).map(x=>x.symbol),args.type,30,dir):await resolveMany(args.symbols,args.type,30,dir);
  const data=await collect(env,items,{live:args.use_live!==false});
  const priceKeys=Object.keys(priceFilters).filter(k=>Object.hasOwn(args,k));
  const requiresIndicators=!priceKeys.length||!!args.midline||!!args.average_k;
  let rows=data.results.filter(x=>!x.error && (!requiresIndicators||x.signal_usable));
  if(priceKeys.length)rows=rows.filter(x=>x.ma3_price_signal_usable&&priceKeys.every(k=>x[k]===args[k]));
  for(const key of ['midline','average_k'])if(args[key])rows=rows.filter(x=>x[key]===args[key]);
  const sort=args.sort_by||'symbol';
  if(sort==='day_change_pct')rows.sort((a,b)=>(b.day_change_pct||0)-(a.day_change_pct||0));
  else if(sort==='midline')rows.sort((a,b)=>['rising','flat','flattening','falling'].indexOf(a.midline)-['rising','flat','flattening','falling'].indexOf(b.midline));
  else rows.sort((a,b)=>a.symbol.localeCompare(b.symbol));
  return {...data,filtered_count:rows.length,skipped_ma3_price_unavailable:priceKeys.length?data.results.filter(x=>!x.ma3_price_signal_usable).map(x=>x.symbol):[],skipped_stale:data.results.filter(x=>!x.error&&(requiresIndicators?!x.signal_usable:!x.ma3_price_signal_usable)).map(x=>x.symbol),matched:rows.slice(0,Math.min(30,Math.max(1,Number(args.limit)||20))),failed:data.results.filter(x=>x.error)};
 }
 throw Error('Unknown tool '+name);
}
const worker={
 async fetch(req,env={}){
  const url=new URL(req.url);
  if(url.pathname==='/ma3-rules'&&req.method==='GET')return j(getMA3Rules());
  if(url.pathname==='/health'&&req.method==='GET')return j({ok:true,service:'AxisFlow MCP',version:VERSION,engine:Engine.constants.ENGINE_VERSION,ma3_rule_version:PRICE_RULE,upstream:upstream(env),upstream_transport:env.SSTATE_MARKET?'service-binding':'public-fetch',watchlist_private:env.ENABLE_PRIVATE_WATCHLIST==='true',deploy_commit:env.DEPLOY_COMMIT||null});
  if(url.pathname!=='/mcp')return j({error:'Not Found'},404);
  if(req.method!=='POST')return j({error:'Use POST'},405,{allow:'POST'});
  const origin=req.headers.get('origin');
  if(origin&&!['https://chatgpt.com','https://chat.openai.com','https://platform.openai.com','http://localhost:8787','http://127.0.0.1:8787'].includes(origin))return j({error:'Origin denied'},403);
  let p;try{p=await req.json();}catch{return j(error(null,-32700,'Parse error'),400);}
  if(!p||Array.isArray(p)||p.jsonrpc!=='2.0'||typeof p.method!=='string')return j(error(p?.id??null,-32600,'Invalid Request'),400);
  if(p.method.startsWith('notifications/'))return new Response(null,{status:202});
  if(!Object.hasOwn(p,'id'))return j(error(null,-32600,'Missing JSON-RPC id'),400);
  if(p.method==='initialize')return j(good(p.id,{protocolVersion:['2025-03-26','2025-06-18','2025-11-25'].includes(p.params?.protocolVersion)?p.params.protocolVersion:'2025-03-26',capabilities:{tools:{listChanged:false}},serverInfo:{name:'axisflow',version:VERSION},instructions:'Read-only. Pionex TRADE WebSocket/same-exchange official tickers; Pionex historical OHLC only. No Gate/Binance/OKX/Bybit indicator proxies. Shared AxisFlow daily indicator engine. MA3 uses ONLY the same current-price matrix as web rc.21. Call get_ma3_rules for the full rules, even if data is unavailable. Market responses include ma3_rules; prioritize that server-provided definition over cached tool descriptions. Green floor #92d050 = price above MA3; red ceiling #ff0000 = below MA3. MA3 rising = yellow #ffe448 lower-left dot; flat = white #e1eaf2 middle-left dot; falling = purple #dcb9ff upper-left dot. Six states: above-up 上漲趨勢, above-flat 等待方向, above-down 有跌破可能, below-up 有突破可能, below-flat 等待方向, below-down 下跌趨勢. Contact has no band and retains slope dot; missing has no band or dot. Use ma3_price_state/position/direction/color/dot_color/dot_position/name/interpretation/details/gap_pct; filter with ma3_price_state, ma3_price_position, ma3_price_direction. Do not interpret signals when ma3_price_signal_usable is false. Price-only filtering needs four actual daily bars, not necessarily consecutive calendar days. Midline and average K are independent indicators. Today’s daily candle is provisional. Report quote timestamp, history age and incomplete intraday OHLC separately; do not call a current-day quote-projected R2 candle stale solely due to history fetch age. Taiwan reset 08:00.'}));
  if(p.method==='ping')return j(good(p.id,{}));
  if(p.method==='tools/list')return j(good(p.id,{tools:TOOLS.map(t=>({...t,annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:true}}))}));
  if(p.method==='tools/call'){
   const tool=byName.get(p.params?.name);
   if(!tool)return j(error(p.id,-32602,'Unknown tool'),200);
   try{const args=p.params?.arguments||{};validate(tool.name,args);return j(success(p.id,await invoke(tool.name,args,env,req)));}
   catch(e){return j(failure(p.id,e));}
  }
  return j(error(p.id,-32601,'Method not found'));
 }
};

return {worker};
})();
export default __worker.worker;
