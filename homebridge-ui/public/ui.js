'use strict';
async function initialize() {
  const hb = window.homebridge;
  const button = document.getElementById('discover');
  const status = document.getElementById('discovery-status');
  const results = document.getElementById('discovery-results');
  let detected = [], busy = false, form, schema;
  let pendingFormUpdate = Promise.resolve();
  let checks = [], checkedIds = '';
  let calibrationSignature;
  const checkButton = document.getElementById('check-connections');
  const supportButton = document.getElementById('support');
  const connectionResults = document.getElementById('connection-results');
  const report = document.getElementById('support-report');
  const supportStatus = document.getElementById('support-status');
  const choices = document.getElementById('setup-choices');
  const essentials = ['light', 'flat', 'zeroG', 'snore', 'preset1', 'preset2'];
  const sideSignature = sides => JSON.stringify(sides.map(side => String(side?.id || '').toLowerCase()));
  const definitions = () => schema.schema.properties.sides.items.properties.controls.properties;
  function preview(sides) {
    choices.replaceChildren();
    sides.forEach((side, index) => {
      const row = document.createElement('div'); row.className = 'border rounded p-2 mb-2';
      const title = document.createElement('p'); title.textContent = 'Side ' + (index + 1) + ': ' + (side?.name || 'Unnamed'); row.append(title);
      for (const [label, mode] of [['Essential controls (6)', 'essentials'], ['All standard controls (14)', 'standard']]) {
        const use = document.createElement('button'); use.type = 'button'; use.className = 'btn btn-sm btn-secondary me-2 mb-2';
        use.textContent = label; use.disabled = busy;
        use.addEventListener('click', () => applyProfile(index, mode)); row.append(use);
      }
      const details = document.createElement('details');
      const summary = document.createElement('summary'); const list = document.createElement('ul'); let count = 0;
      for (const [key, property] of Object.entries(definitions())) {
        if ((side?.controls?.[key] ?? property.default) !== true) continue;
        const label = key === 'preset1' || key === 'preset2' ? side?.[key + 'Name']?.trim() : '';
        const item = document.createElement('li');
        item.textContent = (side?.name || 'Side ' + (index + 1)) + ' ' + (label || property.title.replace(' (optional; testing required)', ''));
        list.append(item); count++;
      }
      summary.textContent = 'Preview ' + count + ' accessory names'; details.append(summary, list); row.append(details); choices.append(row);
    });
    if (!sides.length) choices.textContent = 'Add a bed side below to see its controls and accessory names.';
  }
  async function applyProfile(index, mode) {
    if (busy) return;
    busy = true;
    try {
      await pendingFormUpdate;
      const configs = JSON.parse(JSON.stringify(await hb.getPluginConfig()));
      if (configs.length !== 1 || !configs[0].sides?.[index]) throw new Error('Missing side');
      const side = configs[0].sides[index];
      side.controls = Object.fromEntries(Object.entries(definitions()).map(([key, property]) => [key, mode === 'essentials' ? essentials.includes(key) : property.default === true]));
      await hb.updatePluginConfig(configs); showSettings(configs[0]);
      document.getElementById('setup-status').textContent = 'Selection changed for Side ' + (index + 1) + '. Review the preview and settings, then Save and restart. Optional massage actions remain off.';
    } catch { document.getElementById('setup-status').textContent = 'Could not change the selection. Review the controls in the form below.'; }
    finally { busy = false; await render(); }
  }
  checkButton.addEventListener('click', async () => {
    if (busy) return;
    busy = true; checkButton.disabled = true; supportButton.disabled = true;
    connectionResults.textContent = 'Checking local discovery and TCP connectivity…';
    try {
      await pendingFormUpdate;
      const configs = await hb.getPluginConfig();
      const sides = Array.isArray(configs[0]?.sides) ? configs[0].sides : [];
      const found = await hb.request('/check-connections', { sides: sides.map(side => ({ id: side?.id })) });
      const labels = { reachable: 'Port reachable. Protocol compatibility and physical bed state are not verified.', notDiscovered: 'Not discovered. Check power, Wi-Fi and multicast access.', unreachable: 'Discovered, but TCP connection failed. Check network isolation and controller connectivity.', invalidConfig: 'Enter a valid 12-character controller ID.' };
      checks = sides.map((side, index) => ({ side: index + 1, status: labels[found?.[index]?.status] ? found[index].status : 'notChecked' }));
      checkedIds = sideSignature(sides);
      connectionResults.replaceChildren();
      for (const check of checks) {
        const line = document.createElement('p'); line.textContent = 'Side ' + check.side + ': ' + (labels[check.status] || 'Not checked.'); connectionResults.append(line);
      }
    } catch { checks = []; checkedIds = ''; connectionResults.textContent = 'Could not check connections. Configure one or two sides, then try again.'; }
    finally { busy = false; checkButton.disabled = false; supportButton.disabled = false; await render(); }
  });
  supportButton.addEventListener('click', async () => {
    if (busy) return;
    busy = true; supportButton.disabled = true;
    try {
      await pendingFormUpdate;
      const configs = await hb.getPluginConfig(); const sides = Array.isArray(configs[0]?.sides) ? configs[0].sides : [];
      const result = await hb.request('/support-report', { sides, checks: checkedIds === sideSignature(sides) ? checks : [] });
      report.value = JSON.stringify(result, null, 2); report.hidden = false;
      document.getElementById('report-label').hidden = false; document.getElementById('copy-report').hidden = false;
      supportStatus.textContent = 'Report prepared. Review it before sharing. This does not submit an issue or send a message.';
    } catch { report.value = ''; report.hidden = true; document.getElementById('copy-report').hidden = true; supportStatus.textContent = 'Could not prepare the report. Try again.'; }
    finally { busy = false; supportButton.disabled = false; }
  });
  document.getElementById('copy-report').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(report.value); supportStatus.textContent = 'Report copied. Paste it into your support request.'; }
    catch { report.focus(); report.select(); supportStatus.textContent = 'Copy the selected report manually using your keyboard or browser menu.'; }
  });
  function message(text) { status.textContent = text; }

  async function validateLumbar(sides) {
    const payload = { sides: sides.map(side => ({ lumbarAssist: side?.lumbarAssist })) };
    const signature = JSON.stringify(payload);
    if (signature === calibrationSignature) return;
    const note = document.getElementById('lumbar-validation');
    try {
      const result = await hb.request('/validate-lumbar', payload);
      if (result?.valid === true) {
        note.textContent = ''; hb.enableSaveButton();
      } else {
        note.textContent = 'Complete lumbar calibration before saving: enter a full-lowering time and a raise time for each enabled preset. Use 0 to leave lumbar lowered, or 0.1–30 seconds to raise it. Lowering time must be 0.1–30 seconds.';
        hb.disableSaveButton();
      }
      calibrationSignature = signature;
    } catch {
      note.textContent = 'Could not check lumbar settings. Close and reopen settings before saving.';
      hb.disableSaveButton();
    }
  }

  function showSettings(config) {
    form?.end();
    form = hb.createForm(schema, config);
    form.onChange(data => {
      pendingFormUpdate = pendingFormUpdate.then(async () => {
        const configs = await hb.getPluginConfig();
        const current = configs[0] || { platform: 'BeautyrestLocal' };
        await hb.updatePluginConfig([{ ...current, name: data.name, sides: data.sides }]);
        if (!busy) await render();
      }).catch(() => message('Could not update settings. Close and reopen settings before saving.'));
    });
  }

  async function render() {
    const configs = await hb.getPluginConfig();
    const sides = Array.isArray(configs[0]?.sides) ? configs[0].sides : [];
    await validateLumbar(sides);
    preview(sides);
    if (checkedIds && checkedIds !== sideSignature(sides)) { checks = []; checkedIds = ''; connectionResults.textContent = 'Settings changed. Run Check connections again for the current controller IDs.'; }
    for (const element of [report, document.getElementById('report-label'), document.getElementById('copy-report')]) element.hidden = true;
    if (report.value) supportStatus.textContent = 'Settings changed or checks refreshed. Prepare a new support report.';
    report.value = '';
    results.replaceChildren();
    for (const bed of detected) {
      const row = document.createElement('div'); row.className = 'border rounded p-2 mb-2 d-flex align-items-center flex-wrap';
      row.style.gap = '0.75rem';
      const id = document.createElement('code'); id.textContent = bed.id; row.append(id);
      const assigned = sides.find(side => String(side?.id || '').toLowerCase() === bed.id);
      if (assigned) {
        const label = document.createElement('span'); label.textContent = ' — configured as ' + (assigned.name || 'a bed side'); row.append(label);
      } else {
        for (let index = 0; index < 2; index++) {
          if (sides[index]?.id || index > sides.length) continue;
          const use = document.createElement('button'); use.type = 'button'; use.className = 'btn btn-sm btn-secondary';
          use.textContent = 'Use for Side ' + (index + 1); use.disabled = busy;
          use.addEventListener('click', () => assign(bed.id, index)); row.append(use);
        }
      }
      results.append(row);
    }
  }
  async function assign(id, index) {
    if (busy) return;
    busy = true; button.disabled = true;
    try {
      await pendingFormUpdate;
      // Read current form data, rather than retaining the snapshot from the scan.
      const configs = JSON.parse(JSON.stringify(await hb.getPluginConfig()));
      if (configs.length > 1) throw new Error('Multiple platform entries');
      const config = configs[0] || { platform: 'BeautyrestLocal', name: 'Beautyrest Local', sides: [] };
      const sides = config.sides || [];
      if (!Array.isArray(sides) || sides.length > 2 || sides[index]?.id || sides.some(side => String(side?.id || '').toLowerCase() === id)) {
        message('That side is already configured. Existing controllers were not replaced.'); return;
      }
      if (index > sides.length) {
        message('Set up Side 1 first, then add Side 2.'); return;
      }
      sides[index] = { ...sides[index], name: sides[index]?.name || (index === 0 ? 'My Side' : 'Other Side'), id };
      config.sides = sides;
      await hb.updatePluginConfig([config]);
      showSettings(config);
      message('Controller added to Side ' + (index + 1) + '. Review its name below, then Save and restart Homebridge.');
    } catch { message('Could not fill the settings. Copy the controller ID into an empty side below.'); }
    finally { busy = false; button.disabled = false; await render().catch(() => message('Refresh the settings to see current assignments.')); }
  }

  button.addEventListener('click', async () => {
    if (busy) return;
    busy = true; button.disabled = true; results.replaceChildren(); message('Listening for controllers…');
    try {
      const found = await hb.request('/discover');
      detected = Array.isArray(found) ? found.filter(bed => /^[0-9a-f]{12}$/.test(bed?.id)) : [];
      message(detected.length ? 'Found ' + detected.length + ' controller(s). Choose a side below.' : 'No controllers found. Check bed Wi-Fi, Homebridge’s network, guest isolation and multicast access. You can still enter IDs manually below.');
    } catch { detected = []; message('Discovery failed. Check network and multicast access, or enter IDs manually below.'); }
    finally { busy = false; button.disabled = false; await render().catch(() => message('Refresh the settings to see current assignments.')); }
  });
  schema = await hb.getPluginConfigSchema();
  const configs = await hb.getPluginConfig();
  if (configs.length > 1) throw new Error('Multiple platform entries');
  showSettings(configs[0] || { platform: 'BeautyrestLocal', name: 'Beautyrest Local', sides: [] });
  await render(); button.disabled = false; checkButton.disabled = false; supportButton.disabled = false;
}
window.homebridge.addEventListener('ready', () => initialize().catch(() => {
  document.getElementById('discovery-status').textContent = 'Settings could not load. Close this window and use JSON Config to enter IDs manually.';
}));
