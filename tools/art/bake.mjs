// node tools/art/bake.mjs <work dir> [samples]  -> assets/light.bin, plus raw maps for pack.py
import { writeFileSync, mkdirSync } from 'fs'; import { execFileSync } from 'child_process';
import { buildPark, buildOutside, PARAPET, PALMS, HOUSE, SUN_DIR } from '../../game/world.js'; import { AREA, WAVE, FRONT, KICK, BLOCKS } from '../../game/park.js';
const dir = process.argv[2], spp = process.argv[3] || '128', here = new URL('.', import.meta.url).pathname; mkdirSync(dir, { recursive: true });
const H = HOUSE, boxes = [...BLOCKS.map(b => [b.x, b.y, b.z, b.hx, b.hy, b.hz]), ...PARAPET, [H.x, H.h / 2 - 0.4, H.z, H.hx, H.h / 2 + 0.1, H.hz], [H.x + H.over / 2, H.h - 0.2 + H.roof, H.z, H.hx + H.over / 2 + 0.3, H.roof / 2, H.hz + 0.5]];
const F = v => { const s = String(+v.toFixed(6)); return (/[.e]/.test(s) ? s : s + '.') + 'f'; }, PW = 1024;
writeFileSync(dir + '/geom.h', `#define AX ${F(AREA.x)}\n#define AZ ${F(AREA.z)}\n#define WAVE_L ${F(WAVE.l)}\n#define FRONT_L ${F(FRONT.l)}\n#define FRONT_TOE ${F(FRONT.toe)}\n#define KICK_L ${F(KICK.l)}\n#define SUNX ${F(SUN_DIR[0])}\n#define SUNY ${F(SUN_DIR[1])}\n#define SUNZ ${F(SUN_DIR[2])}\n#define SUN_R 0.012f\n#define SUN_E 13.0f,8.4f,4.9f\n#define PW ${PW}\n#define PH ${Math.round(PW * AREA.z / AREA.x)}\n#define NBOX ${boxes.length}\nstatic const float BOXES[][6]={${boxes.map(b => `{${b.map(F)}}`)}};\n#define NPALM ${PALMS.length}\nstatic const float PALM[][5]={${PALMS.map((p, i) => `{${[...p, Math.sin(i * 2.4) * 0.7, Math.cos(i * 1.7) * 0.7].map(F)}}`)}};\n`);
const pts = []; for (const m of [buildPark(), buildOutside()]) for (let i = 0; i < m.count; i++) if (!m.plan[i]) pts.push(...m.p.slice(i * 3, i * 3 + 3), ...m.n.slice(i * 3, i * 3 + 3));
writeFileSync(dir + '/verts.f32', Buffer.from(new Float32Array(pts).buffer)); console.log('vertices to light:', pts.length / 6, 'plan', PW, Math.round(PW * AREA.z / AREA.x));
execFileSync('gcc', ['-O3', '-march=native', '-ffast-math', '-fopenmp', '-I', dir, here + 'bake.c', '-lm', '-o', dir + '/bake'], { stdio: 'inherit' });
execFileSync(dir + '/bake', [dir + '/sky.raw', dir, spp], { stdio: 'inherit' });
