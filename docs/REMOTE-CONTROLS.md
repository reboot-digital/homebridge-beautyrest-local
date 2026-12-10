# Remote control coverage

This is the owner-provided Beautyrest Black remote used with the tested split-bed setup. Its photo helps identify the layout; it does not prove another controller uses the same protocol. Unique controller/base model and firmware details still matter.

<img src="https://raw.githubusercontent.com/reboot-digital/homebridge-beautyrest-local/main/docs/images/beautyrest-black-remote.jpg" alt="Beautyrest Black physical remote reference" width="220">

| Physical remote function | Plugin control | Coverage |
| --- | --- | --- |
| Head up/down | Head Up / Head Down | Brief 650 ms nudges followed by RELEASE, rather than continuous hold. |
| Foot up/down | Feet Up / Feet Down | Brief 650 ms nudges followed by RELEASE. |
| Lumbar support up/down | Lumbar Up / Lumbar Down | Brief 650 ms nudges followed by RELEASE. |
| Under-bed light | Bed Light Toggle | Toggle; no reliable reported light state. |
| Flat | Flat | Native preset request. |
| ZERO G | Zero G | Native preset request. |
| I / II short press | Position 1 / Position 2 | Recall only; exact saved positions belong to each base. |
| SNORE | Snore, added in 1.3.0 | Owner confirmed the expected position and automatic stopping on My Side. |
| Timer clock / 10, 20, 30 indicators | Massage Timer Cycle, added in 1.3.0 | Owner confirmed native button behavior on My Side. No selected-duration display in HomeKit. |
| Separate head and foot massage buttons | Massage Toggle | Partial: plugin starts both motors if both are off, otherwise attempts to turn both off. Version 1.6.0 adds opt-in combined On/Off and separate head/foot On/Off/Increase/Decrease, owner-confirmed on My Side only on 2026-11-27. Other Side and full intensity boundaries remain unverified. |
| Hold I / II to save positions | No plugin equivalent | Use the physical remote. The plugin does not overwrite presets. |

## Save positions for the Apple Home buttons

