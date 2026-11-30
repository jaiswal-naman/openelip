// Renders every .dc.html screen in light and dark with the design runtime.
// usage: node render.cjs <screensDir> <runtimeJs> <blobDir> <outDir> [only]
const path = require('path');
const fs = require('fs');
const { chromium } = require(require.resolve('@playwright/test', { paths: [process.cwd(), __dirname + '/../../web'] }));

const [screensDir, runtimeJs, blobDir, outDir, only] = process.argv.slice(2);
const ORIGIN = 'http://design.local';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };

(async () => {
  const browser = await chromium.launch();
  const files = fs.readdirSync(screensDir).filter((f) => f.endsWith('.dc.html') && (!only || f.includes(only))).sort();
  const report = [];
  for (const f of files) {
    const phone = f.startsWith('30-phone');
    const vp = phone ? { width: 390, height: 844 } : { width: 1440, height: 900 };
    for (const mode of ['light', 'dark']) {
      const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: phone ? 2 : 1 });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
      await page.route(ORIGIN + '/**', async (route) => {
        const u = new URL(route.request().url());
        let p = decodeURIComponent(u.pathname);
        let file;
        if (p.endsWith('/support.js')) file = runtimeJs;
        else if (p.startsWith('/_blob/')) {
          const id = p.slice(7);
          const hit = fs.readdirSync(blobDir).find((n) => n.startsWith(id));
          if (hit) file = path.join(blobDir, hit);
        } else file = path.join(screensDir, path.basename(p));
        if (!file || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'nf' });
        route.fulfill({ status: 200, contentType: types[path.extname(file)] || 'text/html', body: fs.readFileSync(file) });
      });
      await page.goto(`${ORIGIN}/${f}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(1200);
      const state = await page.evaluate((mode) => {
        const rs = document.querySelector('.rs');
        const sw = document.querySelector('.themesw');
        if (!rs) return 'no .rs';
        const isDarkScreen = rs.classList.contains('dark');
        // checkbox flips the screen's own default
        const wantChecked = mode === 'dark' ? !isDarkScreen : isDarkScreen;
        if (sw) sw.checked = wantChecked;
        else if (mode === 'dark') rs.classList.add('dark');
        // stop entrance animations so nothing is caught mid-fade
        const st = document.createElement('style');
        st.textContent = '*,*::before,*::after{animation-delay:0s!important;animation-duration:0s!important;transition:none!important}';
        document.head.appendChild(st);
        return 'ok';
      }, mode);
      await page.waitForTimeout(300);
      const dir = path.join(outDir, mode);
      fs.mkdirSync(dir, { recursive: true });
      const out = path.join(dir, f.replace('.dc.html', '.png'));
      await page.screenshot({ path: out, fullPage: true });
      report.push(`${mode} ${f} ${state} ${errors.length ? 'ERR ' + errors.join(' | ') : ''}`);
      await ctx.close();
    }
  }
  await browser.close();
  console.log(report.join('\n'));
})();
