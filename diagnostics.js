'use strict';
const { createConnection } = require('node:net');
const { createClient } = require('./bed');
const { COMMANDS, enabled } = require('./controls');
const { version } = require('./package.json');
const STATES = new Set(['reachable', 'notDiscovered', 'unreachable', 'invalidConfig', 'notChecked']);
const validId = id => typeof id === 'string' && /^[0-9a-f]{12}$/i.test(id);

function createDiagnostics({ discover = createClient({ addressTtlMs: 0 }).discover,
  connect = createConnection, connectMs = 1500, port = 5000 } = {}) {
  function probe(address) {
    return new Promise(resolve => {
      let socket, finished = false;
      const deadline = setTimeout(() => finish(false), connectMs);
      function finish(reachable) {
        if (finished) return;
        finished = true; clearTimeout(deadline); socket?.destroy(); resolve(reachable);
      }
      try {
        socket = connect({ host: address, port });
        socket.once('connect', () => finish(true));
        socket.once('error', () => finish(false));
        socket.once('close', () => finish(false));
      } catch { finish(false); }
    });
  }
  async function check(sides) {
    if (!Array.isArray(sides) || sides.length < 1 || sides.length > 2) throw new Error('Configure one or two sides first.');
    return Promise.all(sides.map(async (side, index) => {
      const result = { side: index + 1, status: 'invalidConfig' };
      if (!validId(side?.id)) return result;
      let address;
      try { address = await discover(side.id.toLowerCase()); }
      catch { return { ...result, status: 'notDiscovered' }; }
      return { ...result, status: await probe(address) ? 'reachable' : 'unreachable' };
    }));
  }
  return { check };
}
function supportReport(sides, checks = [], versions = {}) {
  const safeVersion = value => typeof value === 'string' && /^v?\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.-]+)?$/.test(value) ? value : 'unknown';
  return {
    plugin: 'homebridge-beautyrest-local', version,
    node: safeVersion(process.version), homebridge: safeVersion(versions.homebridge), homebridgeUi: safeVersion(versions.ui),
    system: { platform: process.platform, architecture: process.arch },
    sides: (Array.isArray(sides) ? sides.slice(0, 2) : []).map((side, index) => ({
      side: index + 1, controllerIdValid: validId(side?.id),
      enabledControls: side && typeof side === 'object' ? Object.keys(COMMANDS).filter(key => enabled(side, key) === true) : [],
      customPresetLabels: { position1: typeof side?.preset1Name === 'string' && !!side.preset1Name.trim(), position2: typeof side?.preset2Name === 'string' && !!side.preset2Name.trim() },
      connection: Array.isArray(checks) && STATES.has(checks[index]?.status) ? checks[index].status : 'notChecked',
    })),
    note: 'Connection results are a point-in-time network check, not proof of protocol compatibility or physical bed state. No bed commands were sent by this check.',
  };
}
module.exports = { createDiagnostics, supportReport };
