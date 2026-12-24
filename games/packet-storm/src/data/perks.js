// The change board: stars from finished shifts, spent on lasting improvements. Prices are 1, 2, then 3 stars.
export const PERKS = {
  budget: { name: 'Budget', ranks: ['Start with 25 more credits', 'Start with 50 more credits', 'Start with 80 more credits'] },
  uptime: { name: 'Spare parts', ranks: ['Leaks cost 8% less uptime', 'Leaks cost 16% less uptime', 'Leaks cost 25% less uptime'] },
  firewall: { name: 'Firewall', ranks: ['8% more damage', '16% more damage', '16% more damage, 10% more range'] },
  limiter: { name: 'Limiter', ranks: ['10% more range', 'Slows a little more', 'Costs 20% less'] },
  scrubber: { name: 'Scrubber', ranks: ['8% more damage', '16% more damage', 'Splash is 15% wider'] },
  cache: { name: 'Cache', ranks: ['1 more credit a visitor', '2 more credits a visitor', '3 more, and 15% more range'] },
  sniffer: { name: 'Sniffer', ranks: ['8% more damage', '16% more damage', 'Marks last twice as long'] },
  balancer: { name: 'Balancer', ranks: ['10% more range', 'Helps a little more', 'Costs 20% less'] },
  honeypot: { name: 'Honeypot', ranks: ['Holds 1 more', 'Holds 2 more', 'Ready 15% sooner'] },
  powers: { name: 'Powers', ranks: ['Ready 8% sooner', 'Ready 16% sooner', 'Ready 25% sooner'] },
};
export const PRICE = [1, 2, 3];
