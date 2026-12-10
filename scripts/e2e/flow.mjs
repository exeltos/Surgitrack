#!/usr/bin/env node
/**
 * End-to-end test of the main flow, through the real screens: a department sends a Set to Sterilization,
 * Sterilization receives, washes, prepares, packs, loads the sterilizer, records the cycle, releases and
 * delivers it, and the department finds it ready. Then the other paths: a barcode scanner opening an item where it
 * is (a receipt signed by someone of another department, with the reason), a failed indicator sending a whole load
 * back, an expired Set shown as expired, and the admin replacing an instrument from Stock and ordering a lost one.
 * Three people, each in their own browser, work on one hospital
 * (the screens harness's mocked Supabase, see scripts/screens/mock-supabase.mjs); what the app saved is checked
 * in that database after each step. The database's own rules (row security, triggers) are covered by
 * supabase/tests.
 *
 *   node scripts/e2e/flow.mjs [--rebuild] [--headed] [--out dir]
 *
 * Exits 1 on the first failed step, with a screenshot and the visible buttons of each browser in --out.
 */
import {spawnSync} from 'node:child_process';
import {createServer} from 'node:http';
import {existsSync, mkdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import {dirname, extname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {chromium} from 'playwright';
import {
  ACCOUNTS,
  ORG_ID,
  STORAGE_KEY,
  SUPABASE_URL,
  createDatabase,
  fakeSession,
  handleRealtime,
  handleSupabase,
  HANDOVER_PASSWORD,
} from '../screens/mock-supabase.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const CACHE = join(ROOT, 'node_modules/.cache/surgitrack-e2e');
const DIST = join(CACHE, 'dist');
const argv = process.argv.slice(2);
const flag = name => argv.includes(`--${name}`);
const outAt = argv.indexOf('--out');
const OUT = resolve(outAt >= 0 ? argv[outAt + 1] : join(CACHE, 'out'));

// ---------- build, data, server
function build() {
  if (!flag('rebuild') && existsSync(join(DIST, 'index.html'))) return;
  console.log('Building the app…');
  const result = spawnSync(
    process.execPath,
    [join(ROOT, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', DIST, '--emptyOutDir', '--logLevel', 'warn'],
    {
      cwd: ROOT,
      stdio: 'inherit',
      env: {
        ...process.env,
        VITE_SUPABASE_URL: SUPABASE_URL,
        VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_placeholder',
      },
    },
  );
  if (result.status !== 0) throw new Error('vite build failed');
}

async function loadSeed() {
  const esbuild = await import('esbuild');
  const outfile = join(CACHE, 'seed.mjs');
  mkdirSync(CACHE, {recursive: true});
  await esbuild.build({
    entryPoints: [join(ROOT, 'scripts/screens/seed-entry.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile,
    jsx: 'automatic',
    define: {'import.meta.env': '{}'},
    logLevel: 'warning',
  });
  const mod = await import(`${pathToFileURL(outfile).href}?t=${Date.now()}`);
  return mod.buildSeed(ORG_ID, 1);
}

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};
function serve() {
  const server = createServer((req, res) => {
    let file = join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(DIST) || !existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html');
    res.writeHead(200, {'content-type': TYPES[extname(file)] || 'application/octet-stream'});
    res.end(readFileSync(file));
  });
  return new Promise(ok => server.listen(0, '127.0.0.1', () => ok(server)));
}

// ---------- one person in their own browser
async function person(browser, base, db, role) {
  const account = ACCOUNTS[role];
  const context = await browser.newContext({
    viewport: {width: 1440, height: 900},
    locale: 'el-GR',
    timezoneId: 'Europe/Athens',
    reducedMotion: 'reduce',
  });
  await context.addInitScript(
    ({key, session}) => {
      if (sessionStorage.getItem('__e2e_init')) return;
      sessionStorage.setItem('__e2e_init', '1');
      localStorage.setItem('surgitrack-lang', 'el');
      localStorage.setItem(key, JSON.stringify(session));
      // No "what's new", day briefing or screen guides in the way.
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      localStorage.setItem(`surgitrack-seen-version:${session.user.id}`, '999.0.0');
      localStorage.setItem(`surgitrack-briefing-seen:${session.user.id}`, today);
      localStorage.setItem(`surgitrack-screen-guides:${session.user.id}`, JSON.stringify({off: true, screens: []}));
    },
    {key: STORAGE_KEY, session: fakeSession(account)},
  );
  await context.route(
    url => url.hostname.endsWith('.supabase.co'),
    async route => {
      const r = route.request();
      await route.fulfill(
        handleSupabase(db, account, {method: r.method(), url: r.url(), headers: r.headers(), body: r.postData()}),
      );
    },
  );
  await context.route(
    url => !['127.0.0.1', 'localhost'].includes(url.hostname) && !url.hostname.endsWith('.supabase.co'),
    route => route.abort('blockedbyclient'),
  );
  await context.routeWebSocket(/supabase\.co\/realtime/, ws => handleRealtime(ws));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('dialog', dialog => void dialog.accept());
  await page.goto(base + '#/');
  await settle(page);
  return {role, page, errors, context};
}

async function settle(page) {
  await page
    .waitForFunction(
      () => ![...document.querySelectorAll('.app-spinner-wrap')].some(el => !el.closest('.more-rows')),
      null,
      {
        timeout: 15000,
      },
    )
    .catch(() => undefined);
  await page.waitForLoadState('networkidle', {timeout: 5000}).catch(() => undefined);
}

/** Goes to a screen and waits for it. */
async function open(who, hash) {
  await who.page.evaluate(h => (location.hash = h), `#${hash}`);
  await settle(who.page);
}

/** Waits until this device has nothing left to save (the sync status in the top bar). */
async function saved(who) {
  await who.page.waitForFunction(() => !document.querySelector('.sync-chip.saving, .sync-chip.failed'), null, {
    timeout: 15000,
  });
  await who.page.waitForTimeout(800);
}

/** A hand-over signed by `account` (their user code and password), in the open receipt or delivery. */
async function signHandover(page, account) {
  await page.getByLabel('Κωδικός χρήστη').first().fill(account.email.split('@')[0]);
  await page.getByLabel('Συνθηματικό').first().fill(HANDOVER_PASSWORD);
  await page.getByRole('button', {name: 'Υπογραφή', exact: true}).first().click();
  await page.waitForTimeout(500);
}

/** Takes what the other devices saved (the app looks again when its window gets the focus). */
async function refresh(who) {
  await who.page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await who.page.waitForTimeout(1500);
  await settle(who.page);
}

// ---------- reporting
let stepNo = 0;
const people = [];
async function dump(label) {
  mkdirSync(OUT, {recursive: true});
  for (const who of people) {
    const file = join(OUT, `${String(stepNo).padStart(2, '0')}-${who.role.toLowerCase()}-${label}.png`);
    await who.page.screenshot({path: file}).catch(() => undefined);
    const buttons = await who.page
      .evaluate(() =>
        [...document.querySelectorAll('button, [role=tab], a[href]')]
          .filter(el => el.getClientRects().length && !el.closest('[inert]'))
          .map(el => (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 50))
          .filter(Boolean),
      )
      .catch(() => []);
    writeFileSync(
      file.replace(/\.png$/, '.txt'),
      `${await who.page.evaluate(() => location.hash)}\n${buttons.join('\n')}\n`,
    );
  }
}
async function step(name, run) {
  stepNo += 1;
  const started = Date.now();
  try {
    await run();
    console.log(`ok   ${String(stepNo).padStart(2)} ${name} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
  } catch (error) {
    const lines = String(error.message || error).split('\n');
    // Playwright's call log names the element it was waiting for.
    const waited = lines.find(line => /waiting for/.test(line));
    console.log(
      `FAIL ${String(stepNo).padStart(2)} ${name}\n     ${lines[0]}${waited ? `\n     ${waited.trim()}` : ''}`,
    );
    await dump('failed');
    console.log(`     screenshots and visible buttons in ${OUT}`);
    throw error;
  }
}
const expectEqual = (got, want, what) => {
  if (JSON.stringify(got) !== JSON.stringify(want))
    throw new Error(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
};

// ---------- the flow
async function main() {
  build();
  const seed = await loadSeed();
  const db = createDatabase(seed);
  /** One group saved together held these tables' rows, among them the Set and the record named. */
  const savedTogether = (tables, setId, recordId) => {
    const group = (db._groups || []).find(
      keys => keys.includes(`instrument_sets:${setId}`) && keys.some(key => key.endsWith(`:${recordId}`)),
    );
    if (!group) throw new Error(`${recordId} and the Set were not saved together`);
    for (const table of tables)
      if (!group.some(key => key.startsWith(`${table}:`)))
        throw new Error(`the group of ${recordId} has no ${table} row`);
  };
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({
    headless: !flag('headed'),
    ...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {}),
  });
  const row = (table, id) => db[table].find(r => r.id === id);
  let failed = false;
  try {
    // A complete Set of the department user's department, with no open issue on it or its instruments and
    // uses left (the sample hospital's problems, missing instruments, damage reports and used-up instruments,
    // have flows of their own).
    const members = id => db.instruments.filter(t => t.set_id === id && t.state !== 'RETIRED');
    const set = db.instrument_sets.find(
      s =>
        s.state === 'IN_DEPARTMENT' &&
        s.department === ACCOUNTS.DEPARTMENT.department &&
        members(s.id).length === s.expected,
    );
    if (!set) throw new Error('no complete Set in the department');
    const setId = set.id;
    const barcodes = new Set([set.barcode, ...members(setId).map(t => t.barcode)]);
    for (const issue of db.issues)
      if (issue.status === 'OPEN' && barcodes.has(issue.asset.split(' ')[0])) issue.status = 'RESOLVED';
    for (const tool of members(setId)) if (tool.max_uses) tool.uses = 0;
    if (set.max_uses) set.uses = 0;

    const department = await person(browser, base, db, 'DEPARTMENT');
    const sterilization = await person(browser, base, db, 'STERILIZATION');
    people.push(department, sterilization);

    await step(`Department sends ${set.barcode} to Sterilization`, async () => {
      expectEqual(set.state, 'IN_DEPARTMENT', 'state before');
      const {page} = department;
      await open(department, `/sets/${setId}`);
      await page.getByRole('button', {name: 'Προς Αποστείρωση'}).first().click();
      await page.getByPlaceholder('π.χ. PT-2026-00125').first().fill('PT-E2E-0001');
      await page.getByRole('button', {name: 'Καταμέτρηση', exact: true}).click();
      await page.getByRole('button', {name: 'Όλα παρόντα'}).click();
      await page.getByRole('button', {name: 'Επιβεβαίωση', exact: true}).click();
      await page.getByRole('button', {name: 'Υπογραφή καταμέτρησης'}).click();
      await page.getByText('Επιβεβαιώνω ότι χρησιμοποιήθηκε').click();
      await page.getByRole('button', {name: 'Αποστολή προς Αποστείρωση', exact: true}).last().click();
      await saved(department);
      expectEqual(row('instrument_sets', setId).state, 'PENDING_STERILIZATION', 'state saved');
    });

    /** The Sterilization queue row of the Set, and a click on one of its buttons. */
    const queueRow = () => sterilization.page.locator('.ster-work-row').filter({hasText: set.barcode}).first();

    await step('Sterilization receives it', async () => {
      const {page} = sterilization;
      await refresh(sterilization);
      await open(sterilization, '/sterilization');
      await queueRow().getByRole('button', {name: 'Παραλαβή', exact: true}).click();
      // The department's nurse hands it over and signs with their own code and password.
      await signHandover(page, ACCOUNTS.DEPARTMENT);
      await page.getByRole('button', {name: 'Χωρίς εμφανή απόκλιση'}).click();
      await page.getByRole('button', {name: 'Επιβεβαίωση φυσικής παραλαβής'}).click();
      await saved(sterilization);
      expectEqual(row('instrument_sets', setId).state, 'IN_WASHING', 'state saved');
      const receipt = db.receipts.find(r => r.asset_id === setId);
      if (!receipt) throw new Error('no receipt saved');
    });
    /** Opens a stage's queue on the Sterilization screen (its tab). */
    const queue = async name => {
      await open(sterilization, '/sterilization');
      await sterilization.page
        .getByRole('button', {name: new RegExp(`^${name}`)})
        .first()
        .click();
      await sterilization.page.waitForTimeout(400);
      // A sterilizer or washer test due today brings its card up in front: put it off, it is not this flow's.
      const later = sterilization.page.getByRole('button', {name: 'Αργότερα'});
      if (await later.isVisible().catch(() => false)) await later.click();
    };

    /** Ticks every check of the open stage dialog and completes the stage. */
    const passChecks = async () => {
      const {page} = sterilization;
      const modal = page.locator('.modal-backdrop').last();
      const boxes = modal.locator('input[type=checkbox]');
      for (let i = 0; i < (await boxes.count()); i++) await boxes.nth(i).check();
      await modal.getByRole('button', {name: 'Ολοκλήρωση · Επόμενο στάδιο'}).click();
    };

    await step('Sterilization washes it', async () => {
      await queue('Καθαρισμός');
      // Washing goes through a washer load: the rows are picked like the sterilizer's, only this item goes in.
      await sterilization.page.getByRole('button', {name: 'Αποεπιλογή όλων'}).click();
      await queueRow().locator('input[type=checkbox]').check();
      await sterilization.page.getByRole('button', {name: /^Φόρτωση πλυντηρίου · 1/}).click();
      const modal = sterilization.page.locator('.load-modal');
      await modal.getByLabel('Αριθμός κύκλου').fill('W-E2E-1');
      await modal.getByRole('button', {name: /^Ολοκλήρωση φόρτωσης · 1/}).click();
      await saved(sterilization);
      // In the washer: it waits in cleaning, under its load, until «Ολοκλήρωση πλύσης».
      expectEqual(row('instrument_sets', setId).state, 'IN_WASHING', 'in the washer');
      const group = sterilization.page.locator('.ster-load-group.in-washer', {hasText: 'W-E2E-1'});
      await group.getByRole('button', {name: 'Ολοκλήρωση πλύσης'}).click();
      const finish = sterilization.page.locator('.wash-finish-modal');
      await finish.getByLabel('Τιμή A0').fill('3000');
      await finish.getByRole('button', {name: 'Ολοκλήρωση πλύσης'}).click();
      await saved(sterilization);
      expectEqual(row('instrument_sets', setId).state, 'IN_PREPARATION', 'state saved');
    });

    await step('Sterilization checks its composition', async () => {
      const {page} = sterilization;
      await queue('Σύνθεση');
      await queueRow().getByRole('button', {name: 'Έλεγχος & Σύνθεση'}).click();
      const modal = page.locator('.modal-backdrop').last();
      await modal.locator('.prep-select-all-row').click();
      await modal.getByText('Ακεραιότητα & λειτουργικότητα').click();
      await modal.getByText('Σύνθεση & συναρμολόγηση').click();
      await modal.getByRole('button', {name: 'Ολοκλήρωση · Προς αποστείρωση'}).click();
      await saved(sterilization);
      expectEqual(row('instrument_sets', setId).state, 'IN_PACKAGING', 'state saved');
    });

    await step('Sterilization packs and labels it (3 months sterile)', async () => {
      const {page} = sterilization;
      await queue('Συσκευασία');
      await queueRow().getByRole('button', {name: 'Έλεγχος συσκευασίας'}).click();
      await page.getByRole('radio', {name: '3 μήνες'}).click();
      await passChecks();
      await saved(sterilization);
      expectEqual(row('instrument_sets', setId).state, 'IN_STERILIZATION', 'state saved');
    });

    let sterilizerCycle = '';
    // Beside its sterilizer a cycle shows its number only («Κύκλος 1» for A1).
    const shownCycle = () => new RegExp(`[Κκ]ύκλος #?${sterilizerCycle.replace(/^\D+/, '')}(?![\\d-])`);
    await step('Sterilization loads it into a sterilizer', async () => {
      const {page} = sterilization;
      await queue('Φόρτωση');
      await page.getByRole('button', {name: 'Αποεπιλογή όλων'}).click();
      await queueRow().locator('input[type=checkbox]').check();
      await page.getByRole('button', {name: /^Φόρτωση κλιβάνου · 1/}).click();
      // The cycle number is the sterilizer's letter with today's next number, already picked (A1).
      sterilizerCycle = await page.getByLabel('Αριθμός κύκλου').inputValue();
      if (!/^[A-Z]+\d+$/.test(sterilizerCycle)) throw new Error(`cycle number ${sterilizerCycle}`);
      // One cycle at a time: a cycle still in the sterilizer ends first, from the same dialog.
      const open = page.locator('.load-cycle-open');
      if (await open.isVisible()) {
        if (!(await page.getByRole('button', {name: 'Έναρξη κύκλου · 1'}).isDisabled()))
          throw new Error('a load started while the sterilizer still ran a cycle');
        await open.getByRole('button', {name: /^Τέλος κύκλου /}).click();
        await page.getByRole('button', {name: 'Τέλος κύκλου', exact: true}).click();
        await open.waitFor({state: 'detached'});
      }
      await page.getByRole('button', {name: 'Έναρξη κύκλου · 1'}).click();
      await saved(sterilization);
      const load = db.process_loads.find(l => l.cycle_number === sterilizerCycle);
      if (!load) throw new Error('no load saved');
      expectEqual(load.status, 'OPEN', 'load status');
    });

    await step('The cycle ends and passes', async () => {
      const {page} = sterilization;
      await queue('Στον κλίβανο');
      // The row of this load (the sample hospital has another load in the sterilizer).
      await page
        .locator('.sterilizer-rows tbody tr', {has: page.locator('small', {hasText: shownCycle()})})
        .getByRole('button', {name: 'Τέλος κύκλου', exact: true})
        .click();
      // It asks first: a cycle ended by mistake sends the load to release.
      await page.getByRole('dialog').getByRole('button', {name: 'Τέλος κύκλου', exact: true}).click();
      await saved(sterilization);
      expectEqual(row('instrument_sets', setId).state, 'AWAITING_RELEASE', 'state saved');
      const cycle = db.sterilization_cycles.find(c => c.asset_id === setId && c.cycle_number === sterilizerCycle);
      expectEqual(cycle?.result, 'PASSED', 'cycle result');
    });

    await step('Sterilization releases the load', async () => {
      const {page} = sterilization;
      await queue('Αποδέσμευση');
      // The load's own block: its release button.
      await page
        .locator('.ster-load-group', {has: page.locator('span', {hasText: shownCycle()})})
        .getByRole('button', {name: 'Αποδέσμευση'})
        .click();
      const modal = page.locator('.modal-backdrop').last();
      const load = db.process_loads.find(l => l.cycle_number === sterilizerCycle);
      await modal.getByText(`κύκλος ${load.cycle_number}`).waitFor();
      // The parts of the dialog (checks, the note, the load's content) never sit on top of each other, in a tall
      // window and in a laptop one: a picture can look fine while the boxes overlap.
      for (const size of [
        {width: 1440, height: 900},
        {width: 1366, height: 650},
      ]) {
        await page.setViewportSize(size);
        await page.waitForTimeout(200);
        const boxes = await modal
          .locator('.release-check-card, .cycle-note, .load-manifest')
          .evaluateAll(els => els.map(el => ({name: el.className, ...el.getBoundingClientRect().toJSON()})));
        if (boxes.length < 3) throw new Error(`the release dialog has ${boxes.length} of its 3 parts`);
        if (size.height >= 900) {
          // In a window of this size nothing in the dialog needs scrolling.
          const hidden = await modal.locator('.workflow-modal-body').evaluate(el => el.scrollHeight - el.clientHeight);
          if (hidden > 2) throw new Error(`the release dialog hides ${hidden}px of its content in a 1440×900 window`);
        }
        for (const [i, a] of boxes.entries())
          for (const b of boxes.slice(i + 1)) {
            const overlap =
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
            if (overlap)
              throw new Error(`in the release dialog (${size.width}×${size.height}) ${a.name} and ${b.name} overlap`);
          }
      }
      await page.setViewportSize({width: 1440, height: 900});
      // The «Report κύκλου» button (there when the cycle has readings) sits next to «Έντυπο», not in the middle.
      const prints = modal.locator('.release-actions .release-print');
      await prints.first().evaluate(el => el.after(el.cloneNode(true)));
      const [first, copy] = await Promise.all([prints.nth(0).boundingBox(), prints.nth(1).boundingBox()]);
      await prints.nth(1).evaluate(el => el.remove());
      if (!first || !copy || copy.x - (first.x + first.width) > 30)
        throw new Error('the Report button is not next to the Print button in the release dialog');
      // A long load: its content list scrolls inside its own box with the wheel; the dialog (as tall as its content)
      // still fits the window.
      const manifest = modal.locator('.load-manifest');
      await manifest.evaluate(el => {
        const row = el.querySelector(':scope > div');
        for (let i = 0; i < 30; i++) el.appendChild(row.cloneNode(true));
      });
      const dialogAfter = (await modal.locator('.load-release-modal').boundingBox())?.height ?? 0;
      if (dialogAfter > 900 - 16) throw new Error('a long load makes the release dialog taller than the window');
      if (!(await manifest.evaluate(el => el.scrollHeight > el.clientHeight + 2)))
        throw new Error('a long load does not scroll inside its own list');
      await manifest.hover();
      await page.mouse.wheel(0, 600);
      await page.waitForTimeout(300);
      const listScrolled = await manifest.evaluate(el => el.scrollTop);
      if (listScrolled < 50)
        throw new Error(`the content list of a long load did not scroll with the wheel (${listScrolled}px)`);
      await manifest.evaluate(el => {
        while (el.querySelectorAll(':scope > div').length > 2) el.lastElementChild?.remove();
        el.scrollTop = 0;
      });
      await modal.getByText('Φυσικές παράμετροι κύκλου αποδεκτές').click();
      await modal.getByText('Συσκευασίες στεγνές και ακέραιες').click();
      await modal.getByLabel('Χημικός δείκτης').selectOption('PASS');
      await modal.getByRole('button', {name: /^Αποδέσμευση φορτίου · 1/}).click();
      await saved(sterilization);
      expectEqual(row('instrument_sets', setId).state, 'READY_FOR_PICKUP', 'state saved');
      const release = db.sterilization_releases.find(r => r.asset_id === setId && r.load_id === load.id);
      expectEqual(release?.decision, 'RELEASED', 'release decision');
      // The release, its movement and the Set's new state went in one transaction (save_records_together).
      savedTogether(['sterilization_releases', 'movements', 'instrument_sets'], setId, release.id);
    });

    await step('The department sees it ready for pickup', async () => {
      const {page} = department;
      await refresh(department);
      await open(department, `/sets/${setId}`);
      await page.getByText('Έτοιμο για παραλαβή').first().waitFor();
    });

    await step('Sterilization delivers it to the department', async () => {
      const {page} = sterilization;
      await queue('Παράδοση');
      await queueRow().getByRole('button', {name: 'Παράδοση', exact: true}).click();
      // The department's nurse receives it and signs with their own code and password.
      await signHandover(page, ACCOUNTS.DEPARTMENT);
      await page.getByRole('button', {name: 'Ολοκλήρωση παράδοσης'}).click();
      await saved(sterilization);
      expectEqual(row('instrument_sets', setId).state, 'IN_DEPARTMENT', 'state saved');
      const delivery = db.deliveries.find(d => d.asset_id === setId);
      if (!delivery) throw new Error('no delivery saved');
      savedTogether(['deliveries', 'movements', 'instrument_sets'], setId, delivery.id);
    });

    await step('The department has it back, with its whole history', async () => {
      const {page} = department;
      await refresh(department);
      await open(department, `/sets/${setId}`);
      await page.getByText('Στο τμήμα').first().waitFor();
      const history = db.movements.filter(m => String(m.asset).startsWith(set.barcode)).length;
      if (history < 8) throw new Error(`only ${history} movements recorded for the Set`);
    });

    // ---------- beyond the main flow

    await step('A scanner opens a Set where it is: receipt', async () => {
      // A complete Set waiting at Sterilization, with no open issue (those have a flow of their own).
      const pending = db.instrument_sets.find(
        s =>
          s.state === 'PENDING_STERILIZATION' &&
          members(s.id).length === s.expected &&
          !db.issues.some(i => i.status === 'OPEN' && String(i.asset).startsWith(s.barcode)),
      );
      if (!pending) throw new Error('no complete Set waiting at Sterilization');
      const {page} = sterilization;
      await open(sterilization, '/sterilization');
      // A keyboard-wedge scanner types the barcode and Enter into the focused search field.
      await page.getByLabel('Αναζήτηση & σάρωση').click();
      await page.keyboard.type(pending.barcode);
      await page.keyboard.press('Enter');
      const modal = page.locator('.modal-backdrop').last();
      await modal.getByText(pending.barcode).first().waitFor();
      await signHandover(page, ACCOUNTS.DEPARTMENT);
      if (pending.department !== ACCOUNTS.DEPARTMENT.department) {
        // Signed by someone of another department: the receipt waits for the reason.
        const confirm = page.getByRole('button', {name: 'Επιβεβαίωση φυσικής παραλαβής'});
        if (await confirm.isEnabled()) throw new Error('receipt possible without the reason for another department');
        await modal
          .locator('.cross-department-reason select')
          .selectOption('Κάλυψη βάρδιας / απουσία προσωπικού του τμήματος');
      }
      await page.getByRole('button', {name: 'Χωρίς εμφανή απόκλιση'}).click();
      await page.getByRole('button', {name: 'Επιβεβαίωση φυσικής παραλαβής'}).click();
      await saved(sterilization);
      expectEqual(row('instrument_sets', pending.id).state, 'IN_WASHING', 'state saved');
    });

    await step('A failed indicator sends the whole load back', async () => {
      // A load of Sets (the sample also has one with single instruments).
      const load = db.process_loads.find(
        l =>
          l.kind === 'STERILIZATION' &&
          l.status === 'AWAITING_RELEASE' &&
          (l.items || []).every(i => i.assetKind === 'SET'),
      );
      if (!load) throw new Error('no load awaiting release');
      const ids = load.items.map(i => i.assetId);
      const {page} = sterilization;
      await queue('Αποδέσμευση');
      // The load's own block: its release button opens the dialog on that load.
      await page
        .locator('.ster-load-group', {hasText: load.cycle_number})
        .getByRole('button', {name: 'Αποδέσμευση'})
        .click();
      const modal = page.locator('.modal-backdrop').last();
      await modal.getByText(`κύκλος ${load.cycle_number}`).waitFor();
      await modal.getByLabel('Χημικός δείκτης').selectOption('FAIL');
      await modal.getByText('Ανεπιτυχής δείκτης').waitFor();
      // Release is refused while an indicator failed: only "not released" is left.
      if (await modal.getByRole('button', {name: /^Αποδέσμευση φορτίου · /}).isEnabled())
        throw new Error('release still possible with a failed indicator');
      await modal.getByRole('button', {name: 'Απόρριψη φορτίου'}).click();
      await saved(sterilization);
      expectEqual(row('process_loads', load.id).status, 'REPROCESS', 'load status');
      for (const id of ids) {
        // Back to the first stage after receipt (washing), never released.
        expectEqual(row('instrument_sets', id).state, 'IN_WASHING', `state of ${id}`);
        const release = db.sterilization_releases.find(r => r.asset_id === id && r.load_id === load.id);
        expectEqual(release?.decision, 'REPROCESS', `release decision of ${id}`);
      }
    });

    await step('An expired Set shows up as expired', async () => {
      // Its sterility ran out (the date the release gave it, moved into the past).
      const saved = row('instrument_sets', setId);
      saved.extra = {...(saved.extra || {}), sterileUntil: '2026-01-15'};
      saved.updated_at = new Date().toISOString();
      // The department sees it on its own list…
      await refresh(department);
      await open(department, '/department');
      const mine = department.page.locator('.department-asset-row, tr, li, a').filter({hasText: set.barcode}).first();
      await mine.getByText(/Έληξε/).first().waitFor();
      // …and Sterilization on the Expiry screen.
      await refresh(sterilization);
      await open(sterilization, '/expiry');
      await sterilization.page
        .locator('tr')
        .filter({hasText: set.barcode})
        .first()
        .getByText(/Έληξε/)
        .first()
        .waitFor();
    });

    const admin = await person(browser, base, db, 'ADMIN');
    people.push(admin);

    await step('Admin replaces an instrument from Stock', async () => {
      const {page} = admin;
      await open(admin, '/replacements');
      // The first instrument that needs replacing and has a Stock instrument of its kind.
      await page.getByRole('button', {name: /^Με απόθεμα/}).click();
      const box = page.locator('.replacements-fixed tbody input[type=checkbox]').first();
      const barcode = await box.getAttribute('aria-label');
      const out = db.instruments.find(t => t.barcode === barcode);
      if (!out) throw new Error(`no instrument ${barcode}`);
      const stockBefore = db.instruments.filter(t => t.state === 'IN_STOCK' && t.code === out.code).map(t => t.id);
      await box.check();
      await page.getByRole('button', {name: /^Αντικατάσταση από Απόθεμα \(1\)/}).click();
      await page.getByRole('button', {name: 'Αντικατάσταση', exact: true}).last().click();
      await saved(admin);
      // One Stock instrument of the same code went into a Set; the replaced one names it.
      const incoming = stockBefore.map(id => row('instruments', id)).find(t => t.state !== 'IN_STOCK');
      if (!incoming?.set_id) throw new Error('no Stock instrument went into a Set');
      const replacedBy = row('instruments', out.id).extra?.replacedBy ?? row('instruments', out.id).replaced_by;
      expectEqual(replacedBy, incoming.barcode, 'replaced by');
    });

    await step('Admin orders a lost instrument', async () => {
      const lost = db.instruments.find(t => t.state === 'LOST');
      if (!lost) throw new Error('no lost instrument');
      const before = new Set(db.purchase_orders.map(o => o.id));
      const {page} = admin;
      await open(admin, '/replacements');
      await page.getByRole('checkbox', {name: lost.barcode}).check();
      await page.getByRole('button', {name: 'Παραγγελία αγοράς'}).click();
      const dialog = page.getByRole('dialog', {name: 'Νέα παραγγελία αγοράς'});
      await dialog.getByText(lost.code).first().waitFor();
      await dialog.getByRole('button', {name: 'Καταχώριση παραγγελίας'}).click();
      await page.getByRole('button', {name: 'Καταχώριση', exact: true}).click();
      await saved(admin);
      const added = db.purchase_orders.filter(o => !before.has(o.id));
      expectEqual(added.length, 1, 'new purchase orders');
      const line = added[0].lines.find(l => l.code === lost.code);
      if (!line || !line.toolIds?.includes(lost.id)) throw new Error('the order does not name the lost instrument');
    });

    await step('The page of a sterilizer scrolls with the mouse wheel in a laptop window', async () => {
      // A window of 1366×768 minus the browser's bars: what a hospital PC shows. Setting scrollTop would pass even
      // for a panel the wheel cannot scroll, so the wheel is used.
      const {page} = admin;
      await page.setViewportSize({width: 1366, height: 650});
      await open(admin, '/sterilizers');
      await page
        .getByRole('button', {name: /Λεπτομέρειες/})
        .first()
        .click();
      // The last test of the sterilizer, at the bottom of its page.
      const tests = page.locator('.equipment-tests tbody tr').last();
      await tests.waitFor();
      const below = async () => (await tests.boundingBox())?.y ?? 0;
      const content = (await page.locator('.content').boundingBox())?.height ?? 0;
      if ((await below()) < content)
        throw new Error('the tests are on screen without scrolling: the window is too tall for this check');
      await page.mouse.move(700, 400);
      await page.mouse.wheel(0, 3000);
      await page.waitForTimeout(400);
      // The wheel moved the page, and the heading came into view (not only a panel inside it).
      const scrolled = await page.evaluate(() => document.querySelector('.content')?.scrollTop ?? 0);
      const after = await tests.boundingBox();
      if (scrolled < 50 || !after || after.y > 650)
        throw new Error(`the page of the sterilizer did not scroll with the mouse wheel (scrolled ${scrolled}px)`);
      await page.setViewportSize({width: 1440, height: 900});
    });

    if (process.env.E2E_LOOK) {
      // Exploring: open a screen for one person and keep its picture and buttons (E2E_LOOK=role:/route).
      const [role, hash] = process.env.E2E_LOOK.split(':');
      const who = people.find(p => p.role === role);
      await refresh(who);
      await open(who, hash);
      stepNo += 1;
      await dump('look');
    }
  } catch {
    failed = true;
  } finally {
    for (const who of people)
      if (who.errors.length) console.log(`${who.role} page errors:\n  ${who.errors.join('\n  ')}`);
    await browser.close();
    server.close();
  }
  process.exit(failed ? 1 : 0);
}

await main();
