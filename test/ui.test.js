'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const html = fs.readFileSync(path.join(__dirname, '../homebridge-ui/public/index.html'), 'utf8');
const script = fs.readFileSync(path.join(__dirname, '../homebridge-ui/public/ui.js'), 'utf8');
const copy = data => JSON.parse(JSON.stringify(data));
async function flush() { for (let i = 0; i < 5; i++) await new Promise(resolve => setImmediate(resolve)); }
async function setup(configs = [], found = [{ id: 'aabbccddeeff' }]) {
  const dom = new JSDOM(html, { runScripts: 'outside-only' });
  let current = copy(configs), updates = 0, scans = 0, saveDisabled = false;
  const events = {};
  const hb = {
    getPluginConfig: async () => copy(current),
    updatePluginConfig: async data => { current = copy(data); updates++; },
    getPluginConfigSchema: async () => JSON.parse(fs.readFileSync(path.join(__dirname, '../config.schema.json'), 'utf8')),
    createForm: () => ({ end() {}, onChange(callback) { hb.change = callback; } }),
    addEventListener: (name, callback) => { events[name] = callback; },
    enableSaveButton: () => { saveDisabled = false; },
    disableSaveButton: () => { saveDisabled = true; },
    request: async (route, payload) => { if (route === '/validate-lumbar') return { valid: payload.sides.every(side => require('../controls').validLumbarAssist(side.lumbarAssist)) }; assert.equal(route, '/discover'); scans++; if (found instanceof Error) throw found; return found; },
    savePluginConfig: () => { throw new Error('Settings must not be auto-saved'); },
  };
  dom.window.homebridge = hb; await dom.window.eval(script);
  assert.equal(dom.window.document.getElementById('discover').disabled, true);
  events.ready(); await flush();
  const document = dom.window.document;
  return { dom, document, hb, state: () => ({ current, updates, scans, saveDisabled }), edit: data => { current = copy(data); }, scan: async () => { document.getElementById('discover').click(); await flush(); } };
}
test('discovery fills empty sides without saving, replacing controllers or duplicating IDs', async t => {
  const f = await setup([], [{ id: 'aabbccddeeff' }, { id: '112233445566' }]); t.after(() => f.dom.window.close());
  await f.scan();
  f.document.querySelector('#discovery-results button').click(); await flush();
  assert.deepEqual(f.state().current[0].sides, [{ name: 'My Side', id: 'aabbccddeeff' }]);
  assert.equal(f.document.querySelectorAll('#discovery-results button').length, 1);
  f.document.querySelector('#discovery-results button').click(); await flush();
  assert.equal(f.state().current[0].sides[1].id, '112233445566');
  assert.equal(f.document.querySelectorAll('#discovery-results button').length, 0);
  assert.equal(f.state().updates, 2);
});
test('assignment reads current unsaved configuration and preserves preset labels, controls and bridge settings', async t => {
  const f = await setup([{ platform: 'BeautyrestLocal', sides: [{ name: 'Left', id: '112233445566' }] }]); t.after(() => f.dom.window.close());
  await f.scan();
  const edited = [{ platform: 'BeautyrestLocal', name: 'Updated', _bridge: { username: 'placeholder' }, sides: [{ name: 'His Side', id: '112233445566', preset1Name: 'Reading', controls: { massage: false } }, { name: 'Her Side', id: '', preset2Name: 'Lounge' }] }];
  f.edit(edited);
  f.document.querySelector('#discovery-results button').click(); await flush();
  edited[0].sides[1].id = 'aabbccddeeff';
  assert.deepEqual(f.state().current, edited);
});
test('stale assignment never overwrites a newly configured side', async t => {
  const f = await setup(); t.after(() => f.dom.window.close()); await f.scan();
  const edit = [{ platform: 'BeautyrestLocal', sides: [{ name: 'Existing', id: '112233445566' }] }]; f.edit(edit);
  f.document.querySelector('#discovery-results button').click(); await flush();
  assert.deepEqual(f.state().current, edit); assert.equal(f.state().updates, 0);
});
test('settings form edits preserve bridge metadata and can clear optional preset labels', async t => {
  const f = await setup([{ platform: 'BeautyrestLocal', _bridge: { username: 'placeholder' }, name: 'Bed', sides: [{ name: 'My Side', id: 'aabbccddeeff', preset1Name: 'Reading' }] }]);
  t.after(() => f.dom.window.close());
  f.hb.change({ name: 'Updated Bed', sides: [{ name: 'His Side', id: 'aabbccddeeff', controls: { massage: false } }] });
  await flush();
  assert.equal(f.state().current[0]._bridge.username, 'placeholder');
  assert.equal(f.state().current[0].name, 'Updated Bed');
  assert.equal(f.state().current[0].sides[0].preset1Name, undefined);
  assert.equal(f.state().current[0].sides[0].controls.massage, false);
});
test('empty and failed scans keep manual settings available and allow retry', async t => {
  for (const found of [[], new Error('private details')]) {
    const f = await setup([], found); t.after(() => f.dom.window.close()); await f.scan();
    assert.equal(f.document.getElementById('discover').disabled, false);
    assert.ok(f.document.getElementById('discovery-status').textContent.includes('manually'));
    assert.ok(!f.document.body.textContent.includes('private details'));
    assert.equal(f.state().updates, 0);
    await f.scan(); assert.equal(f.state().scans, 2);
  }
});

