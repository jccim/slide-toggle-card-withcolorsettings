/**
 * Slide Toggle Card (with Color Settings) for Home Assistant
 *
 * Forked from https://github.com/ChadH360/slide-toggle-card
 * Inspired by the original slide-confirm card by itsbrianburton
 * (https://github.com/itsbrianburton/slide-confirm)
 *
 * Colors
 *   Per-state colors are set in the card config (any CSS background value:
 *   hex, rgba(), a CSS variable, even a gradient):
 *     left_slider_color, right_slider_color, unknown_slider_color
 *     left_knob_color,   right_knob_color,   unknown_knob_color
 *   They are applied as CSS custom properties on the card, so a theme or
 *   card-mod can also set them directly:
 *     --stc-<left|right|unknown>-slider-color
 *     --stc-<left|right|unknown>-knob-color
 *   Other overridable variables: --stc-track-color, --stc-knob-color,
 *   --stc-fill-color, --stc-icon-color.
 */

const CARD_TYPE = 'slide-toggle-card-with-color-settings';
const CARD_VERSION = '0.8.0';

console.info(
  `%c SLIDE-TOGGLE-CARD-WITH-COLOR-SETTINGS %c v${CARD_VERSION} `,
  'color:#fff;background:#03a9f4;font-weight:bold;',
  'color:#03a9f4;background:#fff;font-weight:bold;'
);

const KNOB_SIZE = 48;
const TRACK_PADDING = 4;
const SLIDE_THRESHOLD = 0.75;
const UNKNOWN_HOLD_MS = 1000;
const KNOB_ANIMATION_MS = 300;
// If the entity state does not change after a slide (failed call, jammed
// device), put the knob back where the entity really is after this long.
const RESYNC_MS = 5000;

const SIDES = ['left', 'right', 'unknown'];
const SIDE_POSITION = { left: 0, right: 1, unknown: 0.5 };
const DEFAULT_ICON = { left: 'mdi:lock', right: 'mdi:lock-open', unknown: 'mdi:help-circle' };

// ─── Small helpers ───────────────────────────────────────────────────────────

const createEl = (tag, className) => {
  const el = document.createElement(tag);
  if (className) el.className = className;
  return el;
};

const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// `background` also accepts gradients and var(); fall back to "valid" when the
// CSS API is missing so an old webview does not break the card.
const isValidBackground = (value) =>
  typeof CSS === 'undefined' || typeof CSS.supports !== 'function' || CSS.supports('background', value);

// ─── Visual editor schema helpers ────────────────────────────────────────────

const field = (name, selector, required) => ({
  name,
  selector,
  ...(required ? { required: true } : {}),
});
const textField = (name, required) => field(name, { text: {} }, required);
const iconField = (name) => field(name, { icon: {} });
const entityField = (name, required) => field(name, { entity: {} }, required);
const selectField = (name, options) => field(name, { select: { options, mode: 'dropdown' } });
const grid = (...schema) => ({ type: 'grid', name: '', flatten: true, schema });
const section = (title, ...schema) => ({ type: 'expandable', name: '', flatten: true, title, schema });
const colorFields = (kind) => SIDES.map((side) => textField(`${side}_${kind}_color`));

const COLOR_LABELS = Object.fromEntries(
  SIDES.flatMap((side) =>
    ['slider', 'knob'].map((kind) => [`${side}_${kind}_color`, `${capitalize(side)} ${capitalize(kind)} Color`])
  )
);

const FIELD_LABELS = {
  name: 'Name',
  icon: 'Icon',
  target_entity: 'Target Entity',
  layout: 'Layout',
  left_state: 'Left State (e.g. off, locked, closed)',
  right_state: 'Right State (e.g. on, unlocked, open)',
  unknown_state: 'Unknown State Behaviour',
  left_text: 'Left Text (shown when in left state)',
  right_text: 'Right Text (shown when in right state)',
  unknown_left_text: 'Unknown Left Text',
  unknown_right_text: 'Unknown Right Text',
  left_icon: 'Left Icon',
  right_icon: 'Right Icon',
  unknown_icon: 'Unknown Icon',
  ...COLOR_LABELS,
  slide_right_service: 'Service (e.g. light.turn_on)',
  slide_right_entity: 'Target Entity',
  slide_right_data: 'Service Data (JSON, e.g. {"option": "Heat"})',
  slide_left_service: 'Service (e.g. light.turn_off)',
  slide_left_entity: 'Target Entity',
  slide_left_data: 'Service Data (JSON, e.g. {"option": "Cool"})',
};

