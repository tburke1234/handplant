// Every trick in the game, as data. skater.js decides when; this says what.
// flips: roll turns, yaw turns, pitch turns. Tap again mid-flip to climb a tier.
export const FLIPS = {
  kick:    [['Kickflip', 150, 1, 0, 0], ['Double kickflip', 350, 2, 0, 0], ['Triple kickflip', 700, 3, 0, 0]],
  heel:    [['Heelflip', 150, -1, 0, 0], ['Double heelflip', 350, -2, 0, 0], ['Triple heelflip', 700, -3, 0, 0]],
  shove:   [['Pop shove-it', 120, 0, 0.5, 0], ['360 shove-it', 300, 0, 1, 0], ['540 shove-it', 600, 0, 1.5, 0]],
  fsshove: [['Frontside shove-it', 120, 0, -0.5, 0], ['Frontside 360 shove-it', 320, 0, -1, 0]],
  varial:  [['Varial kickflip', 220, 1, 0.5, 0], ['360 flip', 450, 1, 1, 0], ['Nightmare flip', 800, 2, 1.5, 0]],
  vheel:   [['Varial heelflip', 220, -1, -0.5, 0], ['Laser flip', 480, -1, -1, 0]],
  hard:    [['Hardflip', 260, 1, -0.5, 0], ['360 hardflip', 520, 1, -1, 0]],
  inward:  [['Inward heelflip', 260, -1, 0.5, 0], ['360 inward heelflip', 520, -1, 1, 0]],
  imp:     [['Impossible', 240, 0, 0, 1], ['Double impossible', 520, 0, 0, 2]],
};
// eight ways to flick, clockwise from up. Used by arrow keys, thumbstick, swipes and hand flicks alike.
const ROSE = ['imp', 'inward', 'heel', 'vheel', 'shove', 'varial', 'kick', 'hard'];
export const octant = (x, y) => Math.round(((Math.atan2(x, y) / (Math.PI * 2)) + 1) * 8) % 8;
export const flipFor = (x, y) => ROSE[octant(x, y)];

// grinds: how the board sits on the rail. yaw to the rail, pitch (+ nose up), slide along the deck
export const GRINDS = {
  '50-50 grind': [100, 0, 0, 0], '5-0 grind': [140, 0, 0.3, 0.2], Nosegrind: [160, 0, -0.3, -0.2],
  'Crooked grind': [200, 0.5, -0.24, -0.22], 'Smith grind': [220, 0.34, 0.2, 0.2], 'Feeble grind': [200, -0.36, 0.14, 0.2],
  Boardslide: [140, Math.PI / 2, 0, 0], Lipslide: [180, -Math.PI / 2, 0, 0], Noseslide: [170, Math.PI / 2, -0.12, -0.33], Tailslide: [190, -Math.PI / 2, 0.12, 0.33],
  Bluntslide: [300, -Math.PI / 2, 0.75, 0.36], 'Nosebluntslide': [340, Math.PI / 2, -0.75, -0.36],
};
const RAIL_ROSE = ['Nosegrind', 'Crooked grind', 'Lipslide', 'Smith grind', '5-0 grind', 'Tailslide', 'Boardslide', 'Noseslide'];
export const grindAim = (x, y) => RAIL_ROSE[octant(x, y)];
export function grindName(angle, weight, spun, drop) {            // no aim given: read it off the board and your hands
  if (angle < 0.5) return weight > 0.55 ? 'Nosegrind' : weight < -0.55 ? '5-0 grind' : '50-50 grind';
  if (angle < 1.1) return weight > 0.2 ? 'Crooked grind' : weight < -0.4 ? 'Smith grind' : 'Feeble grind';
  if (Math.abs(weight) > 0.55 && drop > 0.7) return weight > 0 ? 'Nosebluntslide' : 'Bluntslide';
  return weight > 0.55 ? 'Noseslide' : weight < -0.55 ? 'Tailslide' : spun ? 'Lipslide' : 'Boardslide';
}

// grabs: points, hand (0 left, 1 right, 2 both), along, across, then board roll and pitch
export const GRABS = {
  Indy: [130, 1, 0, 0.16, 0.45, 0], Melon: [130, 0, 0.02, -0.16, -0.45, 0], Nosegrab: [140, 0, 0.42, 0, 0, 0.35], Tailgrab: [140, 1, -0.42, 0, 0, -0.35],
  Mute: [160, 0, 0.2, 0.16, 0.6, 0.15], Stalefish: [180, 1, -0.2, -0.16, -0.5, 0.2], Method: [220, 0, 0.05, -0.16, -1.15, 0.2], Madonna: [220, 0, 0.36, 0.12, 0.3, 0.75],
  'Rocket air': [240, 2, 0.4, 0.09, 0, 0.8], Truckdriver: [240, 2, 0, 0.17, 0, 0.1],
};
export const LET_GO = { 'One-hander': 120, 'No-hander': 200, Airwalk: 260, Superman: 320 };

export const BOOK = [
  ['Pops', ['Ollie', 'Nollie', 'Fakie ollie', 'Boneless', 'Big air']],
  ['Flips', Object.values(FLIPS).flat().map(f => f[0])],
  ['Grinds', Object.keys(GRINDS)],
  ['Grabs', [...Object.keys(GRABS), ...Object.keys(LET_GO)]],
  ['Spins', ['180', '360', '540', '720', '900', 'Backflip', 'Frontflip', 'Corked 360']],
  ['Ground', ['Manual', 'Nose manual', 'One-hand manual', 'Powerslide', 'Wallride', 'Bowl carve', 'Kickturn']],
  ['Lip', ['Handplant', 'Wallplant', 'Axle stall', 'Nose stall', 'Tail stall', 'Rock to fakie', 'Frontside air', 'Backside air']],
  ['Gaps', ['Acid drop', 'Stair set', 'Ledge hop', 'Duck slap']],
];
export const TOTAL = BOOK.reduce((n, g) => n + g[1].length, 0);
