// contact sheet: node tools/sheet.mjs out.jpg cols line line ...
import { createRequire } from 'module'; import fs from 'fs'; const { chromium } = createRequire('/')('playwright');
const [out, cols, ...lines] = process.argv.slice(2); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 480, height: 270 } }); p.on('pageerror', e => console.log('PAGE ERROR', e.message, e.stack?.split('\n')[1]));
await p.goto('http://localhost:8080/index.html#still'); await p.waitForFunction(() => window.handplant); await p.addStyleTag({ content: 'main{display:none!important}' });
const url = await p.evaluate(async ([cols, lines]) => {
  const g = window.handplant, W = 480, H = 270, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = W * cols; c.height = H * lines.length; window.LOG = [];
  for (let r = 0; r < lines.length; r++) { const i = lines[r]; g.demo.i = i - 1; g.demo.next(); const secs = g.demo.line.secs; let t = 0; const ev = [];
    for (let k = 0; k < cols; k++) { const to = secs * (k + 0.5) / cols; while (t < to) { const s0 = g.skater; g.tick(1 / 60); t += 1 / 60; const n = s0.combo.names.join('+'); if (n && ev.at(-1)?.[1] !== n) ev.push([t.toFixed(2), n]); if (s0.bail > 0.85) ev.push([t.toFixed(2), 'BAIL']); }
      g.post.render(g.scene, g.cam); x.drawImage(g.renderer.domElement, k * W, r * H, W, H); x.fillStyle = '#fff'; x.font = '18px sans-serif'; x.fillText(`${i} ${t.toFixed(1)}s v${g.skater.speed.toFixed(1)}`, k * W + 8, r * H + 22); }
    LOG.push([i, g.demo.line.name, ev]); }
  return [c.toDataURL('image/jpeg', 0.85), LOG]; }, [+cols, lines.map(Number)]);
fs.writeFileSync(out, Buffer.from(url[0].split(',')[1], 'base64')); for (const l of url[1]) console.log(JSON.stringify(l)); await b.close();
