'use strict';

// Existing controls retain their identifiers and defaults. New hardware actions
// are opt-in until they have been verified on the user's controller.
const COMMANDS = Object.freeze({
  light: { name: 'Bed Light Toggle', code: 0x00020000 },
  flat: { name: 'Flat', code: 0x08000000 },
  zeroG: { name: 'Zero G', code: 0x00001000 },
  snore: { name: 'Snore', code: 0x00008000 },
  preset1: { name: 'Position 1', code: 0x00002000 },
  preset2: { name: 'Position 2', code: 0x00004000 },
  headUp: { name: 'Head Up', code: 0x00000001, nudge: true },
  headDown: { name: 'Head Down', code: 0x00000002, nudge: true },
  feetUp: { name: 'Feet Up', code: 0x00000004, nudge: true },
  feetDown: { name: 'Feet Down', code: 0x00000008, nudge: true },
  lumbarUp: { name: 'Lumbar Up', code: 0x00000040, nudge: true },
  lumbarDown: { name: 'Lumbar Down', code: 0x00000080, nudge: true },
  massage: { name: 'Massage Toggle' },
  massageTimer: { name: 'Massage Timer Cycle', code: 0x00000200 },
  massageOn: { name: 'Massage On', optional: true, massage: { target: 'on' } },
  massageOff: { name: 'Massage Off', optional: true, massage: { target: 'off' } },
  headMassageOn: { name: 'Head Massage On', optional: true, massage: { zone: 'head', target: 'on' } },
  headMassageOff: { name: 'Head Massage Off', optional: true, massage: { zone: 'head', target: 'off' } },
  footMassageOn: { name: 'Foot Massage On', optional: true, massage: { zone: 'foot', target: 'on' } },
  footMassageOff: { name: 'Foot Massage Off', optional: true, massage: { zone: 'foot', target: 'off' } },
  headMassageUp: { name: 'Head Massage Increase', optional: true, massage: { zone: 'head', target: 'up' } },
  headMassageDown: { name: 'Head Massage Decrease', optional: true, massage: { zone: 'head', target: 'down' } },
  footMassageUp: { name: 'Foot Massage Increase', optional: true, massage: { zone: 'foot', target: 'up' } },
  footMassageDown: { name: 'Foot Massage Decrease', optional: true, massage: { zone: 'foot', target: 'down' } },
});
function enabled(side, command) { return side.controls?.[command] ?? !COMMANDS[command].optional; }
function validLumbarAssist(value) {
  const object = item => item !== null && typeof item === 'object' && !Array.isArray(item);
  const seconds = (item, minimum) => typeof item === 'number' && Number.isFinite(item) && item >= minimum && item <= 30;
  if (value === undefined) return true;
  if (!object(value) || Object.keys(value).some(key => !['resetSeconds', 'preset1', 'preset2'].includes(key)) ||
      (value.resetSeconds !== undefined && !seconds(value.resetSeconds, 0.1))) return false;
  for (const key of ['preset1', 'preset2']) {
    const preset = value[key];
    if (preset === undefined) continue;
    if (!object(preset) || Object.keys(preset).some(key => !['enabled', 'raiseSeconds'].includes(key)) ||
        (preset.enabled !== undefined && typeof preset.enabled !== 'boolean') ||
        (preset.raiseSeconds !== undefined && (!seconds(preset.raiseSeconds, 0) || (preset.raiseSeconds > 0 && preset.raiseSeconds < 0.1))) ||
        (preset.enabled === true && (!seconds(value.resetSeconds, 0.1) || !seconds(preset.raiseSeconds, 0)))) return false;
  }
  return true;
}
function presetLumbarAssist(side, command) {
  if (!['preset1', 'preset2'].includes(command) || side.lumbarAssist?.[command]?.enabled !== true) return undefined;
  return { resetMs: Math.round(side.lumbarAssist.resetSeconds * 1000), raiseMs: Math.round(side.lumbarAssist[command].raiseSeconds * 1000) };
}
module.exports = { COMMANDS, enabled, validLumbarAssist, presetLumbarAssist };
