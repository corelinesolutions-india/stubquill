import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const require = createRequire(import.meta.url);
let playwright;
for (const p of ["playwright", "/usr/local/lib/node_modules/playwright", "/home/box/.npm-global/lib/node_modules/playwright", "/workspace/site10-research/enc/node_modules/playwright"]) {
  try { playwright = require(p); break; } catch {}
}
if (!playwright) throw new Error("Playwright not found");

const mime = { ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const server = http.createServer((req, res) => {
  const f = path.join(process.cwd(), req.url.slice(1));
  if (fs.existsSync(f) && fs.statSync(f).isFile()) {
    res.writeHead(200, { "Content-Type": mime[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  } else {
    res.writeHead(404); res.end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;

const browser = await playwright.chromium.launch({ executablePath: "/opt/google/chrome-157/chrome" });
const page = await browser.newPage();

// 1. OG image 1200x630
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`<!doctype html><html><head><style>
@font-face { font-family: "Sora"; font-weight: 700; src: url("http://127.0.0.1:${port}/fonts/sora-latin-700-normal.woff2") format("woff2"); }
@font-face { font-family: "Albert Sans"; font-weight: 500; src: url("http://127.0.0.1:${port}/fonts/albert-sans-latin-500-normal.woff2") format("woff2"); }
@font-face { font-family: "Albert Sans"; font-weight: 700; src: url("http://127.0.0.1:${port}/fonts/albert-sans-latin-700-normal.woff2") format("woff2"); }
* { box-sizing: border-box; margin: 0; padding: 0; }
body {
  width: 1200px; height: 630px; background: #E4E1F0; color: #1C2430;
  font-family: "Albert Sans", sans-serif; display: flex; align-items: center; justify-content: space-between;
  padding: 54px 64px; gap: 48px;
}
.left { flex: 1; display: flex; flex-direction: column; gap: 20px; }
.brand { font-family: "Sora", sans-serif; font-weight: 700; font-size: 30px; color: #4338A8; letter-spacing: -0.02em; }
h1 { font-family: "Sora", sans-serif; font-weight: 700; font-size: 54px; line-height: 1.08; letter-spacing: -0.03em; color: #1C2430; }
.sub { font-size: 24px; line-height: 1.4; color: #4B4660; max-width: 480px; }
.cta {
  display: inline-flex; align-items: center; justify-content: center; align-self: flex-start;
  background: #4338A8; color: #FFFFFF; font-weight: 700; font-size: 22px;
  padding: 16px 28px; border-radius: 10px; margin-top: 8px;
}
.pad-wrap { position: relative; width: 470px; height: 500px; flex-shrink: 0; }
.copy-pink { position: absolute; inset: 0; transform: translate(18px, 18px); background: #F4C7D4; border: 1.5px solid #6B6480; border-radius: 4px; }
.copy-lav { position: absolute; inset: 0; transform: translate(10px, 10px); background: #D9D2EA; border: 1.5px solid #6B6480; border-radius: 4px; }
.sheet { position: relative; width: 100%; height: 100%; background: #FCFBF7; border: 1.5px solid #6B6480; border-radius: 4px; overflow: hidden; box-shadow: 0 12px 32px rgba(28,36,48,0.1); }
.stub { background: #F3F0FA; padding: 20px 26px 16px; display: flex; justify-content: space-between; align-items: center; border-bottom: 2px dashed #8A8299; }
.stub-title { font-family: "Sora", sans-serif; font-weight: 700; font-size: 24px; color: #4338A8; letter-spacing: 0.04em; }
.stub-num { font-weight: 700; font-size: 18px; color: #1C2430; }
.body { padding: 22px 26px; }
.row { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #C8C2D6; font-size: 17px; }
.row strong { font-weight: 700; }
.tot { margin-top: 24px; background: #F3F0FA; border-top: 2.5px solid #4338A8; padding: 14px 16px; display: flex; justify-content: space-between; font-size: 22px; font-weight: 700; color: #4338A8; }
.stamp {
  position: absolute; left: 26px; bottom: 26px; transform: rotate(-8deg);
  border: 2.5px solid #8E2447; color: #8E2447; font-family: "Sora", sans-serif;
  font-weight: 700; font-size: 18px; letter-spacing: 0.14em; padding: 5px 14px; border-radius: 4px;
}
</style></head><body>
  <div class="left">
    <div class="brand">Stubquill</div>
    <h1>Free invoice &amp; quote PDF pad</h1>
    <div class="sub">Whole-cent math, US / UK / CA / AU tax presets, Letter &amp; A4 PDFs. No sign-up, no watermark.</div>
    <div class="cta">Download sample PDF</div>
  </div>
  <div class="pad-wrap">
    <div class="copy-pink"></div>
    <div class="copy-lav"></div>
    <div class="sheet">
      <div class="stub"><span class="stub-title">INVOICE</span><span class="stub-num">No. 0042</span></div>
      <div class="body">
        <div class="row"><span>Logo sketches (3 × $120)</span><strong>$360.00</strong></div>
        <div class="row"><span>Menu board design</span><strong>$260.00</strong></div>
        <div class="row"><span>Print-ready files (2 × $45)</span><strong>$90.00</strong></div>
        <div class="tot"><span>Balance due</span><span>$710.00</span></div>
      </div>
      <div class="stamp">SAMPLE</div>
    </div>
  </div>
</body></html>`, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: "og.jpg", type: "jpeg", quality: 92 });

// 2. Icons 512x512 and 192x192 from favicon.svg
const svgMarkup = fs.readFileSync("favicon.svg", "utf8");
for (const sz of [512, 192]) {
  await page.setViewportSize({ width: sz, height: sz });
  await page.setContent(`<!doctype html><html><body style="margin:0;width:${sz}px;height:${sz}px;display:flex;align-items:center;justify-content:center;background:#E4E1F0;">${svgMarkup.replace('width="64" height="64"', `width="${sz}" height="${sz}"`)}</body></html>`);
  await page.screenshot({ path: `icon-${sz}.png`, type: "png" });
}

await browser.close();
server.close();
console.log("Generated og.jpg, icon-192.png, icon-512.png");
