// The pulse rifle. No ammo: it runs on heat. Pulse shots add a little, the rail shot a
// lot. Pushed to 100% it locks up until it has cooled most of the way down.

export const WEAPON = {
  pulse: { interval: 0.095, heat: 0.052, damage: 12, range: 120 },
  rail: { interval: 0.85, heat: 0.42, damage: 110, range: 160, maxHeat: 0.6 },
  coolDelay: 0.22,
  coolRate: 0.55,
  overheatCoolRate: 0.62,
  /** Overheated rifles unlock below this. */
  recoverAt: 0.25,
  spread: { base: 0.0035, moving: 0.012, air: 0.025, perShot: 0.0045, max: 0.05, recover: 0.09 },
};

export interface Weapon {
  heat: number;
  overheated: boolean;
  cooldown: number;
  sinceShot: number;
  bloom: number;
}

export const newWeapon = (): Weapon => ({ heat: 0, overheated: false, cooldown: 0, sinceShot: 99, bloom: 0 });

export type FireMode = 'pulse' | 'rail';

export type WeaponEvent = 'overheat' | 'recovered' | 'denied';

export function canFire(w: Weapon, mode: FireMode): boolean {
  if (w.overheated || w.cooldown > 0) return false;
  return mode === 'pulse' || w.heat <= WEAPON.rail.maxHeat;
}

/** Records a shot. Call only after canFire. */
export function fire(w: Weapon, mode: FireMode): WeaponEvent | null {
  const s = WEAPON[mode];
  w.cooldown = s.interval;
  w.heat = Math.min(1, w.heat + s.heat);
  w.sinceShot = 0;
  w.bloom = Math.min(WEAPON.spread.max, w.bloom + (mode === 'pulse' ? WEAPON.spread.perShot : 0));
  if (mode === 'rail') {
    // The rail shot also holds off the pulse for a moment.
    w.cooldown = Math.max(w.cooldown, 0.3);
  }
  if (w.heat >= 1) {
    w.overheated = true;
    return 'overheat';
  }
  return null;
}

/** Time passes: cooldowns tick and the barrel cools. */
export function coolWeapon(w: Weapon, dt: number): WeaponEvent | null {
  w.cooldown = Math.max(0, w.cooldown - dt);
  w.sinceShot += dt;
  w.bloom = Math.max(0, w.bloom - WEAPON.spread.recover * dt);
  if (w.overheated) {
    w.heat = Math.max(0, w.heat - WEAPON.overheatCoolRate * dt);
    if (w.heat <= WEAPON.recoverAt) {
      w.overheated = false;
      return 'recovered';
    }
  } else if (w.sinceShot > WEAPON.coolDelay) {
    w.heat = Math.max(0, w.heat - WEAPON.coolRate * dt);
  }
  return null;
}

/** Cone half-angle in radians for the next pulse shot. */
export function spreadFor(w: Weapon, speed: number, onGround: boolean): number {
  const s = WEAPON.spread;
  return s.base + w.bloom + s.moving * Math.min(1, speed / 8.5) + (onGround ? 0 : s.air);
}