// ─── Styles ──────────────────────────────────────────────────────────────────

// One rule per entity side. Each sets the *current* track/knob color
// (--_track / --_knob) from the configured per-side variable, falling back to
// the default look when that variable is not set.
const SIDE_RULES = SIDES.map(
  (side) => `
  .track[data-side='${side}'] {
    --_track: var(--stc-${side}-slider-color, var(--_track-default));
    --_knob: var(--stc-${side}-knob-color, var(--_knob-default));
  }`
).join('');

const CARD_STYLES = `
  :host {
    --_track-default: var(--stc-track-color, var(--primary-background-color, #f5f5f5));
    --_knob-default: var(--stc-knob-color, var(--primary-color, #03a9f4));
    --_fill-default: var(--stc-fill-color, var(--primary-color, #03a9f4));
    --_icon-color: var(--stc-icon-color, #fff);
    --_text-color: var(--primary-text-color, #333);
    --_disabled-color: var(--disabled-text-color, #bdbdbd);
  }
  .content {
    padding: 16px;
  }
  .title {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
    color: var(--_text-color);
    font-size: 14px;
    font-weight: 500;
  }
  .title ha-icon {
    --mdc-icon-size: 20px;
    color: var(--secondary-text-color, #666);
  }
  .row.vertical {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .row.vertical .track {
    width: 100%;
  }
  .header-icon {
    --mdc-icon-size: 24px;
    color: var(--secondary-text-color, #666);
    margin-bottom: 8px;
    transition: color 0.3s ease;
  }
  .header-icon.active {
    color: var(--stc-right-knob-color, var(--_knob-default));
  }
  .header-name {
    font-size: 14px;
    font-weight: 500;
    color: var(--_text-color);
    margin-bottom: 10px;
    text-align: center;
  }
  .track {
    --_track: var(--_track-default);
    --_knob: var(--_knob-default);
    position: relative;
    height: 52px;
    border-radius: 26px;
    background: var(--_track);
    overflow: hidden;
    user-select: none;
    touch-action: none;
    border: 1px solid rgba(0, 0, 0, 0.08);
    transition: background 0.3s ease;
  }
  ${SIDE_RULES}
  .track.disabled {
    opacity: 0.4;
    pointer-events: none;
  }
  .fill {
    position: absolute;
    top: 0;
    left: 0;
    height: 100%;
    background: var(--stc-right-slider-color, var(--_fill-default));
    opacity: 0;
    border-radius: 26px;
    pointer-events: none;
  }
  .label-left,
  .label-right {
    position: absolute;
    top: 0;
    bottom: 0;
    display: flex;
    align-items: center;
    font-size: 14px;
    font-weight: 500;
    color: var(--_text-color);
    opacity: 0.7;
    pointer-events: none;
    z-index: 1;
  }
  .label-left { left: 16px; }
  .label-right { right: 16px; }
  .knob {
    position: absolute;
    top: 2px;
    left: 0;
    width: ${KNOB_SIZE}px;
    height: ${KNOB_SIZE}px;
    border-radius: 50%;
    background: var(--_knob);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: grab;
    z-index: 2;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
    transition: background 0.3s ease;
  }
  .knob.animate {
    transition: left ${KNOB_ANIMATION_MS}ms ease-out, background 0.3s ease;
  }
  .knob:active {
    cursor: grabbing;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
  }
  .knob:focus-visible {
    outline: 2px solid var(--_icon-color);
    outline-offset: -5px;
  }
  .knob ha-icon {
    --mdc-icon-size: 24px;
    color: var(--_icon-color);
    pointer-events: none;
  }
  .track.disabled .knob {
    background: var(--_disabled-color);
  }
  @media (prefers-reduced-motion: reduce) {
    .track,
    .knob,
    .knob.animate,
    .header-icon {
      transition: none;
    }
  }
`;

