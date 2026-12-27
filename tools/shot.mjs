// one still from any camera: node tools/shot.mjs out.jpg line time w h fp|px,py,pz,tx,ty,tz(rel to rider) fov
import { createRequire } from 'module'; import fs from 'fs'; const { chromium } = createRequire('/')('playwright');
const [out, line, time, w, h, view, fov] = process.argv.slice(2); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: +w, height: +h } }); p.on('pageerror', e => console.log('PAGE ERROR', e.message, e.stack?.split('\n')[1]));
await p.goto('http://localhost:8080/index.html#still'); await p.waitForFunction(() => window.handplant); await p.waitForTimeout(500);
const url = await p.evaluate(([line, time, view, fov]) => { const g = window.handplant; g.demo.i = line - 1; g.demo.next(); for (let k = 0; k < time * 60; k++) g.tick(1 / 60); let c = g.cam; if (view === 'fp') { c = g.eye; } else if (view) { const v = view.split(',').map(Number), s = g.skater.pos; c.position.set(s.x + v[0], s.y + v[1], s.z + v[2]); c.lookAt(s.x + v[3], s.y + v[4], s.z + v[5]); } if (fov) { c.fov = fov; c.updateProjectionMatrix(); } g.post.render(g.scene, c); return g.renderer.domElement.toDataURL('image/jpeg', 0.92); }, [+line, +time, view, +fov]);
fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await b.close();
