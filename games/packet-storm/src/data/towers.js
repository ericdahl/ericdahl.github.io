// The seven things you can build. Each has three levels, then one of two specialities.
// dmg: per hit · rate: hits a second · range: in map units (the map is 360 x 480)
export const TOWERS = {
  firewall: {
    name: 'Firewall', cost: 60, does: 'Fast, steady shots at one packet.',
    lv: [{ dmg: 6, rate: 2, range: 78 }, { dmg: 11, rate: 2.15, range: 82 }, { dmg: 18, rate: 2.3, range: 86 }],
    a: { name: 'Deep Inspection', does: 'Slow, heavy hits. Ignores armour and sees through disguises.', dmg: 92, rate: 1, range: 96, pierce: true, sees: true },
    b: { name: 'Stateful', does: 'Very fast. Hits harder the longer it knows a packet.', dmg: 11, rate: 6, range: 88, stack: 0.1 },
    real: 'Reads each packet and drops the ones no rule allows. A stateful one remembers connections, so replies are let back in.',
  },
  limiter: {
    name: 'Limiter', cost: 50, does: 'Slows everything in range. Does no harm.',
    lv: [{ slow: 0.34, range: 66 }, { slow: 0.43, range: 72 }, { slow: 0.51, range: 78 }],
    a: { name: 'Tarpit', does: 'Traffic crawls, and bad packets wear away.', slow: 0.64, dot: 32, range: 84 },
    b: { name: 'Backoff', does: 'Every few seconds, sends bad packets back up the cable.', slow: 0.51, push: 60, every: 4.6, range: 84 },
    real: 'Caps how many requests get through each second. Many use a token bucket: no token, no entry, try again later.',
  },
  scrubber: {
    name: 'Scrubber', cost: 90, does: 'Lobs suds that hit a whole crowd.',
    lv: [{ dmg: 15, rate: 0.75, range: 88, splash: 27 }, { dmg: 27, rate: 0.78, range: 92, splash: 29 }, { dmg: 45, rate: 0.82, range: 96, splash: 31 }],
    a: { name: 'Anycast', does: 'Three lobs at once, at three different places.', dmg: 46, rate: 0.85, range: 116, splash: 32, many: 3 },
    b: { name: 'Big Rinse', does: 'A huge splash that leaves slippery, slowing suds.', dmg: 98, rate: 0.75, range: 102, splash: 46, suds: 0.4 },
    real: 'In a big flood, traffic detours through a scrubbing centre that washes out the junk and sends the clean part on.',
  },
  cache: {
    name: 'Cache', cost: 60, does: 'Serves visitors on the spot, for extra credits.',
    lv: [{ hit: 0.6, bonus: 5, range: 64 }, { hit: 0.75, bonus: 8, range: 68 }, { hit: 0.9, bonus: 12, range: 72 }],
    a: { name: 'Long TTL', does: 'Never misses a visitor, and pays the most.', hit: 1, bonus: 20, range: 78 },
    b: { name: 'Edge Rules', does: 'Keeps serving, and throws acorns at bad packets.', hit: 0.9, bonus: 12, dmg: 40, rate: 2.2, range: 86 },
    real: 'Keeps copies of popular answers close to the people asking, so the server never hears about them.',
  },
  sniffer: {
    name: 'Sniffer', cost: 100, does: 'Long range. Finds disguises and marks targets, which then take more damage.',
    lv: [{ dmg: 34, rate: 0.5, range: 122, mark: 0.2, sees: true }, { dmg: 62, rate: 0.52, range: 128, mark: 0.25, sees: true }, { dmg: 100, rate: 0.53, range: 134, mark: 0.3, sees: true }],
    a: { name: 'Signatures', does: 'Marks everything around the target, and much more deeply.', dmg: 120, rate: 0.7, range: 140, mark: 0.5, spread: 44, sees: true },
    b: { name: 'Full Capture', does: 'One enormous bite, from almost anywhere.', dmg: 370, rate: 0.5, range: 175, mark: 0.3, sees: true },
    real: 'Watches a copy of the traffic for known tricks. Intrusion detection needs a good nose and up-to-date signatures.',
  },
  balancer: {
    name: 'Balancer', cost: 80, does: 'Shares the work, so towers beside it act faster.',
    lv: [{ haste: 0.4, range: 74 }, { haste: 0.6, range: 82 }, { haste: 0.8, range: 90 }],
    a: { name: 'Round Robin', does: 'Everyone nearby works much faster.', haste: 1.25, range: 100 },
    b: { name: 'Health Checks', does: 'Towers nearby reach further and cannot be locked or cut off.', haste: 0.85, reach: 0.18, guard: true, range: 100 },
    real: 'Spreads requests over several servers so none is swamped, and stops sending to any that fail their health checks.',
  },
  honeypot: {
    name: 'Honeypot', cost: 85, does: 'Lures bad packets and holds them still, where they take more damage.',
    lv: [{ hold: 1.8, many: 4, every: 6, range: 68, vuln: 0.3 }, { hold: 2.1, many: 6, every: 5.6, range: 73, vuln: 0.4 }, { hold: 2.4, many: 9, every: 5.2, range: 78, vuln: 0.5 }],
    a: { name: 'Sticky', does: 'Holds a dozen at once, and for longer.', hold: 3.2, many: 14, every: 5.2, range: 88, vuln: 0.5 },
    b: { name: 'Trap and Trace', does: 'Held packets take double damage and pay double.', hold: 2.5, many: 9, every: 5, vuln: 1, pay: 2, range: 82 },
    real: 'A decoy that looks like an easy target. Attackers waste their time on it while you watch what they do.',
  },
};
export const KINDS = Object.keys(TOWERS);
// What level 2, level 3 and the speciality cost, as a share of the first price.
export const STEP = [1, 0.95, 1.6, 2.9];
export const AIMS = ['first', 'strong', 'near'];
export const AIM_NAME = { first: 'First', strong: 'Strongest', near: 'Nearest' };

export const POWERS = {
  null: { name: 'Null Route', wait: 50, does: 'Tap the cable. Everything there vanishes, visitors too.', real: 'When one address is drowning, networks may send all of its traffic nowhere. The flood stops, and so does everyone else.' },
  auto: { name: 'Autoscale', wait: 60, does: 'Every tower works twice as fast for 7 seconds.', real: 'Adds servers while it is busy and takes them away after. The bill arrives later.' },
};