// ─── Card ────────────────────────────────────────────────────────────────────

class SlideToggleCardWithColorSettings extends HTMLElement {
  constructor() {
    super();
    this._config = null;
    this._hass = null;
    this._els = {};
    this._resizeObserver = null;
    this._hideFillOnRight = false;
    this._state = {
      dragging: false,
      pointerId: null,
      startX: 0,
      currentX: 0,
      knobPosition: SIDE_POSITION.unknown,
      snapBackTimeout: null,
      resyncTimeout: null,
    };
  }

  connectedCallback() {
    if (!this._els.track) return;
    if (!this._resizeObserver) this._observeTrackResize();
    this._updateFromState();
  }

  disconnectedCallback() {
    this._clearTimers();
    this._state.dragging = false;
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
  }

  set hass(hass) {
    const oldState = this._entityState();
    this._hass = hass;
    if (!this._config) return;
    if (this._entityState() !== oldState) this._updateFromState();
  }

  // ── Home Assistant card API ──

  static getConfigForm() {
    return {
      schema: [
        grid(textField('name'), iconField('icon')),
        entityField('target_entity', true),
        selectField('layout', [
          { value: 'horizontal', label: 'Horizontal' },
          { value: 'vertical', label: 'Vertical (icon, name, slider)' },
        ]),
        section(
          'Entity States',
          grid(textField('left_state', true), textField('right_state', true)),
          selectField('unknown_state', [
            { value: 'disabled', label: 'Disabled (greyed out)' },
            { value: 'enabled', label: 'Enabled (slideable from middle)' },
          ])
        ),
        section(
          'Slider Text',
          grid(textField('left_text', true), textField('right_text', true)),
          grid(textField('unknown_left_text'), textField('unknown_right_text'))
        ),
        section('Knob Icons', grid(...SIDES.map((side) => iconField(`${side}_icon`)))),
        section('Colors (Hex, rgba, or CSS var)', grid(...colorFields('slider')), grid(...colorFields('knob'))),
        section(
          'Slide Right Action (left → right)',
          textField('slide_right_service', true),
          entityField('slide_right_entity'),
          field('slide_right_data', { text: { multiline: true } })
        ),
        section(
          'Slide Left Action (right → left)',
          textField('slide_left_service', true),
          entityField('slide_left_entity'),
          field('slide_left_data', { text: { multiline: true } })
        ),
      ],
      computeLabel: (schema) => FIELD_LABELS[schema.name] ?? schema.name,
    };
  }

  // Only the essentials: a working card for the first light/switch found, so
  // the preview renders instead of showing a config error.
  static getStubConfig(hass) {
    const entityId = Object.keys(hass?.states ?? {}).find((id) => /^(light|switch)\./.test(id)) ?? '';
    const domain = entityId.split('.')[0] || 'light';
    return {
      name: 'My Slider',
      target_entity: entityId,
      layout: 'vertical',
      left_state: 'off',
      right_state: 'on',
      left_text: 'Slide to turn on',
      right_text: 'Slide to turn off',
      left_icon: 'mdi:lightbulb-off',
      right_icon: 'mdi:lightbulb-on',
      slide_right_service: `${domain}.turn_on`,
      slide_right_entity: entityId,
      slide_left_service: `${domain}.turn_off`,
      slide_left_entity: entityId,
    };
  }

  setConfig(config) {
    if (!config?.target_entity) {
      throw new Error('target_entity is required');
    }
    this._config = { ...config };
    this._render();
  }

  getCardSize() {
    return this._config?.layout === 'vertical' ? 3 : 2;
  }

  // Sizing for the sections dashboard view.
  getGridOptions() {
    return { columns: 6, rows: this._config?.layout === 'vertical' ? 3 : 2, min_columns: 3, min_rows: 2 };
  }

