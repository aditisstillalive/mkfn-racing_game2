// The six original circuits as closed centre-line control points in metres (x east, y south).

export const CIRCUITS = [
  {
    id: 'saltmarsh', name: 'Saltmarsh Ring', place: 'Coastal causeway', theme: 'coast', width: 15, runoff: 14, laps: 3,
    waterSide: 'south',
    points: [[0, 400], [350, 400], [520, 390], [600, 340], [610, 260], [560, 200], [470, 190], [420, 140], [440, 70],
      [400, 20], [300, 10], [230, 60], [200, 140], [140, 170], [60, 140], [20, 60], [-60, 40], [-110, 110],
      [-100, 220], [-60, 320]],
  },
  {
    id: 'copperback', name: 'Copperback Canyon', place: 'Red mesa desert', theme: 'canyon', width: 13, runoff: 12, laps: 3,
    points: [[0, 0], [260, -20], [340, 20], [320, 95], [220, 110], [185, 170], [240, 230], [380, 220], [470, 170],
      [530, 240], [490, 330], [330, 365], [150, 350], [40, 300], [-40, 330], [-125, 300], [-135, 215], [-60, 170],
      [-85, 90], [-60, 20]],
  },
  {
    id: 'frostvale', name: 'Frostvale Loop', place: 'Glacier pass', theme: 'alpine', width: 14, runoff: 13, laps: 3,
    points: [[0, 0], [500, 0], [565, 40], [545, 110], [480, 125], [470, 175], [560, 225], [585, 305], [520, 365],
      [380, 372], [300, 320], [220, 372], [80, 382], [0, 335], [-30, 250], [30, 190], [20, 120], [-40, 70]],
  },
  {
    id: 'lanternport', name: 'Lanternport Nights', place: 'Harbour street circuit', theme: 'harbor', width: 13, runoff: 3, laps: 3,
    waterSide: 'north',
    points: [[0, 0], [290, 0], [310, 20], [310, 140], [330, 160], [450, 160], [470, 180], [470, 320], [450, 340],
      [210, 340], [190, 320], [190, 240], [170, 220], [70, 220], [50, 240], [50, 320], [30, 340], [-70, 340],
      [-90, 320], [-90, 20], [-70, 0]],
  },
  {
    id: 'mossdeep', name: 'Mossdeep Stage', place: 'Old-growth forest', theme: 'forest', width: 12, runoff: 11, laps: 3,
    points: [[0, 0], [120, -40], [240, -20], [300, 50], [380, 60], [440, 0], [520, 30], [530, 130], [450, 190],
      [470, 270], [400, 330], [290, 300], [230, 350], [120, 340], [60, 270], [100, 200], [40, 140], [-40, 170],
      [-90, 110], [-60, 30]],
  },
  {
    id: 'halcyon', name: 'Halcyon Speedbowl', place: 'Lakeside superspeedway', theme: 'bowl', width: 17, runoff: 12, laps: 4,
    points: [[0, 0], [400, 0], [540, 30], [600, 130], [560, 240], [440, 290], [340, 270], [300, 220], [250, 230],
      [220, 290], [80, 300], [-40, 260], [-90, 150], [-60, 50]],
  },
];

export function circuitById(id) {
  return CIRCUITS.find((c) => c.id === id) || CIRCUITS[0];
}
