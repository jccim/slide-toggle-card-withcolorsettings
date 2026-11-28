# Slide Toggle Card (with Color Settings)

A bidirectional slide-to-confirm toggle card for Home Assistant with real-time entity state tracking, full visual editor support, keyboard accessibility, and customizable per-state slider track and knob colors.

> **Credits:** Forked from [ChadH360/slide-toggle-card](https://github.com/ChadH360/slide-toggle-card), originally inspired by [itsbrianburton/slide-confirm](https://github.com/itsbrianburton/slide-confirm).

> **Credits:** Claude and Gemini did most of coding work (extension and refactoring)

## Features

* **Bidirectional Slide-to-Confirm:** Slide left-to-right to trigger one service and right-to-left to trigger another, preventing accidental taps on critical entities like locks, garage doors, alarms, or appliances.
* **Live Entity State Tracking & Auto-Resync:** Automatically positions the knob and updates labels and icons to reflect `target_entity`. If a service call fails or the entity state fails to update within 5 seconds, the knob smoothly resyncs to the entity's actual state.
* **Per-State Custom Colors & CSS Variables:** Independently style the slider track and knob background colors for the `left`, `right`, and `unknown` states using Hex codes, `rgba()`, CSS gradients, or Home Assistant theme variables (`var(--...)`). Colors are also exposed as `--stc-*` CSS custom properties for themes and `card-mod`.
* **Horizontal, Vertical & Sections Layouts:** Choose between a compact `horizontal` layout or a centered `vertical` layout (icon, name, and full-width slider), with native sizing support for Home Assistant **Sections** dashboards.
* **Unknown State Handling:** Configure whether an unrecognized or `unavailable` entity state disables the slider (`disabled`) or centers the knob (`enabled`) so you can slide in either direction before it snaps back.
* **Keyboard & Accessibility Support:** Focus the knob via `Tab` and use `ArrowRight` / `ArrowLeft` to trigger actions, complete with ARIA slider attributes and `@media (prefers-reduced-motion: reduce)` support.
* **Touch & Scroll Safety:** Multi-touch gestures are ignored during an active slide, and interrupted gestures (`pointercancel`, such as scrolling a mobile dashboard) safely snap the knob back without firing services.
* **Visual UI Editor:** Configure every option—including entities, states, icons, colors, and service calls—directly in the Home Assistant dashboard editor without writing YAML.

## Installation

### Option 1: HACS (Custom Repository)

1. Open **HACS** in Home Assistant.
2. Click the three-dot menu (`⋮`) in the top-right corner and select **Custom repositories**.
3. Enter `https://github.com/jccim/slide-toggle-card-withcolorsettings` as the **Repository**, select **Dashboard** (or **Lovelace**) as the **Category**, and click **Add**.
4. Locate **Slide Toggle Card (Color Settings)** in HACS and click **Download**.
5. Reload your browser when prompted.

### Option 2: Manual Installation

1. Download `slide-toggle-card-with-color-settings.js` from the [latest release](https://github.com/jccim/slide-toggle-card-withcolorsettings/releases) (or repository root).
2. Copy the file into your Home Assistant `/config/www/` folder.
3. In Home Assistant, go to **Settings → Dashboards**, click the three-dot menu (`⋮`) in the top-right corner, and select **Resources**.
4. Click **Add Resource**, set the URL to `/local/slide-toggle-card-with-color-settings.js`, choose **JavaScript Module**, and click **Create**.
5. Hard-refresh your browser (`Ctrl + Shift + R` or `Cmd + Shift + R`).

## Configuration

You can configure the card through the Home Assistant visual card editor or via YAML. When adding a new card in the UI, it automatically pre-fills a working configuration for the first `light` or `switch` entity found in your system.

### General & Layout Options

| Option | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `type` | string | **Yes** | — | Must be `custom:slide-toggle-card-with-color-settings`. |
| `target_entity` | string | **Yes** | — | Entity ID tracked by the slider (e.g., `lock.front_door`). |
| `name` | string | No | `'My Slider'` | Card title displayed above the slider. |
| `icon` | string | No | `'mdi:door'` | Header icon displayed next to or above the title. |
| `layout` | string | No | `'horizontal'` | Card layout: `'horizontal'` or `'vertical'`. |

### Entity States, Text & Icons

| Option | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `left_state` | string | **Yes** | `'off'` | Entity state value that places the knob on the left (e.g., `off`, `locked`, `closed`). |
| `right_state` | string | **Yes** | `'on'` | Entity state value that places the knob on the right (e.g., `on`, `unlocked`, `open`). |
| `unknown_state` | string | No | `'disabled'` | Behavior when entity state is neither `left_state` nor `right_state`: `'disabled'` (greyed out) or `'enabled'` (slideable from center, snaps back after 1s). |
| `left_text` | string | **Yes** | `'Slide Right'` | Track label shown when the entity is in `left_state`. |
| `right_text` | string | **Yes** | `'Slide Left'` | Track label shown when the entity is in `right_state`. |
| `unknown_left_text` | string | No | `'Unknown'` | Left-side track label shown in an unknown state. |
| `unknown_right_text` | string | No | `''` | Right-side track label shown in an unknown state. |
| `left_icon` | string | No | `'mdi:lock'` | Knob icon shown when in `left_state`. |
| `right_icon` | string | No | `'mdi:lock-open'` | Knob icon shown when in `right_state`. |
| `unknown_icon` | string | No | `'mdi:help-circle'` | Knob icon shown when in an unknown state. |

### Per-State Color Options

Accepts any valid CSS `background` value, including Hex codes (`#4caf50`), translucent `rgba()` values (`rgba(76, 175, 80, 0.2)`), CSS gradients, or Home Assistant theme variables (`var(--success-color)`). Leave blank to inherit your active Home Assistant theme colors.

> **Note:** When `unknown_state` is set to `'disabled'`, the knob always uses the disabled grey color so the card clearly communicates its inactive state, even if `unknown_knob_color` is set.

| Option | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `left_slider_color` | string | No | `''` | Slider track background color in `left_state`. |
| `right_slider_color` | string | No | `''` | Slider track background color in `right_state` (also colors the drag fill). |
| `unknown_slider_color` | string | No | `''` | Slider track background color in an unknown state. |
| `left_knob_color` | string | No | `''` | Knob background color in `left_state`. |
| `right_knob_color` | string | No | `''` | Knob background color in `right_state` (also tints the active icon in `vertical` layout). |
| `unknown_knob_color` | string | No | `''` | Knob background color in an unknown state (used when `unknown_state: enabled`). |

### Slide Actions

| Option | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `slide_right_service` | string | **Yes** | — | Service called when sliding left → right (e.g., `cover.open_cover`). |
| `slide_right_entity` | string | No | — | Target entity ID for `slide_right_service`. |
| `slide_right_data` | string | No | — | JSON string of extra service parameters (e.g., `'{"option": "Heat"}'`). |
| `slide_left_service` | string | **Yes** | — | Service called when sliding right → left (e.g., `cover.close_cover`). |
| `slide_left_entity` | string | No | — | Target entity ID for `slide_left_service`. |
| `slide_left_data` | string | No | — | JSON string of extra service parameters (e.g., `'{"option": "Cool"}'`). |

## Keyboard Accessibility

* Press `Tab` to focus the slider knob (`role="slider"`).
* Press `ArrowRight` when the entity is in `left_state` (or `unknown` with `unknown_state: enabled`) to trigger `slide_right_service`.
* Press `ArrowLeft` when the entity is in `right_state` (or `unknown` with `unknown_state: enabled`) to trigger `slide_left_service`.

## Theme & `card-mod` CSS Variables

Configured colors are applied to the card host element as CSS custom properties, allowing you to style cards globally in a Home Assistant theme or override styles via `card-mod` (targeting `.track`, `.knob`, and `.fill`):

| CSS Variable | Description |
| :--- | :--- |
| `--stc-left-slider-color` | Track background when `data-side="left"`. |
| `--stc-right-slider-color` | Track background when `data-side="right"` (and default drag fill color). |
| `--stc-unknown-slider-color` | Track background when `data-side="unknown"`. |
| `--stc-left-knob-color` | Knob background when `data-side="left"`. |
| `--stc-right-knob-color` | Knob background when `data-side="right"`. |
| `--stc-unknown-knob-color` | Knob background when `data-side="unknown"`. |
| `--stc-track-color` | Default fallback track background (`var(--primary-background-color, #f5f5f5)`). |
| `--stc-knob-color` | Default fallback knob background (`var(--primary-color, #03a9f4)`). |
| `--stc-fill-color` | Default fallback drag fill background (`var(--primary-color, #03a9f4)`). |
| `--stc-icon-color` | Color of the icon inside the knob (`#fff`). |

## YAML Examples

### Garage Door (Custom Colors with Hex & `rgba`)

```yaml
type: custom:slide-toggle-card-with-color-settings
name: Garage Door
icon: mdi:garage
layout: vertical
target_entity: cover.garage_door
left_state: closed
right_state: open
left_text: Slide to open
right_text: Slide to close
left_icon: mdi:garage
right_icon: mdi:garage-open
left_slider_color: rgba(76, 175, 80, 0.2)
left_knob_color: '#4caf50'
right_slider_color: rgba(244, 67, 54, 0.2)
right_knob_color: '#f44336'
unknown_slider_color: '#424242'
unknown_knob_color: '#9e9e9e'
slide_right_service: cover.open_cover
slide_right_entity: cover.garage_door
slide_left_service: cover.close_cover
slide_left_entity: cover.garage_door
```

### Front Door Lock (Horizontal Layout with Theme Variables)

```yaml
type: custom:slide-toggle-card-with-color-settings
name: Front Door
icon: mdi:door-closed-lock
layout: horizontal
target_entity: lock.front_door
left_state: locked
right_state: unlocked
left_text: Slide to unlock
right_text: Slide to lock
left_knob_color: var(--success-color)
right_knob_color: var(--warning-color)
slide_right_service: lock.unlock
slide_right_entity: lock.front_door
slide_left_service: lock.lock
slide_left_entity: lock.front_door
```

### Input Select with Service Data JSON

```yaml
type: custom:slide-toggle-card-with-color-settings
name: Thermostat Mode
icon: mdi:thermostat
target_entity: input_select.hvac_mode
left_state: Cool
right_state: Heat
unknown_state: enabled
left_text: Slide for Heat
right_text: Slide for Cool
unknown_left_text: Cool
unknown_right_text: Heat
left_icon: mdi:snowflake
right_icon: mdi:fire
left_knob_color: '#2196f3'
right_knob_color: '#ff5722'
slide_right_service: input_select.select_option
slide_right_entity: input_select.hvac_mode
slide_right_data: '{"option": "Heat"}'
slide_left_service: input_select.select_option
slide_left_entity: input_select.hvac_mode
slide_left_data: '{"option": "Cool"}'
```
