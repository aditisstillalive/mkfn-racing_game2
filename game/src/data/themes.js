// Visual and surface themes for the circuits: ground, run-off, barrier style, scenery mix and lighting.
export const THEMES = {
  coast: {
    ground: '#5f8f3e', groundSpots: ['#6d9c47', '#557f37', '#78a852'], runoff: 'gravel', verge: 'grass', runoffColor: '#cdb98a',
    surface: 'asphalt', asphalt: '#3c3f45', kerb: ['#d7263d', '#f4f4f4'], line: '#f4f4f4', barrier: 'armco',
    props: { palm: 0.5, bush: 0.35, rock: 0.15 }, water: '#2f7fb5', night: false, tint: null, sky: '#bfe3ff',
  },
  canyon: {
    ground: '#c27c4a', groundSpots: ['#b56e3f', '#cf8b57', '#a8613a'], runoff: 'sand', verge: 'dirt', runoffColor: '#e2b57f',
    surface: 'asphalt', asphalt: '#45403c', kerb: ['#1f6fb2', '#f4f4f4'], line: '#f6e7c8', barrier: 'tyres',
    props: { mesa: 0.25, cactus: 0.45, rock: 0.3 }, water: null, night: false, tint: 'rgba(255,170,90,0.07)', sky: '#ffd9a8',
  },
  alpine: {
    ground: '#e8eef4', groundSpots: ['#dfe7ef', '#f4f8fb', '#cfdae5'], runoff: 'gravel', verge: 'snow', runoffColor: '#f7fbff',
    surface: 'asphalt', asphalt: '#4a5058', kerb: ['#2a9d8f', '#f4f4f4'], line: '#ffffff', barrier: 'snowbank',
    props: { snowpine: 0.75, rock: 0.25 }, water: null, night: false, tint: 'rgba(170,200,255,0.06)', sky: '#dfeaff',
  },
  harbor: {
    ground: '#23262e', groundSpots: ['#2a2e37', '#1e2128', '#30343e'], runoff: 'concrete', verge: 'concrete', runoffColor: '#3a3d45',
    surface: 'asphalt', asphalt: '#30333a', kerb: ['#ffbe0b', '#1d1d1d'], line: '#e8e8e8', barrier: 'concrete',
    props: { building: 0.8, lamp: 0.2 }, water: '#0f2740', night: true, tint: null, sky: '#0b1020',
  },
  forest: {
    ground: '#3e6b35', groundSpots: ['#35602d', '#4a7a3f', '#2f5528'], runoff: 'gravel', verge: 'grass', runoffColor: '#567d3a',
    surface: 'dirt', asphalt: '#8a6a48', kerb: ['#6b4f34', '#8d7454'], line: null, barrier: 'logs',
    props: { pine: 0.6, oak: 0.3, rock: 0.1 }, water: null, night: false, tint: 'rgba(20,60,10,0.05)', sky: '#cfe8c0',
  },
  bowl: {
    ground: '#4f8a43', groundSpots: ['#5a9a4d', '#467c3b', '#64a456'], runoff: 'gravel', verge: 'grass', runoffColor: '#5d9650',
    surface: 'asphalt', asphalt: '#383b41', kerb: ['#e63946', '#f1faee'], line: '#f1faee', barrier: 'concrete',
    props: { stand: 0.5, bush: 0.3, building: 0.2 }, water: null, night: false, tint: null, sky: '#c8e6ff',
  },
};
