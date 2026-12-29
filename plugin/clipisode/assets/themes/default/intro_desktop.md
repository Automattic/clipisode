# `intro_desktop.html` — Default Intro (Desktop) Screen

Desktop variant of the invitation flow's intro screen. Used by the public invitation route (default `/invitation/<slug>`, configurable via `Clipisode_Invitation::get_prefix()`) when a guest opens an invitation link in a desktop browser.

For shared theme conventions (lock model, placeholder tokens, slot injection, reseed workflow, default logo handling) see [`README.md`](README.md). This file covers what's specific to the desktop intro.

## Layout

The guest sees the logo, host name, topic, instructions, and **Reply on this device**. A QR code and the invitation URL let them switch to their phone. The host line disappears when the topic has no host.

The video column appears when the topic has an intro video or an author adds blocks to that column. Custom blocks appear above the player. On narrow screens the columns stack. Short windows can scroll to reach every action.

## Lock model — desktop specifics

The shared lock-model categories (author-controlled / structural / PHP-injected) are described in the README. This screen's specific assignments:

| Block | Category | Authors can |
|---|---|---|
| Logo (`core/image`) | Author-controlled, no lock | Replace with any Media Library image, resize, link, move, delete. Default is the imported `icon.png`. |
| Host name (`core/paragraph`) | Author-controlled, no lock | Edit, reorder or remove the host line. |
| Topic title (`core/heading`) | Author-controlled, `lock: {move, remove}` | Edit text, change heading level (H1→H2→H3…), pick from the S/M/L/XL/XXL size scale, change color, etc. |
| Instructions paragraph | Author-controlled, `lock: {move, remove}` | Edit text and styling. |
| On-device reply button | Author-controlled | Opens the mobile reply flow on the current device, including desktop browsers. |
| QR helper paragraph | Author-controlled, `lock: {move, remove}` | Edit text and styling. |
| QR placeholder (`core/image`) | Author-controlled, `lock: {remove}` only | Resize, pad, border, change alignment, **and reorder** (move above the logo, etc.). Lock prevents removal so the public renderer always finds a `clipisode-introd-qr-image` figure to swap for the live QR mount at request time. |
| Root group | Structural, `lock: {move, remove}` | Reorder/replace children, change padding/background. |
| Card group | Structural, `lock: {move, remove}` | Same. Could even add a third column. |
| Right column group | Structural, `lock: {move, remove}` | Reorder children, add new blocks inside the right column. |
| Left column group | Structural, `lock: {move, remove}` | Drop their own blocks in. The renderer **appends** the topic intro video below them. |
| URL slot (`core/group`) | PHP-injected, `templateLock: "all"` | Adjust padding/margin/background only. |

## Logo sizing

The default logo is 48px wide. WordPress saves the width on the image and calculates its height from the aspect ratio. A square logo renders at 48×48 and a 200×400 portrait logo renders at 48×96. Authors can resize the image in the block toolbar.

## QR placeholder vs. live QR

The starter HTML embeds a real `core/image` block with class `clipisode-introd-qr-image` pointing at the imported `sample-qr.png` placeholder. Authors edit the figure like any other image — resize handle, padding, border, alignment, reorder.

The public template replaces the placeholder figure with a QR code that encodes the current invitation URL. The code follows the block’s position, with its size and spacing set in `clipisode-flow.php`. The removal lock keeps the target available for the renderer.

## Related files

- [`README.md`](README.md) — shared theme conventions.
- `plugin/clipisode/assets/templates/clipisode-flow.php` — public renderer. Look for `if ( $st === 'intro_desktop' )`.
- `plugin/clipisode/includes/class-post-types.php` — seeder, editor canvas CSS for `screen_type === 'intro_desktop'`.
