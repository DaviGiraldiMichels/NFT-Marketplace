import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as chromeLauncher from 'chrome-launcher';
import lighthouse from 'lighthouse';

const BASE_URL = 'http://localhost:4173';
const TARGETS = [
  { name: 'home', url: `${BASE_URL}/` },
  { name: 'detail', url: `${BASE_URL}/nfts/emerald-ape-042` },
];
const PROFILES = ['mobile', 'desktop'];
const RUNS_PER_PAIR = 3;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Preview server did not respond at ${url}`);
}

async function main() {
  const outDir = path.resolve('docs/lighthouse');
  await fs.mkdir(outDir, { recursive: true });

  const preview = spawn('npx', ['vite', 'preview', '--port', '4173', '--strictPort'], {
    stdio: 'ignore',
    shell: true,
  });

  try {
    await waitForServer(BASE_URL);
    const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless=new', '--no-sandbox'] });

    const summary = {
      generatedAt: new Date().toISOString(),
      nodeVersion: process.version,
      runsPerPair: RUNS_PER_PAIR,
      results: {},
    };

    try {
      for (const target of TARGETS) {
        for (const profile of PROFILES) {
          const runs = [];
          for (let i = 1; i <= RUNS_PER_PAIR; i++) {
            const flags = {
              port: chrome.port,
              output: ['json', 'html'],
              onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
              formFactor: profile,
              screenEmulation:
                profile === 'desktop'
                  ? { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false }
                  : { mobile: true, width: 390, height: 844, deviceScaleFactor: 2, disabled: false },
              throttlingMethod: 'simulate',
            };

            const runnerResult = await lighthouse(target.url, flags);
            const lhr = runnerResult.lhr;
            const scores = {
              performance: Math.round((lhr.categories.performance?.score ?? 0) * 100),
              accessibility: Math.round((lhr.categories.accessibility?.score ?? 0) * 100),
              bestPractices: Math.round((lhr.categories['best-practices']?.score ?? 0) * 100),
              seo: Math.round((lhr.categories.seo?.score ?? 0) * 100),
              lcpMs: Math.round(lhr.audits['largest-contentful-paint']?.numericValue ?? 0),
              cls: Number((lhr.audits['cumulative-layout-shift']?.numericValue ?? 0).toFixed(4)),
              tbtMs: Math.round(lhr.audits['total-blocking-time']?.numericValue ?? 0),
            };
            runs.push(scores);

            if (i === RUNS_PER_PAIR) {
              await fs.writeFile(
                path.join(outDir, `${target.name}-${profile}.report.html`),
                runnerResult.report[1],
              );
              await fs.writeFile(
                path.join(outDir, `${target.name}-${profile}.report.json`),
                runnerResult.report[0],
              );
            }
          }

          summary.results[`${target.name}_${profile}`] = {
            runs,
            median: {
              performance: median(runs.map((r) => r.performance)),
              accessibility: median(runs.map((r) => r.accessibility)),
              bestPractices: median(runs.map((r) => r.bestPractices)),
              seo: median(runs.map((r) => r.seo)),
              lcpMs: median(runs.map((r) => r.lcpMs)),
              cls: median(runs.map((r) => r.cls)),
              tbtMs: median(runs.map((r) => r.tbtMs)),
            },
          };
        }
      }
    } finally {
      await chrome.kill();
    }

    await fs.writeFile(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    preview.kill();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
