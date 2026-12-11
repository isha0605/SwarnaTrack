/**
 * Builds docs/report/SwarnaTrack_Project_Report.pdf from report.html.
 *
 *   npm run report
 *
 * Personal / college details come from docs/report/details.json (edit that file, then rebuild).
 * Steps:
 *   1. fill {{PLACEHOLDERS}} and the integration-test table (tests/integration/results.md)
 *   2. render Mermaid figures in Chromium (Playwright)
 *   3. print the body (pages 1, 2, 3 …), find the page of every heading / caption with pypdf
 *   4. fill the Table of Contents, List of Figures and List of Tables
 *   5. print the front matter (pages i, ii, iii …) and merge both with pypdf
 */
import { readFileSync, writeFileSync, rmSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const OUT = path.join(here, 'SwarnaTrack_Project_Report.pdf');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---------- 1. placeholders ----------
const details = JSON.parse(readFileSync(path.join(here, 'details.json'), 'utf8'));
let html = readFileSync(path.join(here, 'report.html'), 'utf8');

const md = readFileSync(path.join(root, 'tests/integration/results.md'), 'utf8');
const rows = md
  .split('\n')
  .filter((l) => /^\|\s*\d+\s*\|/.test(l))
  .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
const passed = rows.filter((r) => /PASS/.test(r[2])).length;
const runLine = (md.match(/^Run: (.+)$/m) || [])[1] || '';
const rowsHtml = rows
  .map(([n, name, res]) => {
    const ok = /PASS/.test(res);
    return `<tr><td>${n}</td><td>${esc(name)}</td><td class="${ok ? 'pass' : 'fail'}">${ok ? 'Pass' : 'Fail'}</td></tr>`;
  })
  .join('');
const summary =
  `${passed} of ${rows.length} integration tests passed` +
  (runLine ? ` (run ${esc(runLine.replace(/`/g, ''))}).` : '.');

html = html
  .replace('{{INTEGRATION_ROWS}}', rowsHtml)
  .replace('{{INTEGRATION_SUMMARY}}', summary)
  .replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in details ? esc(details[k]) : m));

// written next to report.html so relative image paths keep working
const filled = path.join(here, '.report.filled.html');
writeFileSync(filled, html);

const work = mkdtempSync(path.join(tmpdir(), 'swarna-report-'));
const bodyPdf = path.join(work, 'body.pdf');
const frontPdf = path.join(work, 'front.pdf');

const pageStyle = (counterStyle, hideFirst) => `
  @page { @bottom-center { content: counter(page${counterStyle ? ', ' + counterStyle : ''});
          font-family: "Times New Roman", "Liberation Serif", serif; font-size: 11pt; } }
  ${hideFirst ? '@page :first { @bottom-center { content: none; } }' : ''}`;

const py = (code, ...args) => execFileSync('python3', ['-I', '-c', code, ...args], { encoding: 'utf8' });

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(filled).href, { waitUntil: 'load' });

  // ---------- 2. Mermaid ----------
  await page.addScriptTag({ path: require.resolve('mermaid/dist/mermaid.min.js', { paths: [root] }) });
  await page.evaluate(async () => {
    window.mermaid.initialize({
      startOnLoad: false,
      theme: 'neutral',
      fontFamily: '"Times New Roman", "Liberation Serif", serif',
      flowchart: { htmlLabels: true, useMaxWidth: true },
      er: { useMaxWidth: true },
      sequence: { useMaxWidth: true },
    });
    await window.mermaid.run({ querySelector: 'pre.mermaid' });
  });
  const failed = await page.$$eval('pre.mermaid', (els) => els.filter((e) => !e.querySelector('svg')).length);
  if (failed) throw new Error(`${failed} Mermaid diagram(s) failed to render`);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.complete || new Promise((r) => (i.onload = i.onerror = r)))));
  const broken = await page.$$eval('img', (imgs) => imgs.filter((i) => !i.naturalWidth).map((i) => i.getAttribute('src')));
  if (broken.length) throw new Error(`Missing images: ${broken.join(', ')}`);

  // ---------- 3. body ----------
  const styleBody = await page.addStyleTag({ content: pageStyle('', false) });
  await page.evaluate(() => (document.body.className = 'mode-body'));
  await page.pdf({ path: bodyPdf, preferCSSPageSize: true, printBackground: true });

  const pagesText = JSON.parse(
    py(
      'import sys,json\nfrom pypdf import PdfReader\nr=PdfReader(sys.argv[1])\nprint(json.dumps([p.extract_text() or "" for p in r.pages]))',
      bodyPdf,
    ),
  );
  const norm = (s) => s.replace(/\s+/g, '').toLowerCase();
  const normPages = pagesText.map(norm);
  const findPage = (needle) => {
    const n = norm(needle);
    const i = normPages.findIndex((t) => t.includes(n));
    if (i < 0) throw new Error(`Could not find "${needle}" in the body PDF`);
    return i + 1;
  };

  const entries = await page.evaluate(() => {
    const txt = (el) => el.textContent.replace(/\s+/g, ' ').trim();
    return {
      toc: [...document.querySelectorAll('#body [data-toc]')].map((el) => ({
        no: el.dataset.toc,
        chapter: el.tagName === 'H1',
        title: el.tagName === 'H1' ? el.dataset.title.replace(/&amp;/g, '&') : txt(el).replace(/^\S+\s+/, ''),
        search: txt(el),
      })),
      figs: [...document.querySelectorAll('#body figcaption')].map((el) => txt(el)),
      tabs: [...document.querySelectorAll('#body .tcap')].map((el) => txt(el)),
    };
  });

  const split = (caption) => {
    const m = caption.match(/^(?:Figure|Table) ([\d.]+):\s*(.*)$/);
    return { no: m[1], title: m[2], search: caption.slice(0, caption.indexOf(':') + 1) };
  };
  const toc = entries.toc.map((e) => ({ ...e, page: findPage(e.search) }));
  const figs = entries.figs.map(split).map((f) => ({ ...f, page: findPage(f.search) }));
  const tabs = entries.tabs.map(split).map((t) => ({ ...t, page: findPage(t.search) }));

  // ---------- 4. lists ----------
  await page.evaluate(
    ({ toc, figs, tabs }) => {
      const e = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
      document.getElementById('toc-body').innerHTML = toc
        .map((t) =>
          t.chapter
            ? `<tr class="toc-chap"><td>${e(t.no)}</td><td>${e(t.title)}</td><td>${t.page}</td></tr>`
            : `<tr class="toc-sec"><td></td><td>${e(t.no)} ${e(t.title)}</td><td>${t.page}</td></tr>`,
        )
        .join('');
      const list = (items) => items.map((f) => `<tr><td>${e(f.no)}</td><td>${e(f.title)}</td><td>${f.page}</td></tr>`).join('');
      document.getElementById('lof-body').innerHTML = list(figs);
      document.getElementById('lot-body').innerHTML = list(tabs);
    },
    { toc, figs, tabs },
  );

  // ---------- 5. front matter + merge ----------
  await styleBody.evaluate((n) => n.remove());
  await page.addStyleTag({ content: pageStyle('lower-roman', true) });
  await page.evaluate(() => (document.body.className = 'mode-front'));
  await page.pdf({ path: frontPdf, preferCSSPageSize: true, printBackground: true });

  const out = py(
    [
      'import sys',
      'from pypdf import PdfWriter, PdfReader',
      'w=PdfWriter()',
      'f=PdfReader(sys.argv[1]); b=PdfReader(sys.argv[2])',
      'for p in f.pages: w.add_page(p)',
      'for p in b.pages: w.add_page(p)',
      'n=len(f.pages)',
      'w.set_page_label(0, n-1, style="/r")',
      'w.set_page_label(n, n+len(b.pages)-1, style="/D", start=1)',
      'w.add_metadata({"/Title":"SwarnaTrack - Project Report","/Subject":"CRM and inventory system for Indian gold jewellery shops"})',
      'w.write(sys.argv[3])',
      'print(len(f.pages), len(b.pages))',
    ].join('\n'),
    frontPdf,
    bodyPdf,
    OUT,
  );
  const [nf, nb] = out.trim().split(' ').map(Number);
  console.log(`Front matter: ${nf} pages, body: ${nb} pages -> ${path.relative(root, OUT)}`);
  console.log(`Figures: ${figs.length}, tables: ${tabs.length}, TOC entries: ${toc.length}`);
} finally {
  await browser.close();
  rmSync(filled, { force: true });
  rmSync(work, { recursive: true, force: true });
}
