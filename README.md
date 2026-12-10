# Beautyrest Local for Homebridge

[![Verified by Homebridge](https://img.shields.io/badge/homebridge-verified-blueviolet?color=%23491F59&style=flat)](https://github.com/homebridge/plugins/issues/1385)
[![Tests](https://github.com/reboot-digital/homebridge-beautyrest-local/actions/workflows/test.yml/badge.svg)](https://github.com/reboot-digital/homebridge-beautyrest-local/actions/workflows/test.yml)

**Your adjustable bed, in Apple Home. Local control. No relay subscription.**

Control one base or two independently paired sides of a compatible Beautyrest adjustable bed from Apple Home, Siri, and HomeKit scenes. Beautyrest Local sends commands directly to the bed’s Wi-Fi controllers on your home network. It does not need Alexa, a cloud account, or a subscription.

Built and maintained by **RebootDigital**. This is an independent community project, not an official Beautyrest, Keeson, Ergomotion, Apple, or Homebridge product.

[☕ Buy me a coffee](https://buymeacoffee.com/rebootdigital) · [Quick start](#quick-start) · [Compatibility](#compatibility) · [Testing safely](#testing-safely) · [Controls](#controls) · [Troubleshooting](#troubleshooting) · [Report an issue](https://github.com/reboot-digital/homebridge-beautyrest-local/issues)

## Quick start

**For compatible Wi-Fi bases; check [compatibility](#compatibility) first.** These steps apply to version 1.6.0 or later.

1. **Connect the bed to Wi-Fi** using its normal manufacturer app.
2. **Install the plugin:** in Homebridge UI → Plugins, search for `homebridge-beautyrest-local`, install **Beautyrest Local** by RebootDigital, and open its settings.
3. **Find your bases:** click **Discover beds**, then **Use for Side 1** and, if needed, **Use for Side 2**. Match each controller to its physical side; discovery order does not tell you which is which. If discovery finds nothing, use the [controller-ID instructions](#find-your-controller-ids).
4. **Name and save:** use short names such as **My Side / Other Side** or **His Side / Her Side**. Keep the 14 standard controls enabled to start; the new optional massage actions stay off. Then **Save and restart Homebridge**.
5. **Open Apple Home:** if Homebridge is already paired, the controls appear without pairing again. For a new Homebridge setup or newly created child bridge, follow Homebridge UI’s pairing instructions once. Put the controls in a bed room, then follow [Testing safely](#testing-safely) before trying a button.

Want a **Reading** or **Lounge** button? [Save the position with the physical remote](#set-your-saved-positions), then give its Position 1 or Position 2 control a matching name in plugin settings. To reduce clutter, see [Keep Apple Home uncluttered](#keep-apple-home-uncluttered).

## New in 1.7.0

Add **optional experimental lumbar support to saved positions**. For bases whose memory buttons do not retain lumbar position, calibrate each side and choose a raise duration for Position 1 and/or Position 2. The plugin adjusts lumbar first, then recalls the saved head/feet position. It is disabled by default and preserves your existing Apple Home buttons. Follow the [step-by-step setup](#optional-experimental-lumbar-support-for-saved-positions).

Lumbar timing is approximate, not a measured percentage. On the pictured remote, save head/feet by holding I or II until the lights at the top cycle, then release. Discovery queries now refresh within the existing timeout without replaying bed commands.

## New in 1.6.0

- Optional combined and separate-zone massage actions, including intensity steps.
- Per-side Essential/All standard selections and an accessory-name preview.
- A command-free connection check and a reviewable, sanitized support report in settings.
- Up to 10 seconds for address discovery, with existing accessory identities preserved.

[Enable the new massage actions](#optional-massage-actions) or [check your connection](#connection-check-and-support-report). Existing selections stay intact when updating.

## In Apple Home

Control each side from Apple Home. Side names are customizable; Apple Home may shorten longer tile labels.

<p>
  <img src="https://raw.githubusercontent.com/reboot-digital/homebridge-beautyrest-local/main/docs/images/apple-home-my-side.png" alt="Apple Home momentary switches for the first bed side" width="320">
  <img src="https://raw.githubusercontent.com/reboot-digital/homebridge-beautyrest-local/main/docs/images/apple-home-other-side.png" alt="Apple Home momentary switches for the second bed side" width="320">
</p>

**Tiles do not report physical bed position.** Standard controls return to Off after a command. Optional experimental [preset lumbar assist](#optional-experimental-lumbar-support-for-saved-positions) keeps its preset switch On during the software sequence so turning it Off can cancel remaining lumbar steps. Off does not mean that the bed is flat, its light is off, or all physical movement has stopped.

### Physical remote reference

<img src="https://raw.githubusercontent.com/reboot-digital/homebridge-beautyrest-local/main/docs/images/beautyrest-black-remote.jpg" alt="Beautyrest Black remote used with the tested split-bed setup, showing Snore and massage timer buttons" width="220">

Beautyrest Black remote from the tested setup. See [remote button coverage](docs/REMOTE-CONTROLS.md) for supported functions. A matching remote alone does not establish compatibility.

## Compatibility

See the [model compatibility table and support-request process](docs/COMPATIBILITY.md). Requests are welcome; hardware access or a volunteer tester may be needed, and support is not guaranteed.

Physically tested on **one Beautyrest Black king bed with two independently controlled bases**, configured using the Beautyrest Black app. Both sides’ light toggles, Flat, Zero G, manual head/feet/lumbar adjustments, and massage start/stop were confirmed. Saved-position buttons sent commands and produced movement; the recalled position depends on what is stored in each base. Preset accuracy was not confirmed for every side and preset.

Other beds are **unconfirmed**, including other Beautyrest models and other Keeson/Ergomotion products. Matching brand names alone do not establish compatibility. The controller must advertise `_keeson._tcp` with a `bedinfo.device_id` and support the TCP command/status protocol on port 5000. Bluetooth-only bases are not supported.

Requirements:

- Homebridge **1.8.x or later 1.x**, or **2.x**; an existing Apple Home setup.
- Node.js **22.12+ (22.x), 24.x or 26.x**. Prefer a [currently supported Homebridge Node.js version](https://github.com/homebridge/homebridge/wiki/How-To-Update-Node.js).
- The bed already connected to Wi-Fi using its normal app.
- IPv4 connectivity from Homebridge to the controllers, plus mDNS/multicast discovery. Guest isolation and separate VLANs can prevent discovery.

A Home hub is needed for remote access and HomeKit automations under Apple’s normal requirements. The plugin itself sends commands only over the local network.

## Testing safely

**Bed controls can cause real movement. Test in person with the physical remote available.** Follow your base’s own operating instructions and safety limits.

- Keep children, pets, hands and objects clear of moving parts and the space beneath the base. Make sure nobody could be trapped or surprised by movement.
- Confirm the correct side before testing. Try one command on one base at a time, watch what happens, and wait for movement to finish before continuing.
- Discovery only listens for controllers; pressing a movement, preset or massage control can operate the bed. A switch returning to Off does not confirm the bed stopped.
- If movement is unexpected or does not stop, use the physical remote as described in the manufacturer’s instructions and stop testing. Do not keep retrying commands after errors; a command may already have reached the base.
- Keep movement out of unattended or repeating automations. The plugin provides no obstruction detection or guaranteed emergency stop; a network failure can prevent a stop command from arriving.

## Use at your own risk

This independent community plugin is provided **“as is,” without warranty**. You are responsible for checking compatibility, configuring it correctly and supervising operation. To the maximum extent permitted by applicable law, RebootDigital and the project’s contributors accept no liability for injury, property damage, loss or other claims arising from use of the software. See the [MIT license](LICENSE) for the full warranty disclaimer and limitation of liability. This notice does not exclude liability that cannot legally be excluded.

## Installation

The distribution package is named **`homebridge-beautyrest-local`** and the platform is **`BeautyrestLocal`**.

### Homebridge UI (recommended)

1. Open **Plugins** in Homebridge UI and search for **`homebridge-beautyrest-local`**.
2. Install **Beautyrest Local** by RebootDigital.
3. Add your controller IDs and side names using the settings below, then restart Homebridge.

If a broad search finds no results, use the full package name above.

### npm

On the Homebridge host, use your installation’s normal permissions:

```sh
npm install -g homebridge-beautyrest-local@1.7.0
```

### Manual download

Download the `.tgz` package from [Releases](https://github.com/reboot-digital/homebridge-beautyrest-local/releases), then install it on the Homebridge host:

```sh
npm install -g ./homebridge-beautyrest-local-1.7.0.tgz
```

Configure and restart Homebridge. Install only one copy of the plugin.

### Updating an existing installation

Use the plugin’s update option in Homebridge UI, then restart Homebridge. Keep your existing controller IDs and platform entry: normal updates preserve accessory identities and do not require pairing again. Apple Home can retain custom accessory names.

For the original private 1.1.1 development package, install the npm release in place once; that version does not check for public updates. Back up Homebridge before updating. Do not uninstall the plugin, reset Homebridge, or remove its cached accessories as an update step.

## Find your controller IDs

In version 1.5.0 or later, click **Discover beds** above the settings form. After the 10-second scan, choose **Use for Side 1** or **Use for Side 2** to fill an empty side. Rename the side below, then Save and restart Homebridge. Already configured controllers are marked, and discovery will not replace an existing controller. It sends no bed commands. If no controller appears, use the manual steps below and check Wi-Fi/multicast connectivity.

The plugin discovers each base by its controller ID, so you do not need a fixed IP address. Each ID has **12 hexadecimal characters**. Discovered addresses are kept in memory for up to 60 seconds and discarded after communication failures; you still do not need fixed IP addresses. After installing the plugin, open **Homebridge UI → Terminal** on the Homebridge host (not a terminal on an unrelated computer) and run:

```sh
beautyrest-discover
```

The bed must already be connected to Wi-Fi and reachable from Homebridge. The utility listens to local mDNS advertisements for 10 seconds without moving the bed. Copy the value after **Controller ID:** into the matching side’s **Controller ID** field in plugin settings. One base needs one ID; two independent bases need two distinct IDs. Keep the reported IDs private.

If no controllers are found, check that the bases have power and Wi-Fi and that guest-network isolation, VLANs or multicast filtering are not blocking discovery. Do not substitute an IP address or guess an ID from the Wi-Fi MAC address.

For manual discovery on macOS, `dns-sd -B _keeson._tcp local.` lists services; resolve each advertised service with `dns-sd -L "SERVICE NAME" _keeson._tcp local.` and look for `bedinfo` → `device_id`. Press Control-C to stop browsing. Do not assume a controller ID is the same as a printed serial number or Wi-Fi MAC address.

With two bases, the order in discovery does not identify the physical side. Match IDs using your own app/controller information. If identification needs a command test, do it in person with the bed clear and the physical remote available.

## Configuration

In Homebridge UI, open **Beautyrest Local → Settings** and add one or two sides. Use short, distinct names such as **My Side / Other Side**, **His Side / Her Side**, **Left Side / Right Side**, or **Alex’s Side / Sam’s Side**. Save and restart Homebridge. For an isolated setup, use the UI’s child bridge option and pair that bridge in Apple Home.

Names become part of each control label, for example **My Side Flat** or **Her Side Head Up**. Choose phrases that are easy to recognize and say to Siri. For Left/Right labels, use a consistent viewpoint, such as lying in bed. Names do not identify the physical controller: match each ID to the correct base first.

Example platform entry for `config.json` (replace both example IDs):

```json
{
  "platform": "BeautyrestLocal",
  "name": "Beautyrest Local",
  "sides": [
    { "name": "My Side", "id": "aabbccddeeff" },
    { "name": "Other Side", "id": "112233445566" }
  ]
}
```

These IDs are placeholders. Add this object to your existing `platforms` array; do not replace your full Homebridge configuration. For one base, keep just one side entry. Names must be nonempty and controller IDs unique.

By default, the plugin creates **14 switch accessories per side**, for 14 or 28 standard controls total. Enabling all ten optional massage actions gives up to **24 per side** (48 for two sides). Move them to a dedicated room, such as **ErgoBed**, in Apple Home. Accessory identities are based on controller ID and command, so changing a side name keeps their identifiers. Apple Home can retain names you have customized there.

### Custom preset labels

Each side has optional **Position 1 name** and **Position 2 name** fields. Leave them blank for the existing names, or enter names such as **Reading** and **Lounge** to match the positions saved in that base. The side name is included automatically: **My Side Reading**.

For JSON configuration, set `preset1Name` and/or `preset2Name` on the relevant side:

```json
{ "name": "My Side", "id": "aabbccddeeff", "preset1Name": "Reading", "preset2Name": "Lounge" }
```

Save and restart Homebridge. These labels only rename the two recall controls; they do not program a new position or overwrite the base’s saved presets. [Set the positions using the physical remote first](#set-your-saved-positions). Renaming keeps the existing accessory identifiers. Apple Home may retain names you have customized there; adjust those names in Home if needed.

### Set your saved positions

For the **pictured Beautyrest Black Luxury remote with I and II buttons**, the manufacturer’s [owner’s manual, printed page 12 (PDF page 14)](https://images.thdstatic.com/catalog/pdfImages/96/96525632-2a07-5173-aac0-c73acf82a35e.pdf#page=14) specifies this procedure. Other models may differ; use the instructions supplied with your base if its remote or procedure differs.

1. Follow [Testing safely](#testing-safely), and use the remote paired to the intended base.
2. Use the remote’s head and foot arrows to reach the position you want to store.
3. Press and hold **I** to save **Position 1**, or **II** to save **Position 2**, **until the lights at the top of the remote cycle**, then release. This light-cycle confirmation was reported by the owner of the pictured remote; the manufacturer’s manual specifies approximately 7 seconds. **Saving replaces that button’s previous position.**
4. With the area clear, move to another position, then briefly press the same I or II button to check recall with the remote first.
5. In Apple Home, turn on that side’s **Position 1** or **Position 2** switch once to check it recalls the same position. If you set custom labels, these may have names such as **My Side Reading**.

For independently controlled split bases, repeat separately with each base’s own remote and check each side. The plugin recalls **I → Position 1** and **II → Position 2**; renaming a button does not change its stored position. No HomeKit re-pairing is needed when changing a saved position. Do not use a factory-reset procedure to save presets.

### Optional experimental lumbar support for saved positions

On the tested bed, the physical **I/II memory buttons do not retain lumbar position**. This optional feature adds an approximate lumbar adjustment to the existing Position 1 or Position 2 control. It is **disabled by default**, preserves those accessories’ identities, and does not overwrite the remote’s saved head/feet positions. Each side and preset has its own opt-in setting.

Follow [Testing safely](#testing-safely): clear the area, keep the remote available, and turn massage off. Then open plugin settings, choose the intended side, and find **Optional experimental lumbar support for saved positions**.

1. **Save your head and feet position.** Move them where you want with the physical remote. Hold **I / Position 1** or **II / Position 2** until the lights at the top of the remote cycle, then release to save. This was confirmed on the pictured remote; [follow your base’s instructions](#set-your-saved-positions) if its remote differs.
2. **Measure full lowering time.** Use the remote and a stopwatch to lower lumbar from fully raised to fully lowered, then release. Enter the elapsed seconds plus a small margin in **Full lowering time (seconds)**. Measure your own base; do not copy another model’s value.
3. **Measure your preferred lumbar setting.** Start fully lowered. Time a raise to the support level you want, then release. Enter those seconds in **Position 1 raise time (seconds)**.
4. **Enable Position 1 lumbar assist.** To set up Position 2 as well, repeat step 3 from fully lowered, enter **Position 2 raise time (seconds)**, and enable Position 2. A raise time of zero leaves lumbar fully lowered.
5. **Save, restart, and test.** Save the settings and restart Homebridge. With the area clear and remote ready, press the existing Position 1 or 2 button in Apple Home. Repeat calibration separately for another bed side.

The sequence is **lower lumbar fully → raise lumbar for the selected time → recall the native head/feet preset**. Lumbar goes first so no Stop/Release status request interrupts the native preset. Each activation starts from the bottom instead of trusting an estimate after remote adjustments. Timing remains approximate: there is no verified lumbar-position or endpoint feedback.

Example for the physically tested **My Side** only: full upward travel was measured at 9.28 seconds and downward travel at 8.97 seconds. A 9.5-second lowering followed by a 4.6-second raise gave owner-confirmed stronger, approximately halfway support. **4.6 seconds is not a measured 50% position.** Other bases, load conditions and preferred support levels require their own calibration.

```json
"lumbarAssist": {
  "resetSeconds": 9.5,
  "preset1": { "enabled": true, "raiseSeconds": 4.6 },
  "preset2": { "enabled": false }
}
```

Add this optional object to the relevant side entry. When omitted or disabled, the preset continues to send only its original native recall command. Each movement is bounded to 30 seconds; use only the measured time needed on your base.

During enabled lumbar assist, the existing preset switch stays **On while the software sequence is active**; HomeKit acknowledges the request promptly. Turn that same switch **Off to cancel the remaining timed steps**. Other same-side commands are rejected while it is busy. The switch returns Off after the native preset request is sent, which does not confirm the head/feet have finished moving. Use the physical remote for native preset movement. Remote actions do not cancel the plugin’s queued lumbar steps; avoid mixing controls during a sequence. Do not run unattended or repeating movement automations.

An error aborts the remaining sequence without replaying movement. The plugin attempts a fresh Release after a failed or cancelled lumbar hold, but a broken network can prevent delivery. Background failures appear in Homebridge logs; they cannot retroactively reject the initial HomeKit request. Cancelling during discovery sends no movement. Settings, discovery and startup never move the bed automatically.

Supervised owner confirmation on **My Side only**, 2026-12-10: three 2-second raises from fully lowered felt consistent; a full timed lowering worked; lumbar-first/native-Position-1-last worked with 2-second and 4.6-second raises (the 2-second sequence was started from Flat), with correct head/feet pose, stopped movement and Other Side unchanged. Position 2, Other Side, long-term accuracy and cancellation on physical hardware remain unverified. The installed 1.6.0 plugin was not changed by those tests.

### Choose which controls appear

In Homebridge UI, open a side’s **Controls in Apple Home** settings and turn off any controls you do not want. Save and restart Homebridge. Each side can have a different selection. **The original 14 controls stay enabled by default**, including when updating an existing setup. The ten new massage actions are **off by default**; enable only the ones you want.

For JSON configuration, add a `controls` object to the relevant side. Omitted standard controls stay enabled; explicitly `false` disables them. Optional massage actions require an explicit `true`:

```json
{ "name": "My Side", "id": "aabbccddeeff", "controls": { "massage": false, "massageTimer": false } }
```

Standard control keys: `light`, `flat`, `zeroG`, `snore`, `preset1`, `preset2`, `headUp`, `headDown`, `feetUp`, `feetDown`, `lumbarUp`, `lumbarDown`, `massage`, `massageTimer`.

Disabling a control removes its accessory from Apple Home and Siri. If a scene or automation uses it, update that scene first. Re-enabling uses the same accessory identifier, but Apple Home may require you to restore its room, name or automation links. Controls that remain enabled keep their existing identities. This setting does not change the bed’s saved presets or physical remote.

### Setup choices and name preview

Above the settings form, choose a starting set for each side:

- **Essential controls (6):** Bed Light Toggle, Flat, Zero G, Snore, Position 1 and Position 2.
- **All standard controls (14):** all original controls, with optional massage actions off.

These buttons replace that side’s control selection. They keep its controller ID, side name and preset labels. Review **Preview accessory names**, then adjust individual controls in the form before saving. Nothing is saved until you press **Save**; restart Homebridge to apply the changes. Removing a control can affect its scenes and automations. Opening settings never changes a selection automatically.

### Optional massage actions

In **Controls in Apple Home**, enable the desired optional actions for each side, then **Save and restart Homebridge**:

| Action | What it does | JSON key |
| --- | --- | --- |
| Massage On / Off | Starts both motors if needed, preserving existing nonzero intensities, or requests both off. | `massageOn` / `massageOff` |
| Head Massage On / Off | Starts or stops only the head motor. | `headMassageOn` / `headMassageOff` |
| Foot Massage On / Off | Starts or stops only the foot motor. | `footMassageOn` / `footMassageOff` |
| Head Massage Increase / Decrease | Requests one controller step for the head motor. | `headMassageUp` / `headMassageDown` |
| Foot Massage Increase / Decrease | Requests one controller step for the foot motor. | `footMassageUp` / `footMassageDown` |

For example, enable combined On/Off while keeping the other defaults:

```json
{ "name": "My Side", "id": "aabbccddeeff", "controls": { "massageOn": true, "massageOff": true } }
```

These remain **momentary action buttons**, not live status switches. Repeating On preserves a motor that is already running; Off requests zero intensity. The other zone is unchanged by a zone-specific action. Intensity adjustments stay within the recognized 0–6 status range, and the plugin fails rather than repeating an uncertain command after an error.

Use massage controls with the bed idle and the physical remote available. Their status reads use the controller’s RELEASE frame, as the existing toggle does, so avoid using them during bed movement. Check each enabled action in person on your own base. All ten were owner-confirmed on **My Side only** on 2026-11-27; Other Side, the full intensity range/boundaries and other controller models remain unverified. See [physical validation details](docs/REMOTE-CONTROLS.md#massage-validation-in-160).

The existing **Massage Timer Cycle** still advances the bed’s native timer. Exact 10/20/30-minute selection, remaining duration and full timed expiry are unverified, so fixed-duration buttons are not offered.

### Keep Apple Home uncluttered

To keep controls available in their room, Siri and scenes while reducing clutter:

1. Put the bed controls in a dedicated room, such as **ErgoBed**.
2. Open each accessory’s settings and turn **Add to Home View** off for tiles you do not need on the main screen.
3. Open **Status** or **Status and Notifications**, where available, and turn **Include in Home Summaries** off. These are momentary controls, so their Off value is not a useful bed-status summary. See [Apple’s instructions](https://support.apple.com/en-us/105042).
4. Keep just your preferred controls or a few scenes, such as **Bed Flat**, in Home View.

These display preferences are set in Apple Home; the plugin cannot choose their defaults. Hiding tiles or summaries does not disable Siri, scenes or automations. Review any movement automations separately.

## Controls

| Button | Action |
| --- | --- |
| Bed Light Toggle | Toggles the under-bed light. It cannot reliably set or report On/Off. |
| Flat | Requests the controller’s Flat position. |
| Zero G | Requests the controller’s Zero G position. |
| Snore | Requests the controller’s Anti-Snore preset. |
| Position 1 | Recalls saved preset 1. The plugin does not save or overwrite it. |
| Position 2 | Recalls saved preset 2. The plugin does not save or overwrite it. |
| Head Up / Head Down | Brief head movement, then RELEASE. |
| Feet Up / Feet Down | Brief foot movement, then RELEASE. |
| Lumbar Up / Lumbar Down | Brief lumbar movement, then RELEASE. |
| Massage Toggle | Reads both motors; starts both if both are off, otherwise attempts to turn both off. |
| Massage Timer Cycle | Advances the controller’s built-in massage timer, like the remote’s timer button. It does not select a known duration from HomeKit. |

Manual adjustments use a **650 ms nudge** followed by RELEASE. This is not hold-to-move control. The plugin rejects overlapping commands to the same side; wait for the button to reset before pressing another. Different sides can operate independently. Optional experimental preset lumbar assist uses the separately calibrated timed sequence described above.

Position and Flat/Zero G commands ask the base to run its own movement routine. There is no position percentage, motion sensor, obstruction detection, or separate emergency-stop accessory. Keep the normal remote available. A network failure can prevent delivery of RELEASE; the plugin attempts a fresh stop connection after a failed manual adjustment, but cannot guarantee a stop over a broken network.

### Siri and scenes

Because the controls are switches, Siri requests take the form **“Turn on My Side Flat.”** For a more natural phrase, create an Apple Home scene called **Bed Flat** that turns on the desired Flat switch(es), then say **“Set Bed Flat.”**

Use explicit positions for predictable scenes. The original light and Massage Toggle controls are toggles: repeating a scene containing them can reverse the previous result. Massage Timer Cycle also advances a selection, so it is best used as a button; HomeKit does not show the selected timer duration. For predictable massage scenes, enable the optional Massage On/Off actions and turn on the appropriate action switch. Turning a standard action switch Off does not send a bed command; turning an assisted preset Off can cancel its active software sequence. Avoid unattended or repeating movement automations.

## Troubleshooting

### Connection check and support report

In plugin settings, with the bed idle:

1. Click **Check connections**. The plugin checks discovery and whether each configured controller accepts a TCP connection on port 5000. It sends no bed command frames and closes the connections. A reachable port does not establish protocol compatibility or show the bed’s physical state.
2. For a discovery failure, check power/Wi-Fi and multicast access. For a discovered but unreachable controller, check network isolation and TCP connectivity. An invalid ID needs correction in the form. The check uses current form values; it does not save them.
3. Click **Prepare support report**, review it, then **Copy report**. If copying is blocked, select and copy the report manually. Include it with your model/app information in a [support issue](https://github.com/reboot-digital/homebridge-beautyrest-local/issues).

The report includes plugin/Homebridge/Node/UI versions (or `unknown` if unavailable), OS/architecture, selected controls and the latest connection-check results. It excludes controller IDs, IP addresses, side/preset names, HomeKit data and arbitrary error messages. It does not submit an issue or send a message. Changing controller IDs invalidates connection results; prepare a fresh report after settings changes.

### Common issues

| Symptom | Check |
| --- | --- |
| Configuration error after an update | Existing accessories are preserved but unavailable until settings are corrected. Check side names and controller IDs, then restart. |
| No controls after restart | Configure one or two sides with distinct 12-character hexadecimal IDs and nonempty names. Check the Homebridge log. |
| Communication failure | Confirm power/Wi-Fi, the controller ID, mDNS access and TCP 5000 connectivity from the Homebridge host. Fixed IPs do not replace discovery. |
| A button shows Off immediately | Expected: switches are momentary and do not show the physical state. |
| Another command is rejected | Wait for the current same-side command and reset to finish. |
| Position 1 looks like Flat | Check the preset saved on that particular base. “Position 1” does not guarantee Lounge. |
| Light scene behaves inconsistently | It is a toggle, without reliable state. Use it as a button rather than a stateful light. |
| A feature does nothing | Your controller or base may differ from the tested bed, or may lack that feature. Report the model and symptom. |
| Old controls remain | Check for a second plugin installation or platform entry. Back up Homebridge before removing cached accessories. |

If movement does not stop as expected, use the physical remote and stop testing. Do not repeatedly retry commands to diagnose a moving bed.

## Privacy and networking

No telemetry, analytics, external API, cloud login, or subscription is used by the plugin. Runtime traffic consists of local mDNS discovery and TCP commands/status replies, plus command-free TCP reachability checks when requested in settings. Package installation and updates use npm/GitHub as usual. Controller IDs remain in your local Homebridge configuration and accessory serial numbers.

The controller protocol is unencrypted and the plugin adds no controller authentication. Use a trusted home network. Do not forward TCP port 5000 or expose Homebridge/controller services to the public internet.

Before sharing an issue or screenshot, remove controller IDs, IP addresses, HomeKit PINs/QR codes, household names, access tokens, and your full `config.json`. Report only the model, app name, plugin/Homebridge/Node versions, command attempted, and a redacted error description.

## Development

```sh
npm ci --ignore-scripts
npm run check
npm test
npm pack --dry-run
```

Tests use fake mDNS advertisements, loopback TCP controllers, and real Homebridge/HAP accessory classes with the hardware transport replaced. They do not discover or operate your bed. Tests cover framing, invalid responses, timeouts, movement release/recovery, massage progression, same-side concurrency, cached accessories, momentary resets, and configuration validation.

See [compatibility](docs/COMPATIBILITY.md) and [remote control coverage](docs/REMOTE-CONTROLS.md) for physical test results and remaining limitations.

## Support the project

If Beautyrest Local makes your setup easier, you can [buy RebootDigital a coffee](https://buymeacoffee.com/rebootdigital) to support future development. Donations are optional; the plugin is free and all features remain available to everyone.

## License

[MIT](LICENSE) © 2026 RebootDigital.