  // ── Config / entity accessors ──

  _sideConfig(side, key) {
    return String(this._config[`${side}_${key}`] ?? '').trim();
  }

  _entityState() {
    return this._hass?.states?.[this._config?.target_entity]?.state;
  }

  _getEntitySide() {
    const state = this._entityState();
    if (state === undefined) return 'unknown';
    if (state === this._config.left_state) return 'left';
    if (state === this._config.right_state) return 'right';
    return 'unknown';
  }

  _canSlide(side) {
    return side !== 'unknown' || this._config.unknown_state === 'enabled';
  }

  // ── Timers ──

  _clearTimers() {
    clearTimeout(this._state.snapBackTimeout);
    clearTimeout(this._state.resyncTimeout);
    this._state.snapBackTimeout = null;
    this._state.resyncTimeout = null;
  }

  _scheduleSnapBack() {
    this._state.snapBackTimeout = setTimeout(() => {
      this._state.snapBackTimeout = null;
      this._setKnob(SIDE_POSITION.unknown, true);
    }, UNKNOWN_HOLD_MS);
  }

  _scheduleResync() {
    this._state.resyncTimeout = setTimeout(() => {
      this._state.resyncTimeout = null;
      this._updateFromState(true);
    }, RESYNC_MS);
  }

  // ── Knob position & visuals ──

  _observeTrackResize() {
    this._resizeObserver?.disconnect();
    this._resizeObserver = null;
    if (!this._els.track || typeof ResizeObserver === 'undefined') return;

    this._resizeObserver = new ResizeObserver(() => {
      if (!this._state.dragging) this._setKnob(this._state.knobPosition, false);
    });
    this._resizeObserver.observe(this._els.track);
  }

  _getMaxTravel() {
    const trackWidth = this._els.track?.offsetWidth ?? 0;
    return Math.max(0, trackWidth - KNOB_SIZE - TRACK_PADDING);
  }

  // Move the knob to where the entity currently is.
  _updateFromState(animate = false) {
    if (this._state.dragging) return;
    this._clearTimers();
    this._setKnob(SIDE_POSITION[this._getEntitySide()], animate);
  }

  _setKnob(position, animate) {
    const { knob, track } = this._els;
    if (!knob || !track) return;

    const x = position * this._getMaxTravel();
    // Re-applying the same position must not cut a running slide animation short.
    if (animate || position !== this._state.knobPosition) {
      knob.classList.toggle('animate', animate);
    }
    knob.style.left = `${x}px`;

    this._state.knobPosition = position;
    this._state.currentX = x;
    this._updateVisuals();
  }

  _updateFill(side) {
    const { fill } = this._els;
    if (!fill) return;

    const position = this._state.knobPosition;
    // On a custom right-side track color the fill would only paint the same
    // color on top of itself (visibly darker for translucent colors).
    const hide = side === 'unknown' || (side === 'right' && this._hideFillOnRight);
    fill.style.width = hide ? '0%' : `${position * 100}%`;
    fill.style.opacity = hide || position <= 0.05 ? '0' : '1';
  }

  _updateVisuals() {
    const c = this._config;
    const { track, knob, leftText, rightText, knobIcon, headerIcon } = this._els;
    if (!track || !knob || !leftText || !rightText || !knobIcon) return;

    const side = this._getEntitySide();
    const isUnknown = side === 'unknown';

    if (isUnknown) {
      leftText.textContent = c.unknown_left_text || 'Unknown';
      rightText.textContent = c.unknown_right_text || '';
    } else if (side === 'left') {
      leftText.textContent = '';
      rightText.textContent = c.left_text || 'Slide Right';
    } else {
      leftText.textContent = c.right_text || 'Slide Left';
      rightText.textContent = '';
    }

    const sideIcon = this._sideConfig(side, 'icon');
    knobIcon.setAttribute('icon', sideIcon || DEFAULT_ICON[side]);
    if (headerIcon) {
      headerIcon.setAttribute('icon', sideIcon || c.icon || DEFAULT_ICON[side]);
      headerIcon.classList.toggle('active', side === 'right');
    }

    // Colors come from CSS (see the [data-side] rules); JS only sets the state.
    track.dataset.side = side;
    track.classList.toggle('disabled', isUnknown && c.unknown_state !== 'enabled');
    this._updateFill(side);

    knob.setAttribute('aria-valuenow', String(Math.round(this._state.knobPosition * 100)));
    knob.setAttribute('aria-valuetext', String(this._entityState() ?? 'unknown'));
    knob.setAttribute('aria-disabled', String(track.classList.contains('disabled')));
  }