test('setup choices stage six or fourteen controls, preserve other settings and preview custom labels', async t => {
  const f = await setup([{ platform: 'BeautyrestLocal', _bridge: { username: 'placeholder' }, sides: [{ name: 'My Side', id: 'aabbccddeeff', preset1Name: 'Reading', controls: { headMassageOn: true } }] }]);
  t.after(() => f.dom.window.close());
  assert.ok(f.document.getElementById('setup-choices').textContent.includes('My Side Reading'));
  f.document.querySelector('#setup-choices button').click(); await flush();
  let side = f.state().current[0].sides[0];
  assert.equal(Object.values(side.controls).filter(Boolean).length, 6); assert.equal(side.id, 'aabbccddeeff');
  assert.equal(side.preset1Name, 'Reading'); assert.equal(side.controls.headMassageOn, false);
  assert.equal(f.state().current[0]._bridge.username, 'placeholder');
  f.document.querySelectorAll('#setup-choices button')[1].click(); await flush();
  side = f.state().current[0].sides[0]; assert.equal(Object.values(side.controls).filter(Boolean).length, 14);
  assert.ok(f.document.getElementById('setup-choices').textContent.includes('Preview 14 accessory names'));
});
test('connection checks send only controller IDs, sanitize results and invalidate after ID changes', async t => {
  const f = await setup([{ platform: 'BeautyrestLocal', sides: [{ name: 'PRIVATE NAME', id: 'aabbccddeeff' }] }]); t.after(() => f.dom.window.close());
  f.hb.request = async (route, payload) => {
    assert.equal(route, '/check-connections'); assert.deepEqual(copy(payload), { sides: [{ id: 'aabbccddeeff' }] });
    return [{ side: 1, status: 'reachable', address: '192.0.2.1', message: 'PRIVATE ERROR' }];
  };
  f.document.getElementById('check-connections').click(); await flush();
  const result = f.document.getElementById('connection-results'); assert.ok(result.textContent.includes('Port reachable'));
  assert.ok(!result.textContent.includes('PRIVATE')); assert.ok(!result.textContent.includes('192.0.2'));
  f.hb.change({ sides: [{ name: 'Renamed', id: '112233445566' }] }); await flush();
  assert.ok(result.textContent.includes('Run Check connections again'));
});
test('support report can be reviewed, copied manually and is cleared after settings change', async t => {
  const f = await setup([{ platform: 'BeautyrestLocal', sides: [{ name: 'PRIVATE NAME', id: 'aabbccddeeff' }] }]); t.after(() => f.dom.window.close());
  f.hb.request = async (route, payload) => {
    assert.equal(route, '/support-report'); assert.deepEqual(copy(payload.checks), []);
    return require('../diagnostics').supportReport(payload.sides, payload.checks);
  };
  f.document.getElementById('support').click(); await flush();
  const report = f.document.getElementById('support-report'); assert.equal(report.hidden, false);
  assert.ok(!report.value.includes('PRIVATE')); assert.ok(!report.value.includes('aabbccddeeff'));
  f.document.getElementById('copy-report').click(); await flush();
  assert.ok(f.document.getElementById('support-status').textContent.includes('manually'));
  f.hb.change({ sides: [{ name: 'My Side', id: 'aabbccddeeff' }] }); await flush();
  assert.equal(report.hidden, true); assert.equal(report.value, '');
});

test('settings explain optional experimental lumbar recall and preserve per-preset calibration through profiles', async t => {
  const lumbarAssist = { resetSeconds: 9.5, preset1: { enabled: true, raiseSeconds: 4.6 }, preset2: { enabled: false } };
  const f = await setup([{ platform: 'BeautyrestLocal', sides: [{ name: 'My Side', id: 'aabbccddeeff', lumbarAssist }] }]);
  t.after(() => f.dom.window.close());
  assert.ok(f.document.body.textContent.includes('Set up lumbar assist — optional and experimental'));
  assert.ok(f.document.body.textContent.includes('do not save lumbar position'));
  assert.ok(f.document.body.textContent.includes('Leave it off'));
  assert.ok(f.document.body.textContent.includes('Enter seconds, not a percentage'));
  f.document.querySelector('#setup-choices button').click(); await flush();
  assert.deepEqual(f.state().current[0].sides[0].lumbarAssist, lumbarAssist);
  const schema = await f.hb.getPluginConfigSchema();
  const options = schema.schema.properties.sides.items.properties.lumbarAssist.properties;
  assert.equal(options.preset1.properties.enabled.default, false);
  assert.equal(options.preset2.properties.enabled.default, false);
  assert.equal(options.resetSeconds.default, undefined);
  assert.equal(options.preset1.properties.raiseSeconds.default, undefined);
});

test('missing lumbar calibration disables Save and completing it enables Save again', async t => {
  const f=await setup([{platform:'BeautyrestLocal',sides:[{name:'My Side',id:'aabbccddeeff'}]}]);t.after(()=>f.dom.window.close());
  const side={name:'My Side',id:'aabbccddeeff',lumbarAssist:{preset1:{enabled:true}}};
  f.hb.change({sides:[side]});await flush();
  assert.equal(f.state().saveDisabled,true);
  assert.ok(f.document.getElementById('lumbar-validation').textContent.includes('Complete lumbar calibration'));
  side.lumbarAssist.resetSeconds=9.5;side.lumbarAssist.preset1.raiseSeconds=4.6;
  f.hb.change({sides:[side]});await flush();
  assert.equal(f.state().saveDisabled,false);
  assert.equal(f.document.getElementById('lumbar-validation').textContent,'');
});
