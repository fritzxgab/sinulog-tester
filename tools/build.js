// Builds lib/rules.js, scanner/ and dashboard/ from a copy of the tracker's code and pages.
// Run: NODE_PATH=<folder with acorn> node tools/build.js <tracker backup folder>
const fs = require('fs'), path = require('path'), acorn = require('acorn');
const from = process.argv[2], root = path.join(__dirname, '..'), read = (f) => fs.readFileSync(path.join(from, f), 'utf8');
const out = (f, t) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), t); };
const PAGE = '1.9';                                                  // raise with every change to scanner, dashboard or lib

// ---------- 1. The rules: only the functions that are really used, without comments ----------
const PRESET = JSON.parse(fs.readFileSync(__dirname + '/preset.json', 'utf8')), PRESET_DAY = '2026-12-26';   // the locked layout, and the day it starts from here
const head = fs.readFileSync(__dirname + '/engine-head.js', 'utf8'), tail = fs.readFileSync(__dirname + '/engine-tail.js', 'utf8').replace('__PRESET__', () => JSON.stringify(PRESET)).split('__PRESET_DAY__').join(PRESET_DAY);
const decl = Object.create(null);
['Config', 'Helpers', 'Source', 'Scans', 'Deploy', 'Base', 'Walkins', 'Api', 'Roster'].forEach((f) => {
  let src = read('tracker-code/' + f + '.gs');
  if (f === 'Helpers') src = src.replace('new Date(+m[1], +m[2] - 1, +m[3])', "Utilities.parseDate(m[1] + '-' + m[2] + '-' + m[3])");
  acorn.parse(src, { ecmaVersion: 2022 }).body.forEach((n) => {
    const names = n.type === 'FunctionDeclaration' ? [n.id.name] : n.type === 'VariableDeclaration' ? n.declarations.map((d) => d.id.name) : [];
    names.forEach((k) => { decl[k] = { n, src, f, names }; });
  });
});
const ids = (node, set) => { if (!node || typeof node !== 'object') return set; if (Array.isArray(node)) { node.forEach((x) => ids(x, set)); return set; }
  if (node.type === 'Identifier') set.add(node.name); Object.keys(node).forEach((k) => { if (k !== 'type' && k !== 'start' && k !== 'end') ids(node[k], set); }); return set; };
const own = new Set(['loadTabs_', 'dutyDays_']);       // replaced, or left out on purpose
const want = [...ids(acorn.parse(head + tail, { ecmaVersion: 2022, sourceType: 'module' }), new Set())], keep = new Map();
while (want.length) { const k = want.pop(); if (own.has(k) || !decl[k] || keep.has(k)) continue; const d = decl[k]; d.names.forEach((x) => keep.set(x, d)); ids(d.n, new Set()).forEach((x) => want.push(x)); }
const strip = (src, node) => { const c = []; const text = src.slice(node.start, node.end); acorn.parse(text, { ecmaVersion: 2022, onComment: (b, t, s, e) => c.push([s, e]) });
  let o = '', p = 0; c.forEach(([s, e]) => { o += text.slice(p, s); p = e; }); return (o + text.slice(p)).replace(/[ \t]+$/gm, '').replace(/\n{2,}/g, '\n'); };
const seen = new Set(), body = [];
Object.keys(decl).forEach((k) => { const d = keep.get(k); if (!d || seen.has(d.n)) return; seen.add(d.n); body.push(strip(d.src, d.n)); });
const release = (read('tracker-code/Config.gs').match(/version: '([\d.]+)'/) || [])[1];
out('lib/rules.js', '// Made by tools/build.js from the tracker\'s own rules (back end ' + release + '). Don\'t edit by hand.\n' + head + body.join('\n') + tail.replace('__RULES__', release));

