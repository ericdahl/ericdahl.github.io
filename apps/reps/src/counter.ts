import {
  bilateral,
  combineSides,
  inRange,
  measureSide,
  metricJoints,
  type Combine,
  type Exercise,
  type FormCheck,
  type Metric,
} from './exercises';
import { clamp, idx, SIDES, visible, type Joint, type Landmarks, type Side } from './geometry';

/**
 * The rep state machine shared by every exercise.
 *
 *   unknown ──(at rest)──▶ rest ──(past partial)──▶ moving ──(past peak)──▶ peak
 *                           ▲  ╰────────────(past peak)────────────────────╯   │
 *                           ├──(back to rest from moving: half rep)◀── moving  │
 *                           ╰──(back to rest from peak: rep)◀──────────────────╯
 *
 * - The rest and peak thresholds are far apart, so jitter near either one can't flip the state
 *   back and forth: a rep needs the whole way down and the whole way back up.
 * - Values are smoothed (median of 3, then an exponential moving average), and a transition must
 *   hold for `confirmFrames` frames, so one bad frame can't move the state.
 * - Frames without a measurement are skipped; a gap longer than `lostMs` drops the state to
 *   `unknown`, and counting resumes only once the rest position is seen again.
 */

export type Phase = 'unknown' | 'rest' | 'moving' | 'peak';

export type RepEvent =
  | { type: 'ready' }
  | { type: 'rep'; count: number; flags: string[] }
  | { type: 'partial'; partials: number }
  | { type: 'form'; id: string }
  | { type: 'lost' };

export interface MachineCheck {
  id: string;
  ok: { min?: number; max?: number };
  mode: 'hold' | 'reach';
  frames?: number;
}

export interface MachineConfig {
  rest: number;
  peak: number;
  partial: number;
  minRepMs: number;
  checks?: MachineCheck[];
  /** Frames a transition must hold. */
  confirmFrames?: number;
  /** A gap without measurements longer than this resets to `unknown`. */
  lostMs?: number;
  /** Smoothing time constant. */
  tauMs?: number;
}

interface CheckState {
  streak: number;
  seen: boolean;
  reached: boolean;
  flagged: boolean;
}

export class RepMachine {
  count = 0;
  partials = 0;
  phase: Phase = 'unknown';
  /** Smoothed value, or null before the first frame or after a gap. */
  value: number | null = null;

  private readonly dec: boolean;
  private readonly confirm: number;
  private readonly lostMs: number;
  private readonly tau: number;
  private recent: number[] = [];
  private lastT = -Infinity;
  private pending: { phase: Phase; frames: number } | null = null;
  private repStart = 0;
  private checks: CheckState[] = [];

  constructor(readonly cfg: MachineConfig) {
    this.dec = cfg.peak < cfg.rest;
    this.confirm = cfg.confirmFrames ?? 2;
    this.lostMs = cfg.lostMs ?? 800;
    this.tau = cfg.tauMs ?? 70;
    this.resetChecks();
  }

  reset(): void {
    this.count = 0;
    this.partials = 0;
    this.phase = 'unknown';
    this.value = null;
    this.recent = [];
    this.lastT = -Infinity;
    this.pending = null;
    this.resetChecks();
  }

  private resetChecks(): void {
    this.checks = (this.cfg.checks ?? []).map(() => ({ streak: 0, seen: false, reached: false, flagged: false }));
  }

  private atRest(v: number): boolean {
    return this.dec ? v >= this.cfg.rest : v <= this.cfg.rest;
  }
  private atPeak(v: number): boolean {
    return this.dec ? v <= this.cfg.peak : v >= this.cfg.peak;
  }
  private pastPartial(v: number): boolean {
    return this.dec ? v <= this.cfg.partial : v >= this.cfg.partial;
  }

  /** How far from rest (0) to peak (1) the smoothed value is. */
  get progress(): number {
    if (this.value == null) return 0;
    return clamp((this.value - this.cfg.rest) / (this.cfg.peak - this.cfg.rest), 0, 1);
  }