  // Publish the configured colors as CSS custom properties on the card.
  // Unset or invalid values are removed so the default/theme look applies.
  _applyColors() {
    for (const side of SIDES) {
      for (const kind of ['slider', 'knob']) {
        const cssVar = `--stc-${side}-${kind}-color`;
        const value = this._sideConfig(side, `${kind}_color`);

        if (value && isValidBackground(value)) {
          this.style.setProperty(cssVar, value);
        } else {
          this.style.removeProperty(cssVar);
          if (value) console.warn(`${CARD_TYPE}: ignoring invalid color "${value}" for ${side}_${kind}_color`);
        }
      }
    }
    this._hideFillOnRight = this.style.getPropertyValue('--stc-right-slider-color') !== '';
  }

  // ── Interaction ──

  _onPointerDown(ev) {
    const st = this._state;
    if (st.dragging) return; // ignore a second finger
    if (!this._canSlide(this._getEntitySide())) return;

    this._clearTimers();
    this._els.knob.classList.remove('animate'); // follow the pointer without easing
    ev.currentTarget.setPointerCapture(ev.pointerId);
    st.dragging = true;
    st.pointerId = ev.pointerId;
    st.startX = ev.clientX - st.currentX;
  }

  _onPointerMove(ev) {
    const st = this._state;
    if (!st.dragging || ev.pointerId !== st.pointerId) return;

    const max = this._getMaxTravel();
    if (max <= 0) return;

    const x = Math.max(0, Math.min(ev.clientX - st.startX, max));
    this._els.knob.style.left = `${x}px`;
    st.currentX = x;
    st.knobPosition = x / max;
    this._updateFill(this._getEntitySide());
  }

  // pointerup commits a slide; pointercancel (the browser took over the touch,
  // e.g. to scroll) must never trigger an action, so it just snaps back.
  _onPointerUp(ev) {
    const st = this._state;
    if (!st.dragging || ev.pointerId !== st.pointerId) return;
    st.dragging = false;
    st.pointerId = null;

    const side = this._getEntitySide();
    const resting = SIDE_POSITION[side];
    if (ev.type === 'pointercancel' || !this._canSlide(side)) {
      this._setKnob(resting, true);
      return;
    }

    const max = this._getMaxTravel();
    const position = max > 0 ? st.currentX / max : resting;
    const isUnknown = side === 'unknown';

    if ((side === 'left' || isUnknown) && position >= SLIDE_THRESHOLD) {
      this._commit('right', isUnknown);
    } else if ((side === 'right' || isUnknown) && position <= 1 - SLIDE_THRESHOLD) {
      this._commit('left', isUnknown);
    } else {
      this._setKnob(resting, true);
    }
  }

  // Keyboard users cannot drag: an arrow key performs the slide in that direction.
  _onKeyDown(ev) {
    if (ev.repeat || this._state.dragging) return;

    const side = this._getEntitySide();
    if (!this._canSlide(side)) return;

    const isUnknown = side === 'unknown';
    let direction = null;
    if (ev.key === 'ArrowRight' && (side === 'left' || isUnknown)) direction = 'right';
    else if (ev.key === 'ArrowLeft' && (side === 'right' || isUnknown)) direction = 'left';
    if (!direction) return;

    ev.preventDefault();
    this._commit(direction, isUnknown);
  }

