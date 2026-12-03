// Career structure: four cups of four events, allowed cars, rivals, purses and upgrade paths.

export const CUPS = [
  { id: 'rookie', name: 'Rookie Cup', color: '#7cff6b', cars: ['pip', 'bramble'], purse: 900, rivals: ['WAT', 'FER', 'NAK', 'HOL', 'PAZ', 'LUX', 'DRV'],
    events: [{ circuit: 'halcyon', laps: 2 }, { circuit: 'mossdeep', laps: 2 }, { circuit: 'saltmarsh', laps: 2 }, { circuit: 'copperback', laps: 2 }] },
  { id: 'club', name: 'Club Trophy', color: '#19e3ff', cars: ['mako', 'ironhide'], purse: 1500, rivals: ['HOL', 'PAZ', 'LUX', 'DRV', 'SUN', 'BRK', 'NAK'],
    events: [{ circuit: 'frostvale', laps: 3 }, { circuit: 'lanternport', laps: 3 }, { circuit: 'saltmarsh', laps: 3 }, { circuit: 'halcyon', laps: 3 }] },
  { id: 'pro', name: 'Pro Series', color: '#ffd166', cars: ['mako', 'ironhide', 'bramble'], purse: 2400, rivals: ['DRV', 'SUN', 'BRK', 'VAL', 'OKA', 'LUX', 'PAZ'],
    events: [{ circuit: 'mossdeep', laps: 3 }, { circuit: 'copperback', laps: 3 }, { circuit: 'lanternport', laps: 3 }, { circuit: 'frostvale', laps: 3 }] },
  { id: 'masters', name: 'Masters Crown', color: '#c77dff', cars: ['vesper', 'kestrel'], purse: 4000, rivals: ['OKA', 'VAL', 'BRK', 'SUN', 'DRV', 'NAK', 'FER'],
    events: [{ circuit: 'copperback', laps: 4 }, { circuit: 'saltmarsh', laps: 4 }, { circuit: 'frostvale', laps: 4 }, { circuit: 'halcyon', laps: 5 }] },
];

export const UPGRADES = [
  { id: 'engine', name: 'Engine', effect: '+4.5% power, +1.5% top speed', costs: [1200, 2200, 3400] },
  { id: 'tyres', name: 'Tyres', effect: '+2.5% tyre grip', costs: [900, 1800, 2800] },
  { id: 'brakes', name: 'Brakes', effect: '+6% stopping power', costs: [800, 1500, 2400] },
];

export const EVENT_COUNT = CUPS.reduce((n, c) => n + c.events.length, 0);