  /**
   * Feed one frame: time in ms, the measured value (null if it couldn't be measured this frame)
   * and one value per form check (null where unmeasurable).
   */
  update(t: number, raw: number | null, form: (number | null)[] = []): RepEvent[] {
    const events: RepEvent[] = [];
    if (raw == null || !Number.isFinite(raw)) {
      if (this.phase !== 'unknown' && t - this.lastT > this.lostMs) {
        this.drop();
        events.push({ type: 'lost' });
      }
      return events;
    }
    if (t - this.lastT > this.lostMs) {
      // after a gap, start over: old samples would smear into new ones
      if (this.phase !== 'unknown') events.push({ type: 'lost' });
      this.drop();
    }
    const dt = Number.isFinite(this.lastT) ? t - this.lastT : 0;
    this.lastT = t;
    this.recent.push(raw);
    if (this.recent.length > 3) this.recent.shift();
    const med = median(this.recent);
    this.value = this.value == null ? med : this.value + (1 - Math.exp(-Math.max(dt, 0) / this.tau)) * (med - this.value);
    const v = this.value;

    let next = this.phase;
    switch (this.phase) {
      case 'unknown':
        if (this.atRest(v)) next = 'rest';
        break;
      case 'rest':
        if (this.atPeak(v)) next = 'peak';
        else if (this.pastPartial(v)) next = 'moving';
        break;
      case 'moving':
        if (this.atPeak(v)) next = 'peak';
        else if (this.atRest(v)) next = 'rest';
        break;
      case 'peak':
        if (this.atRest(v)) next = 'rest';
        break;
    }

    if (this.phase === 'moving' || this.phase === 'peak') this.trackForm(form, events);

    if (next === this.phase) {
      this.pending = null;
      return events;
    }
    if (this.pending?.phase === next) this.pending.frames++;
    else this.pending = { phase: next, frames: 1 };
    if (this.pending.frames < this.confirm) return events;
    this.pending = null;

    const from = this.phase;
    this.phase = next;
    if (from === 'unknown') {
      events.push({ type: 'ready' });
    } else if (from === 'rest') {
      this.repStart = t;
      this.resetChecks();
      this.trackForm(form, events);
    } else if (next === 'rest' && from === 'peak') {
      if (t - this.repStart >= this.cfg.minRepMs) {
        this.count++;
        events.push({ type: 'rep', count: this.count, flags: this.flags() });
      }
    } else if (next === 'rest' && from === 'moving') {
      this.partials++;
      events.push({ type: 'partial', partials: this.partials });
    }
    return events;
  }

  private drop(): void {
    this.phase = 'unknown';
    this.value = null;
    this.recent = [];
    this.pending = null;
  }

  private trackForm(form: (number | null)[], events: RepEvent[]): void {
    const checks = this.cfg.checks ?? [];
    checks.forEach((c, i) => {
      const s = this.checks[i];
      const v = form[i];
      if (v == null || !Number.isFinite(v)) return;
      s.seen = true;
      const ok = inRange(v, c.ok);
      if (c.mode === 'reach') {
        if (ok) s.reached = true;
        return;
      }
      s.streak = ok ? 0 : s.streak + 1;
      if (!s.flagged && s.streak >= (c.frames ?? 3)) {
        s.flagged = true;
        events.push({ type: 'form', id: c.id });
      }
    });
  }