// ---------- Firebase's own files, kept here so the pages can start with no signal ----------
const FB = ['app', 'auth', 'firestore'], fbDir = path.dirname(require.resolve('firebase/package.json'));
FB.forEach((n) => out('lib/fb/firebase-' + n + '.js', fs.readFileSync(path.join(fbDir, 'firebase-' + n + '.js'), 'utf8').replace(/https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-app\.js/g, './firebase-app.js').replace(/\n?\/\/# sourceMappingURL=.*\s*$/, '\n')));

// ---------- The Summary: Tester never reads the masterlist, so its numbers and people are made up. The words and groups are the tracker's own (Summary.gs) ----------
const tmp = path.join(require('os').tmpdir(), 'tester-summary-' + process.pid + '.json');
require('child_process').execFileSync(process.execPath, [path.join(from, 'checks/summary sample data.js'), path.join(from, 'tracker-code'), path.join(from, 'checks/new year test.js'), tmp]);
const sample = JSON.parse(fs.readFileSync(tmp, 'utf8')); fs.unlinkSync(tmp);
let who = 0;
sample.full.checks.forEach((g) => g.items.forEach((x) => { who++; x[0] = 'Pretend ' + String(who).padStart(3, '0') + ' (TEST)'; x[1] = 'pretend' + who + '@example.com'; }));
sample.full.masterlist = '';
out('lib/sample.js', '// Made by tools/build.js. Made-up numbers and people for the Summary; the words come from the tracker (back end ' + release + ').\nexport const SAMPLE = ' + JSON.stringify(sample) + ';\n');
const LIB = ['../lib/bridge.js', '../lib/rules.js', '../lib/stats.js', '../lib/sample.js', '../lib/mods.js'].concat(fs.readdirSync(path.join(root, 'mods')).filter((f) => f.endsWith('.js')).map((f) => '../mods/' + f)).concat(FB.map((n) => '../lib/fb/firebase-' + n + '.js'));

// ---------- 2. The pages ----------
const swap = (t, a, b, n) => { const c = t.split(a).length - 1; if (c !== (n || 1)) throw new Error('Expected ' + (n || 1) + ' of: ' + a.slice(0, 70) + ' … found ' + c); return t.split(a).join(b); };
const cut = (t, a, z, b) => { const i = t.indexOf(a), j = t.indexOf(z, i); if (i < 0 || j < 0) throw new Error('Not found: ' + a.slice(0, 60)); return t.slice(0, i) + b + t.slice(j); };
const noComment = (t, label) => { const i = t.indexOf('<!--'), j = t.indexOf('-->', i) + 3; return t.slice(0, i) + '<!--\n  Sinulog Tester ' + label + ' v' + PAGE + '. A test copy, saved in Firebase (project sinulog-tester). It never reaches the real tracker.\n  Made by tools/build.js. Change tools/build.js, not this file.\n-->' + t.slice(j); };
const signin = (done) => `async function showSignInButton(target) {
  target.innerHTML = '<button class="dark" style="min-height:46px;padding:10px 18px">Sign in with Google</button><p class="err hidden"></p>';
  bridge().catch(() => {});                                        // ready before the tap, so the Google window is not blocked
  target.firstChild.onclick = async () => {
    const err = target.lastChild; err.classList.add('hidden');
    try { const email = await (await bridge()).signIn(); session = { token: 'firebase', exp: Date.now() + 60 * 86400000 }; store.set('session', session); auth = { email }; store.set('auth', auth); closeSheet(); ${done} }
    catch (e) { err.textContent = e.message; err.classList.remove('hidden'); }
  };
}
`;
const bridge = "let bridgeP = null, bridgeN = 0;\nconst bridge = () => bridgeP || (bridgeP = import('../lib/bridge.js' + (bridgeN ? '?again=' + bridgeN : '')).then(m => { m.onChange(() => liveChange()); return m; }).catch(e => { bridgeP = null; bridgeN++; throw new Error('Could not reach Firebase'); }));\n";
const manifest = (t, name) => { const m = JSON.parse(t); m.name = name; m.short_name = name; m.id = undefined; return JSON.stringify(m, null, 2) + '\n'; };
const worker = (kind, files) => `/* Offline file of the Tester ${kind}. Raise VERSION with every change (tools/build.js does it). */
const PREFIX = 'tester-${kind}-', VERSION = PREFIX + '${PAGE}';     // never "scanner-" or "dashboard-": those belong to the other pages on this address
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(req, { ignoreSearch: true })).then((hit) => hit || fetch(req).catch(() => req.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
`;

// Walk-ins: made-up people only. The health, birthday, address and emergency fields are taken out of the forms (lib/bridge.js drops them too).
const walkins = (t) => {
  ['w-all', 'w-cond', 'w-en', 'w-ep'].forEach((id) => { const n = t.length; t = t.replace(new RegExp('<label[^>]*>[^<]*(?:<span[^>]*>[^<]*</span>)?</label>\\s*<input id="' + id + '"[^>]*>'), '<input type="hidden" id="' + id + '">'); if (t.length === n) throw new Error('Walk-in field not found: ' + id); });
  t = t.replace(/\n?[ \t]*const FULL_FIELDS = \[[\s\S]*?\n?\];/, (m) => m + "\nconst TESTER_FIELDS = ['Family Name', 'First Name', 'Middle Initial', 'Suffix', 'Nickname', 'Type', 'Category', 'Mobile', 'Under 18', 'Sex'];\nfor (let i = FULL_FIELDS.length - 1; i >= 0; i--) if (!TESTER_FIELDS.includes(FULL_FIELDS[i][0])) FULL_FIELDS.splice(i, 1);");
  if (!/TESTER_FIELDS/.test(t)) throw new Error('Update details list not found');
  const n = t.split('<h2>New walk-in ').length; if (n < 2) throw new Error('Walk-in form not found');
  return t.replace(/(<h2>New walk-in \$\{[^\n]*<\/h2>)/, '$1<p style="background:#fdecc8;color:#7c4a03;padding:8px 10px;border-radius:8px;margin:6px 0">Tester: type a made-up name and number, never a real person.</p>');
};

/** The modules (lib/mods.js and mods/): the page works without them. */
const modules = (t, page) => swap(t, '</body>', "<script type=\"module\">import('../lib/mods.js').then((m) => m.start('" + page + "', bridge)).catch((e) => console.warn('Modules', e));</script>\n</body>");

let s = noComment(read('web-pages/index.html'), 'scanner');
s = cut(s, 'const CONFIG = {', 'const APP_VERSION', '');
s = s.replace(/const APP_VERSION = '[^']*'/, "const APP_VERSION = 'Tester " + PAGE + "'");
s = cut(s, 'const TEST = ', 'const PREFIX', 'const TEST = true;\n');
s = cut(s, 'const PREFIX', 'const TZ', "const PREFIX = 'tester.scan.';\n" + bridge);
s = swap(s, "(/[?&]test\\b/.test(location.search) ? 'todtest.' : 'tod.')", "'tester.scan.'");
s = cut(s, 'let gisReady = null;', 'const googleOk', '');
s = swap(s, 'const googleOk = () => auth && auth.token && auth.exp * 1000 - 60000 > Date.now();', 'const googleOk = () => false;');
s = cut(s, 'async function showSignInButton', 'async function askSignIn', signin('syncNow(true);'));
s = swap(s, "  try { await loadGIS(); google.accounts.id.prompt(); } catch (e) { /* button is enough */ }\n", '');
s = swap(s, "    try { await loadGIS(); google.accounts.id.prompt(); } catch (e) { /* offline */ }\n", '');
s = swap(s, "try { google.accounts.id.disableAutoSelect(); } catch (e) { /* not loaded */ } render();", "bridge().then(b => b.signOut()).catch(() => {}); render();");
s = cut(s, 'async function call(action, payload) {', 'let syncing = false', `async function call(action, payload) { return (await bridge()).handle(action, payload || {}); }
/** Firebase says something changed somewhere: show it at once. */
let liveTimer = 0;
function liveChange() { clearTimeout(liveTimer); liveTimer = setTimeout(() => { if (syncing) liveChange(); else if (data && !document.hidden) syncNow(false); }, 250); }
`);
s = swap(s, '} finally { syncing = false; render(); }', '} finally { syncing = false; render(); if ((lastError || moreWaiting) && pending() && navigator.onLine && tokenOk()) setTimeout(soonSync, lastError ? 4000 : 0); moreWaiting = false; }');
s = swap(s, '  if (syncing) return;\n  if (!navigator.onLine) { if (manual)', '  if (syncing) { moreWaiting = true; return; }\n  if (!navigator.onLine) { if (manual)');
s = swap(s, 'let syncing = false, syncTimer = 0', 'let moreWaiting = false, syncing = false, syncTimer = 0');
s = swap(s, 'const SYNC_BATCH_MS = 20000;', 'const SYNC_BATCH_MS = 150;');
s = swap(s, 'TEST COPY: scans here go to the test tracker only.', 'TESTER: practice only. Scans here do not count for duty.');
if (/script\.google|accounts\.google|CONFIG\.|API_URL|google\.accounts/.test(s)) throw new Error('Scanner still points to the real tracker');
s = swap(s, 'reg.update();', 'reg.update().catch(() => {});');            // no signal: an iPhone reported this as an error
s = walkins(s);
s = modules(s, 'scanner');
out('scanner/index.html', s);
out('scanner/manifest.webmanifest', manifest(read('web-pages/manifest.webmanifest'), 'Tester Scanner'));
out('scanner/sw.js', worker('scan', ['./', 'index.html', 'jsQR.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'logo.png'].concat(LIB)));
['jsQR.js', 'icon-192.png', 'icon-512.png', 'logo.png'].forEach((f) => fs.copyFileSync(path.join(from, 'web-pages', f), path.join(root, 'scanner', f)));

let d = noComment(read('web-pages/dashboard/index.html'), 'dashboard');
d = cut(d, 'const CONFIG = {', 'const APP_VERSION', '');
d = d.replace(/const APP_VERSION = '[^']*'/, "const APP_VERSION = 'Tester " + PAGE + "'");
d = cut(d, 'const TEST = ', 'const TV', 'const TEST = true;\n');
d = cut(d, 'const API_URL', 'const TZ', "const PREFIX = 'tester.dash.';\n" + bridge);
d = swap(d, "(/[?&]test\\b/.test(location.search) ? 'dashtest.' : 'dash.')", "'tester.dash.'");
d = swap(d, "location.pathname + '?tv' + (TEST ? '&test' : '')", "location.pathname + '?tv'");
d = swap(d, 'try { google.accounts.id.disableAutoSelect(); } catch (e) { /* not loaded */ }', 'bridge().then(b => b.signOut()).catch(() => {});');
d = cut(d, 'let gisReady = null;', 'const googleOk', '');
d = swap(d, 'const googleOk = () => auth && auth.token && auth.exp * 1000 - 60000 > Date.now();', 'const googleOk = () => false;');
d = cut(d, 'async function showSignInButton', 'function askSignIn', signin('refresh(true, true);'));
d = cut(d, 'async function call(action, payload, waitMs) {', 'let soonTimer = 0;', `async function call(action, payload) { return (await bridge()).handle(action, Object.assign({ device: devName() }, payload || {})); }
/** Firebase says something changed somewhere: show it at once. */
function liveChange() { if (data && !TV) soon(120); }
`);
d = d.replace(/const BATCH_MS = 60000;[^\n]*/, 'const BATCH_MS = 400;   // Tester: actions are sent at once');
d = cut(d, 'function manageSheet() {', 'function mgSignIn', "function manageSheet() { toast('Manage is not part of Tester. Test volunteers come from the Tester start page.'); }\n");
d = cut(d, '  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), waitMs || 40000);', 'function mgShow', "  throw new Error('Manage is not part of Tester.');\n}\n\n");
d = cut(d, 'function mgFix(g, i) {', '/** The next person of the group', "function mgFix() { toast('Practice list: these people are made up, so there is nothing to fix in Tester.'); }\n");
d = d.split("'../logo.png'").join("'../scanner/logo.png'").split('../icon-').join('../scanner/icon-').split('"../logo.png"').join('"../scanner/logo.png"');
if (/script\.google|accounts\.google|CONFIG\.|API_URL|google\.accounts/.test(d)) throw new Error('Dashboard still points to the real tracker: ' + d.match(/.{40}(script\.google|accounts\.google|CONFIG\.|API_URL|google\.accounts).{40}/)[0]);
d = swap(d, 'reg.update();', 'reg.update().catch(() => {});');
d = walkins(d);
d = swap(d, 'TEST COPY: this dashboard talks to the test tracker only.', 'TESTER: practice only. Nothing here counts for duty.');
d = swap(d, "const saveQueue = () => { store.set('queue', queue);", "const saveQueue = () => { store.set('queue', queue); if (pendingCount()) soon(queue.scans.length ? 200 : 4000);");
d = swap(d, "offerUndo.t = setTimeout(() => u.style.display = 'none', 10000)", "offerUndo.t = setTimeout(() => u.style.display = 'none', 4000)");
// The locked preset: it can be used and copied, never changed. An edited copy gets its own name.
d = swap(d, "const namedLayouts = () => Object.keys((data && data.layouts) || {}).filter(n => !isDayLayout(n)).sort();",
  "const PRESET = " + JSON.stringify(PRESET.name) + ";   // locked: lib/rules.js puts it in fresh every time and refuses to change it\nconst isPreset = (n) => String(n || '').replace(/\\s+/g, ' ').trim().toLowerCase() === PRESET.toLowerCase();\nconst namedLayouts = () => Object.keys((data && data.layouts) || {}).filter(n => !isDayLayout(n)).sort((a, b) => isPreset(b) - isPreset(a) || (a < b ? -1 : 1));\nconst layoutLabel = (n) => (isPreset(n) ? 'Locked preset: ' : '') + n;");
d = swap(d, "dirty: edit.dirty, target: edit.target || '' }); }", "dirty: edit.dirty, target: edit.target || '', copyOf: edit.copyOf || '' }); }");
d = swap(d, "dirty: false, armed: '', target: target || '',", "dirty: false, armed: '', target: isPreset(target) ? '' : target || '', copyOf: isPreset(target) ? target : '',");
d = swap(d, "dirty: true, armed: '', target: d.target || '',", "dirty: true, armed: '', target: d.target || '', copyOf: d.copyOf || '',");
d = swap(d, "<button data-i=\"${i}\">Saved layout: ${esc(n)} (", "<button data-i=\"${i}\">${isPreset(n) ? 'Make a new layout from the locked preset: ' : 'Saved layout: '}${esc(n)} (");
d = swap(d, "Editing a saved layout changes only that layout, not today's pins.", "The locked preset never changes: your edits are saved as a new layout. Editing a saved layout changes only that layout, not today's pins.");
d = swap(d, "<b>Edit Mode${edit.target ? ", "<b>Edit Mode${edit.copyOf ? ': a new layout made from \"' + esc(edit.copyOf) + '\"' : edit.target ? ");
d = swap(d, "</b>${edit.target ? ' <span class=\"tag warn\"", "</b>${edit.target || edit.copyOf ? ' <span class=\"tag warn\"");
d = swap(d, "${names.map(n => `<option value=\"${esc(n)}\">${esc(n)} (${(ls[n].pins || []).length} pins)</option>`).join('')}", "${names.map(n => `<option value=\"${esc(n)}\">${esc(layoutLabel(n))} (${(ls[n].pins || []).length} pins)</option>`).join('')}");
d = swap(d, "  if (edit.target) {\n    const n = edit.target;", `  if (edit.copyOf) {
    openSheet(\`<h2>Save as a new layout</h2><p>"\${esc(edit.copyOf)}" is locked and stays as it is. Your \${edit.pins.length} pin(s) and \${edit.markups.length} markup(s) are kept under a new name.</p>
      <label>Name of the new layout</label><input id="cp-n" maxlength="40" placeholder="e.g. Fiesta Sunday" autocomplete="off"><p class="err hidden" id="cp-err"></p>
      <div class="actions"><button class="dark" id="cf-go">Save the new layout</button><button id="cf-x">Cancel</button></div>\`);
    $('cf-x').onclick = closeSheet;
    $('cf-go').onclick = (e) => {
      const n = $('cp-n').value.trim().replace(/\\s+/g, ' '), err = (m) => { $('cp-err').textContent = m; $('cp-err').classList.remove('hidden'); };
      if (!n) return err('Type a name for the new layout.');
      if (isPreset(n)) return err('That is the name of the locked preset. Choose another name.');
      if (/^day\\b/i.test(n)) return err('Names starting with "Day" are kept for the daily pins. Choose another name.');
      if (namedLayouts().some(x => x.toLowerCase() === n.toLowerCase())) return err('"' + n + '" already exists. Choose another name.');
      doSave(n, e.currentTarget, true);
    };
    return;
  }
  if (edit.target) {
    const n = edit.target;`);
d = swap(d, "const names = namedLayouts();\n  const pl = places();", "const all = namedLayouts(), names = all.filter(n => !isPreset(n));   // the preset can't be replaced\n  const pl = places();");
d = swap(d, "if (names.some(n => n.toLowerCase() === named.toLowerCase())) return err(", "if (isPreset(named)) return err('That is the name of the locked preset. Choose another name.');\n        if (names.some(n => n.toLowerCase() === named.toLowerCase())) return err(");
d = modules(d, 'dashboard');
out('dashboard/index.html', d);
out('dashboard/manifest.webmanifest', manifest(read('web-pages/dashboard/manifest.webmanifest'), 'Tester Dashboard').split('../icon-').join('../scanner/icon-'));
out('dashboard/sw.js', worker('dash', ['./', 'index.html', 'map.svg', 'manifest.webmanifest', '../scanner/logo.png', '../scanner/icon-192.png', '../scanner/icon-512.png'].concat(LIB)));
fs.copyFileSync(path.join(from, 'web-pages/dashboard/map.svg'), path.join(root, 'dashboard/map.svg'));
console.log('Built. Rules from back end', release + ',', keep.size, 'parts,', fs.statSync(path.join(root, 'lib/rules.js')).size, 'bytes');