  // Run the configured action and move the knob to the far end optimistically.
  _commit(direction, isUnknown) {
    const c = this._config;
    this._clearTimers();

    const result = this._callService(
      c[`slide_${direction}_service`],
      c[`slide_${direction}_entity`],
      c[`slide_${direction}_data`]
    );
    this._setKnob(SIDE_POSITION[direction], true);

    result?.catch?.((err) => {
      console.error(`${CARD_TYPE}: service call failed`, err);
      this._updateFromState(true);
    });

    // The entity state may never change (unknown-state devices, failed or
    // no-op calls), so always schedule a way back to the real position.
    if (isUnknown) this._scheduleSnapBack();
    else this._scheduleResync();
  }

  _callService(service, entityId, dataStr) {
    if (!this._hass || !service) return null;
    const parts = service.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

    const target = entityId ? { entity_id: entityId } : {};
    let data = {};
    if (dataStr) {
      try {
        data = JSON.parse(dataStr);
      } catch {
        console.warn(`${CARD_TYPE}: invalid service data JSON:`, dataStr);
      }
    }

    return this._hass.callService(parts[0], parts[1], data, target);
  }

  // ── Rendering ──

  _render() {
    if (!this._config) return;
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });

    const c = this._config;
    this._clearTimers();
    this._state.dragging = false;
    this._state.pointerId = null;
    this._applyColors();

    const style = document.createElement('style');
    style.textContent = CARD_STYLES;

    const isVertical = c.layout === 'vertical';
    const row = createEl('div', isVertical ? 'row vertical' : 'row');

    let headerIcon = null;
    if (isVertical) {
      if (c.icon) {
        headerIcon = createEl('ha-icon', 'header-icon');
        row.appendChild(headerIcon);
      }
      if (c.name) {
        const nameEl = createEl('div', 'header-name');
        nameEl.textContent = c.name;
        row.appendChild(nameEl);
      }
    } else if (c.name) {
      const title = createEl('div', 'title');
      if (c.icon) {
        const titleIcon = document.createElement('ha-icon');
        titleIcon.setAttribute('icon', c.icon);
        title.appendChild(titleIcon);
      }
      const nameSpan = document.createElement('span');
      nameSpan.textContent = c.name;
      title.appendChild(nameSpan);
      row.appendChild(title);
    }

    const track = createEl('div', 'track');
    const fill = createEl('div', 'fill');
    const leftText = createEl('div', 'label-left');
    const rightText = createEl('div', 'label-right');
    const knob = createEl('div', 'knob');
    const knobIcon = document.createElement('ha-icon');
    knob.appendChild(knobIcon);

    knob.tabIndex = 0;
    knob.setAttribute('role', 'slider');
    knob.setAttribute('aria-label', c.name || 'Slide toggle');
    knob.setAttribute('aria-valuemin', '0');
    knob.setAttribute('aria-valuemax', '100');
    knob.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    knob.addEventListener('pointermove', (e) => this._onPointerMove(e));
    knob.addEventListener('pointerup', (e) => this._onPointerUp(e));
    knob.addEventListener('pointercancel', (e) => this._onPointerUp(e));
    knob.addEventListener('keydown', (e) => this._onKeyDown(e));

    track.append(fill, leftText, rightText, knob);
    row.appendChild(track);

    const content = createEl('div', 'content');
    content.appendChild(row);
    const card = document.createElement('ha-card');
    card.appendChild(content);
    this.shadowRoot.replaceChildren(style, card);

    this._els = { track, fill, leftText, rightText, knob, knobIcon, headerIcon };
    this._observeTrackResize();
    this._updateFromState();
  }
}

// ─── Register ────────────────────────────────────────────────────────────────

if (!customElements.get(CARD_TYPE)) {
  customElements.define(CARD_TYPE, SlideToggleCardWithColorSettings);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === CARD_TYPE)) {
  window.customCards.push({
    type: CARD_TYPE,
    name: 'Slide Toggle Card (Color Settings)',
    description: 'A bidirectional slide-to-confirm toggle card with per-state color settings',
  });
}