  private flags(): string[] {
    const checks = this.cfg.checks ?? [];
    return checks.filter((c, i) => {
      const s = this.checks[i];
      return c.mode === 'reach' ? s.seen && !s.reached : s.flagged;
    }).map((c) => c.id);
  }
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** What the tracker made of one camera frame. */
export interface Frame {
  /**
   * - `nobody`: no pose found
   * - `frame`: someone, but joints the exercise needs aren't in view (see `missing`)
   * - `position`: in view, but not in the starting position (push-ups: not in a plank)
   * - `tracking`: measuring
   */
  status: 'nobody' | 'frame' | 'position' | 'tracking';
  missing: Joint[];
  side: Side;
  /** Smoothed measurement, rest → peak progress 0..1, and the state machine's phase. */
  value: number | null;
  progress: number;
  phase: Phase;
  events: RepEvent[];
}

/** Turns pose landmarks into measurements for one exercise and feeds the state machine. */
export class Tracker {
  readonly machine: RepMachine;
  side: Side = 'left';
  private readonly joints: Joint[];

  constructor(readonly ex: Exercise) {
    this.machine = new RepMachine({
      rest: ex.rest,
      peak: ex.peak,
      partial: ex.partial,
      minRepMs: ex.minRepMs,
      checks: ex.form.map((f: FormCheck) => ({ id: f.id, ok: f.ok, mode: f.mode, frames: f.frames })),
    });
    const js = new Set(metricJoints(ex.metric));
    if (ex.position) metricJoints(ex.position.metric).forEach((j) => js.add(j));
    this.joints = [...js];
  }

  get count(): number {
    return this.machine.count;
  }
  get partials(): number {
    return this.machine.partials;
  }

  reset(): void {
    this.machine.reset();
  }

  /** Landmarks of the person (or null), the frame time in ms and the image's width / height. */
  update(lm: Landmarks | null, t: number, aspect: number): Frame {
    const frame = (status: Frame['status'], missing: Joint[] = [], value: number | null = null, form: (number | null)[] = []): Frame => {
      const events = this.machine.update(t, value, form);
      return { status, missing, side: this.side, value: this.machine.value, progress: this.machine.progress, phase: this.machine.phase, events };
    };
    if (!lm || lm.length < 33) return frame('nobody');

    const needsBoth = this.ex.combine !== 'visible' || bilateral(this.ex.metric);
    if (!needsBoth) this.pickSide(lm);
    const sides = needsBoth ? SIDES : [this.side];
    const missing = this.joints.filter((j) => sides.some((s) => !visible(lm[idx(j, s)])));
    if (missing.length) return frame('frame', missing);

    if (this.ex.position) {
      const p = this.ex.position;
      const v = this.measure(p.metric, p.combine, lm, aspect);
      if (v == null || !inRange(v, p.ok)) return frame('position');
    }
    const value = this.measure(this.ex.metric, this.ex.combine, lm, aspect);
    const form = this.ex.form.map((f) => (this.canSee(f.metric, f.combine, lm) ? this.measure(f.metric, f.combine, lm, aspect) : null));
    return frame('tracking', [], value, form);
  }

  private canSee(m: Metric, combine: Combine, lm: Landmarks): boolean {
    const sides = combine !== 'visible' || bilateral(m) ? SIDES : [this.side];
    return metricJoints(m).every((j) => sides.every((s) => visible(lm[idx(j, s)])));
  }

  private measure(m: Metric, combine: Combine, lm: Landmarks, aspect: number): number | null {
    if (bilateral(m)) return measureSide(m, lm, 'left', aspect);
    const l = combine === 'visible' && this.side === 'right' ? null : measureSide(m, lm, 'left', aspect);
    const r = combine === 'visible' && this.side === 'left' ? null : measureSide(m, lm, 'right', aspect);
    return combineSides(combine, l, r, this.side);
  }

  /** The side the camera sees better; sticky, so it doesn't flip mid-rep on a close call. */
  private pickSide(lm: Landmarks): void {
    const score = (s: Side) => Math.min(...this.joints.map((j) => (visible(lm[idx(j, s)], 0) ? lm[idx(j, s)].visibility ?? 1 : 0)));
    const cur = score(this.side);
    const other: Side = this.side === 'left' ? 'right' : 'left';
    if (score(other) > cur + 0.15 || (cur < 0.5 && score(other) > cur)) this.side = other;
  }
}
