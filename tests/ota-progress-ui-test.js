'use strict';
/*
 * JOVQO Browser OTA progress-overlay regression test.
 * Bug: clicking 下载并更新 showed no progress bar — the panel lived
 * inside the re-rendered settings body, renderProgress silently
 * returned when it was gone, the notes Cancel button erased it, and
 * it sat below the fold. This test proves, with a minimal DOM stub
 * driving the real pages.js code, that the overlay:
 *   1. is shown synchronously (display:flex on document.body),
 *   2. is held by a module-level strong reference and re-attaches
 *      itself after being removed (simulated re-render),
 *   3. stays hidden when sent to background during progress, but
 *      force-reappears with the failure reason on terminal states,
 *   4. throttles paints (~10/s) but never delays terminal stages.
 * Plus static assertions: confirm handler shows the overlay BEFORE
 * invoking otaApply IPC, dismiss/cancel paths cannot silently erase
 * or stick, and the version is 1.0.6 everywhere it must be.
 * Run: node tests/ota-progress-ui-test.js   (exit 0 = all pass)
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const results = [];
function check(name, cond, detail = '') {
  results.push({ name, pass: !!cond });
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- minimal DOM stub -------------------------------------------------
function makeEl(tag) {
  const el = {
    tagName: tag, id: '', style: {}, textContent: '', innerHTML: '',
    disabled: false, isConnected: false, children: [], _qs: new Map(),
    classList: {
      _set: new Set(),
      add(c) { this._set.add(c); },
      remove(c) { this._set.delete(c); },
      contains(c) { return this._set.has(c); }
    },
    setAttribute() {},
    appendChild(child) { child.isConnected = true; el.children.push(child); return child; },
    querySelector(sel) {
      if (!el._qs.has(sel)) el._qs.set(sel, makeEl('div'));
      return el._qs.get(sel);
    },
    querySelectorAll(sel) {
      if (sel.includes('[data-stage]')) {
        if (!el._chips) el._chips = Array.from({ length: 6 }, () => makeEl('span'));
        return el._chips;
      }
      return [];
    }
  };
  return el;
}
const body = makeEl('body'); body.isConnected = true;
const documentStub = {
  body,
  createElement: (tag) => makeEl(tag),
  getElementById: () => null
};
const windowStub = {
  JovqoI18n: { t: (k) => k, getLang: () => 'zh-CN' },
  jovqoAPI: { setOverlayActive() {} }
};
const sandbox = {
  window: windowStub, document: documentStub, console,
  setInterval, clearInterval, setTimeout, clearTimeout
};
vm.runInNewContext(
  fs.readFileSync(path.join(ROOT, 'src/renderer/js/pages.js'), 'utf8'), sandbox);
const pages = windowStub.JovqoPages;
const otaUi = pages._otaUiForTest;

async function main() {
  // 1. Synchronous show: no await between call and visibility.
  otaUi.running = true; otaUi.version = '1.0.6';
  pages._showOtaOverlayForTest();
  check('overlay shown synchronously (display:flex)',
    otaUi.el && otaUi.el.style.display === 'flex');
  check('overlay appended to document.body (outside re-rendered settings)',
    otaUi.el.isConnected && body.children.includes(otaUi.el));
  check('overlay id is the dedicated progress overlay',
    otaUi.el.id === 'jovqo-ota-progress-overlay');

  // 2. Strong reference: simulated re-render removes it; next progress
  //    event re-attaches the SAME element instead of silently dropping.
  const elRef = otaUi.el;
  otaUi.el.isConnected = false;
  pages._renderOtaProgressForTest(
    { stage: 'downloading', percent: 42, downloaded: 420, total: 1000 }, true);
  check('removed overlay re-attaches itself on progress event',
    otaUi.el === elRef && otaUi.el.isConnected);
  check('percent painted', elRef.querySelector('#ota-percent').textContent === '42%');

  // 3. Background hide sticks during progress; terminal force-reshows.
  pages._hideOtaOverlayForTest();
  pages._renderOtaProgressForTest(
    { stage: 'downloading', percent: 55, downloaded: 550, total: 1000 }, true);
  check('hidden-to-background overlay stays hidden during download',
    otaUi.el.style.display === 'none');
  pages._finishOtaUiForTest('failed', '更新失败: boom (download_failed)');
  check('failure force-reappears even when hidden',
    otaUi.el.style.display === 'flex' && otaUi.finishedStage === 'failed');
  check('failure reason is displayed, not silent',
    elRef.querySelector('#ota-message').textContent.includes('download_failed'));
  check('close button visible after finish, abort hidden',
    elRef.querySelector('#ota-close-btn').style.display === ''
    && elRef.querySelector('#ota-abort-btn').style.display === 'none');

  // 4. Throttle: rapid non-terminal paints coalesce; terminal is instant.
  otaUi.running = true; otaUi.finishedStage = null; otaUi.message = '';
  otaUi.prog = { percent: 0, downloaded: 0, total: 1000, speed: null, eta: null, stage: 'downloading' };
  pages._showOtaOverlayForTest();
  pages._renderOtaProgressForTest({ stage: 'downloading', percent: 10 }, true);
  pages._renderOtaProgressForTest({ stage: 'downloading', percent: 20 });
  check('throttle: second rapid paint deferred',
    elRef.querySelector('#ota-percent').textContent === '10%');
  await sleep(160);
  check('throttle: deferred paint lands', 
    elRef.querySelector('#ota-percent').textContent === '20%');
  pages._renderOtaProgressForTest({ stage: 'downloading', percent: 30 }, true);
  pages._renderOtaProgressForTest({ stage: 'cancelled' });
  check('terminal stage paints immediately (not throttled)',
    otaUi.prog.stage === 'cancelled');

  // ---- static assertions on the confirm/cancel wiring ----
  const src = fs.readFileSync(path.join(ROOT, 'src/renderer/js/pages.js'), 'utf8');
  const applyIdx = src.indexOf('applyBtn.onclick');
  const showIdx = src.indexOf('showOtaOverlay();', applyIdx);
  const ipcIdx = src.indexOf('window.jovqoAPI.otaApply', applyIdx);
  check('confirm handler shows overlay BEFORE otaApply IPC',
    applyIdx >= 0 && showIdx > applyIdx && ipcIdx > showIdx);
  check('no silent missing-panel return left',
    !src.includes('if (!panel) return'));
  check('inline #ota-progress panel inside settings body is gone',
    !src.includes('id="ota-progress"'));
  check('dismiss button guarded while running',
    src.includes('if (otaUi.running) { showOtaOverlay(); return; } // never erase'));
  check('cancel failure shows reason and re-enables (no stuck cancelling)',
    src.includes("t('otaCancelFailed')") && src.includes('otaUi.cancelling = false;'));
  check('apply failure shows reason/detail',
    src.includes("applied.reason ? ' (' + applied.reason + ')'"));
  check('watchdog re-attaches + stall notice (no silent frozen bar)',
    src.includes('startOtaWatchdog') && src.includes("t('otaWaiting')"));
  const wm = fs.readFileSync(path.join(ROOT, 'src/main/window-manager.js'), 'utf8');
  check('main sends terminal cancelled/failed progress events',
    wm.includes("send({ stage: 'cancelled'") && wm.includes("send({ stage: 'failed'"));
  check('main cancel uses AbortController',
    wm.includes('new AbortController()') && wm.includes('this._otaAbort.abort()'));

  // ---- version 1.0.6 ----
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  check('package.json version 1.0.6', pkg.version === '1.0.6', pkg.version);
  const yml = fs.readFileSync(path.join(ROOT, '.github/workflows/release.yml'), 'utf8');
  check('release.yml example tag v1.0.6', yml.includes('e.g. v1.0.6'));

  const failed = results.filter((r) => !r.pass);
  console.log(`\n${results.length - failed.length}/${results.length} passed`);
  process.exit(failed.length ? 1 : 0);
}
main().catch((err) => { console.error(err); process.exit(1); });
