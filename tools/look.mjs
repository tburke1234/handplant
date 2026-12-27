// quick stills of the demo rider: node tools/look.mjs out-prefix line:time ...
import { createRequire } from 'module'; const { chromium } = createRequire('/')('playwright');
const [out, ...want] = process.argv.slice(2); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('console', m => /error|warn/i.test(m.type()) && console.log(m.type(), m.text().slice(0, 300))); p.on('pageerror', e => console.log('PAGE ERROR', e.message, e.stack?.split('\n')[1]));
await p.goto('http://localhost:8080/index.html#still'); await p.waitForFunction(() => window.handplant, null, { timeout: 60000 }); await p.addStyleTag({ content: 'main{display:none!important}' });
for (const w of want) {
  const [i, t] = w.split(':').map(Number);
  const info = await p.evaluate(([i, t]) => { const g = window.handplant, ev = []; g.demo.i = i - 1; g.demo.next(); for (let k = 0; k < t * 60; k++) { const ee = g.skater.events; g.tick(1 / 60); if (g.skater.combo.names.length) ev[0] = g.skater.combo.names.join('+'); } g.renderer.render(g.scene, g.cam); return { url: g.renderer.domElement.toDataURL('image/jpeg', 0.9), s: g.skater.pos.toArray().map(v => +v.toFixed(2)), v: g.skater.speed.toFixed(2), sup: g.skater.supported, ev, calls: g.renderer.info.render.calls, tris: g.renderer.info.render.triangles }; }, [i, t]);
  (await import('fs')).writeFileSync(`${out}-${i}-${t}.jpg`, Buffer.from(info.url.split(',')[1], 'base64')); delete info.url; console.log(w, JSON.stringify(info));
}
await b.close();
