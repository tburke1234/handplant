// The weapons: what each one does. modes.js decides who gets hit, weapons.js draws them.
export const ARMS = {
  gun: { name: 'Pistol', brief: 'Point and hold to shoot', act: 'Shoot', cool: 0.24, speed: 44, fall: 0, hurt: 1, push: 2.4, cone: 0.1, life: 1.2 },
  bow: { name: 'Bow', brief: 'Pull back, then let go', act: 'Draw', cool: 0.3, speed: 38, fall: 7, hurt: 2, push: 4.2, cone: 0.12, life: 2.6 },
  sword: { name: 'Sword', brief: 'Swing it. The trigger leaps at them', act: 'Swing', cool: 0.42, hurt: 2, push: 4.8, reach: 2.1, cone: 0.95 },
};
export const KINDS = Object.keys(ARMS), DRAW = 0.55;      // seconds to pull a bow right back
export const paceOf = (kind, draw = 1) => ARMS[kind].speed * (kind === 'bow' ? 0.45 + 0.55 * draw : 1);
