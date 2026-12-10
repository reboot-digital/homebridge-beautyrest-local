'use strict';
const { createScanner } = require('../scripts/discovery');
const { createDiagnostics, supportReport } = require('../diagnostics');
const { validLumbarAssist } = require('../controls');

(async () => {
  const { HomebridgePluginUiServer, RequestError } = await import('@homebridge/plugin-ui-utils');
  class UiServer extends HomebridgePluginUiServer {
    constructor() {
      super();
      const scanner = createScanner();
      this.onRequest('/discover', async () => {
        try { return await scanner.scan(); }
        catch { throw new RequestError('Discovery failed. Check bed Wi-Fi and multicast access.', { status: 503 }); }
      });
      const diagnostics = createDiagnostics();
      this.onRequest('/validate-lumbar', async payload => {
        const sides = Array.isArray(payload?.sides) ? payload.sides.slice(0, 2) : [];
        const invalidSides = sides.flatMap((side, index) => validLumbarAssist(side?.lumbarAssist) ? [] : [index + 1]);
        return { valid: invalidSides.length === 0, invalidSides };
      });
      this.onRequest('/check-connections', async payload => {
        try { return await diagnostics.check(payload?.sides); }
        catch { throw new RequestError('Configure one or two bed sides before checking connections.', { status: 400 }); }
      });
      this.onRequest('/support-report', async payload => {
        let homebridge;
        try {
          const path = require('node:path');
          const fs = require('node:fs');
          const entry = require.resolve('homebridge');
          homebridge = JSON.parse(fs.readFileSync(path.join(path.dirname(entry), '../package.json'), 'utf8')).version;
        } catch { /* Not installed alongside every UI process; report unknown. */ }
        return supportReport(payload?.sides, payload?.checks, { homebridge, ui: this.homebridgeUiVersion });
      });
      process.once('SIGTERM', () => { scanner.cancel(); process.exit(0); });
      process.once('disconnect', () => { scanner.cancel(); process.exit(0); });
      this.ready();
    }
  }
  new UiServer();
})().catch(() => { process.exitCode = 1; });
