'use strict';

const { send } = require('./bed');
const { COMMANDS, enabled, validLumbarAssist, presetLumbarAssist } = require('./controls');

const PLUGIN = 'homebridge-beautyrest-local';
const PLATFORM = 'BeautyrestLocal';

class BeautyrestLocal {
  constructor(log, config, api) {
    this.log = log;
    this.config = config ?? {};
    this.api = api;
    this.cached = new Map();
    this.active = new Set();
    this.assists = new Map();
    api.on('didFinishLaunching', () => this.registerControls());
    api.on('shutdown', () => { for (const assist of this.assists.values()) assist.abort.abort(); });
  }

  configureAccessory(accessory) {
    this.cached.set(accessory.UUID, accessory);
  }

  registerControls() {
    const { api, config, log } = this;
    const { uuid, Service, Characteristic } = api.hap;
    const sides = Array.isArray(config.sides) ? config.sides : [];
    const ids = sides.map(side => String(side?.id ?? '').toLowerCase());
    if (sides.length < 1 || sides.length > 2 || new Set(ids).size !== sides.length ||
        sides.some((side, index) => !side?.name?.trim?.() || !/^[0-9a-f]{12}$/.test(ids[index]) || !validLumbarAssist(side.lumbarAssist) ||
          ['preset1Name', 'preset2Name'].some(key => side[key] !== undefined &&
            (typeof side[key] !== 'string' || side[key].length > 64)) ||
          (side.controls !== undefined && (side.controls === null || typeof side.controls !== 'object' ||
            Array.isArray(side.controls) || Object.entries(side.controls).some(([command, enabled]) =>
              !Object.hasOwn(COMMANDS, command) || typeof enabled !== 'boolean'))))) {
      log.error('Check side names, unique 12-character controller IDs, preset labels, control selections and lumbar timings. Enabled lumbar presets require a full-lowering time (0.1–30 seconds) and raise time (0–30 seconds). Existing accessories are retained but unavailable until configuration is corrected.');
      return;
    }

    const desired = new Set();
    for (const [index, side] of sides.entries()) {
      const id = ids[index];
      for (const [command, description] of Object.entries(COMMANDS)) {
        if (!enabled(side, command)) continue;
        const label = command === 'preset1' || command === 'preset2'
          ? side[command + 'Name']?.trim() || description.name : description.name;
        const name = side.name.trim() + ' ' + label;
        const key = uuid.generate(PLUGIN + ':' + id + ':' + command);
        desired.add(key);

        const cached = this.cached.get(key);
        const accessory = cached ?? new api.platformAccessory(name, key);
        accessory.getService(Service.AccessoryInformation)
          .setCharacteristic(Characteristic.Manufacturer, 'Beautyrest')
          .setCharacteristic(Characteristic.Model, 'Local Adjustable Base')
          .setCharacteristic(Characteristic.SerialNumber, id + '-' + command);

        const service = accessory.getService(Service.Switch) ?? accessory.addService(Service.Switch, name);
        if (cached && accessory.displayName !== name) {
          if (typeof accessory.updateDisplayName === 'function') accessory.updateDisplayName(name);
          else accessory.displayName = name; // Homebridge 1.x has no updateDisplayName API.
          service.setCharacteristic(Characteristic.Name, name);
          api.updatePlatformAccessories([accessory]);
        }
        const on = service.getCharacteristic(Characteristic.On);
        const lumbarAssist = presetLumbarAssist(side, command);
        on.onGet(() => this.assists.get(id)?.command === command);
        on.updateValue(false);
        on.onSet(async value => {
          if (!value) {
            const running = this.assists.get(id);
            if (running?.command === command) { running.abort.abort(); await running.task; }
            return;
          }
          if (this.active.has(id)) {
            throw new api.hap.HapStatusError(api.hap.HAPStatus.RESOURCE_BUSY);
          }
          this.active.add(id);
          if (lumbarAssist) {
            const running = { command, abort: new AbortController(), task: undefined };
            this.assists.set(id, running);
            // HomeKit writes must return promptly; On represents this software task,
            // not physical bed position. Off cancels the timed lumbar steps.
            running.task = Promise.resolve().then(async () => {
              try {
                await send(id, command, { lumbarAssist, signal: running.abort.signal });
                log.info(name + ': lumbar assist completed and saved-position request sent.');
              } catch {
                log.warn(name + (running.abort.signal.aborted ? ': lumbar assist cancelled.' : ': lumbar assist failed; remaining steps aborted. Check power and local networking.'));
              } finally {
                this.assists.delete(id);
                on.updateValue(false);
                setTimeout(() => this.active.delete(id), 450).unref();
              }
            });
            return;
          }
          try {
            await send(id, command);
            log.info(name + ' sent to the local bed controller.');
          } catch (error) {
            log.warn(name + ': controller communication failed. Check power, local networking and controller ID.');
            throw new api.hap.HapStatusError(api.hap.HAPStatus.SERVICE_COMMUNICATION_FAILURE);
          } finally {
            setTimeout(() => {
              on.updateValue(false);
              this.active.delete(id);
            }, 450).unref();
          }
        });

        if (!cached) api.registerPlatformAccessories(PLUGIN, PLATFORM, [accessory]);
      }
    }

    const stale = [...this.cached.values()].filter(accessory => !desired.has(accessory.UUID));
    if (stale.length) api.unregisterPlatformAccessories(PLUGIN, PLATFORM, stale);
    log.info('Registered ' + desired.size + ' direct controls for ' + sides.length + ' bed sides.');
  }
}

module.exports = api => api.registerPlatform(PLUGIN, PLATFORM, BeautyrestLocal);