Follow the [remote preset setup instructions in the README](../README.md#set-your-saved-positions). On the pictured remote, move head/feet to the desired position, then hold I for Position 1 or II for Position 2 until the lights at the top cycle; release to save. That light-cycle confirmation was owner-reported on 2026-12-10. Verify recall using the remote, then test the corresponding Apple Home button in person. The README links the manufacturer’s model-specific procedure; other remotes can differ. Saving replaces the previous preset, while a custom plugin label only changes its name.

Read [Testing safely](../README.md#testing-safely) before operating the base. The software’s [use-at-your-own-risk notice and license terms](../README.md#use-at-your-own-risk) also apply.

### Optional experimental lumbar support

The tested base’s native I/II memories do not retain lumbar position. [Preset lumbar assist](../README.md#optional-experimental-lumbar-support-for-saved-positions) is an opt-in, approximate timing feature, not a new native memory command. It lowers lumbar for a calibrated full-travel duration, raises it for that preset’s chosen duration, then recalls I or II. It preserves the existing accessory identifiers and does not overwrite head/feet presets.

On 2026-12-10, the owner moved My Side lumbar through several positions while a private helper captured 20 idle status replies. No usable lumbar position or endpoint reading was established. Subsequent supervised tests confirmed repeated 2-second raises from fully lowered, a 9.5-second full lowering, and lumbar-first/Position-1-last sequences with 2-second and 4.6-second raises. The owner confirmed correct head/feet pose and lumbar support, stopped movement and Other Side unchanged. The 4.6-second setting was perceived as approximately halfway support; it is not sensor-measured 50% travel.

During one staged test, two JavaScript discovery attempts failed before movement. Native macOS mDNS resolved the controller by its exact TXT ID. A later combined attempt also stopped at discovery before a refreshed browse succeeded. This does not establish a permanent discovery fix. The production change refreshes queries only within the same bounded window; no uncertain movement is retried.

These tests used a private supervised helper, not a live Homebridge upgrade. Position 2, Other Side, other models, long-term repeatability and cancellation on real hardware remain unverified. The public implementation is covered by loopback transport and Homebridge/HAP tests for sequencing, cancellation, shutdown, error abort and identity preservation.

## Timer behavior

Massage Timer Cycle mirrors the remote button by asking the controller to advance its own timer selection. The controller handles the timing, independently of the Homebridge process. The plugin neither starts a Homebridge countdown nor assumes that one press always means 10 minutes.

The remote has 10/20/30-minute indicators. The plugin has not validated a reliable timer-status field for this controller, so it does not offer fixed 10-, 20- and 30-minute selectors, report a remaining duration, or promise a particular starting/cycling/off sequence. The manufacturer app did not update its displayed setting live during testing, so exact duration selection and expiry were not independently verified. A successful status reply confirms receipt of a recognized protocol frame, not the selected duration or physical pose.

Use the timer control as a button rather than a repeated scene action. The plugin does not automatically turn massage on before cycling its timer, nor repeat a timer command after a network failure. An uncertain command may already have reached the controller.

## Evidence and validation status

The manufacturer-authored [Beautyrest Black Luxury quick setup guide, remote diagram on page 3](https://jcpenney.scene7.com/is/content/jcpenneyimages/Beautyrest%20Black%20Luxury%20Quick%20Set%20Up%20Guidepdf) labels the Snore and massage timer controls. Its layout matches the pictured remote.

The native TCP command mapping was cross-checked against independent implementation evidence in [smartbed-mqtt's command constants](https://github.com/richardhopton/smartbed-mqtt/blob/2ea8b1d5d0dbbe58a806fca48aec7b2e5a8e69c9/src/Common/Commands.ts), [ErgoMotion preset mapping](https://github.com/richardhopton/smartbed-mqtt/blob/2ea8b1d5d0dbbe58a806fca48aec7b2e5a8e69c9/src/ErgoMotion/setupPresetButtons.ts), and [massage control mapping](https://github.com/richardhopton/smartbed-mqtt/blob/2ea8b1d5d0dbbe58a806fca48aec7b2e5a8e69c9/src/ErgoMotion/setupMassageButtons.ts). This is protocol evidence, not physical compatibility confirmation for every controller.

Automated tests confirm the exact commands, one-shot behavior, errors without replay, momentary resets, same-side exclusion, and preservation of existing accessories during upgrade. During supervised testing, the owner confirmed that Snore on My Side recalled the expected position and stopped on its own. The native timer command was sent twice on My Side; the owner observed massage starting and confirmed the timer button appeared to behave normally. The app did not update live. Exact 10/20/30-minute selections, full timed expiry and these new commands on the second side remain unverified. Massage-off behavior for status levels up to six is covered by fake-controller tests; the highest physical massage intensities were not newly tested.

## Massage validation in 1.6.0

Supervised checks on 2026-11-27 used this working version’s transport directly on **My Side only**. The owner confirmed combined Massage On/Off, Head On/Off/Increase/Decrease and Foot On/Off/Increase/Decrease. Repeating combined On left both motors running at the same intensity. During separate-zone tests, the other motor stayed off; Other Side remained unchanged throughout. Both motors were off at the end. No live Homebridge update or new Apple Home tile test was performed in that session.

The initial Head Decrease attempt returned an error with an uncertain physical result. After a supervised reset and fresh test sequence, Decrease returned lower status and the owner confirmed weaker massage. No uncertain command was automatically replayed. A separate short discovery attempt failed before sending a command; a longer command-free scan found the controller. Subsequent tests used a 10-second discovery window, now also used for runtime address discovery.

The second base, highest intensities, full range boundaries and fixed timer duration/expiry remain unverified. These results establish the tested actions on this base, not universal controller compatibility. All ten optional actions remain off by default.
