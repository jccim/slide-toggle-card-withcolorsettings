/**
 * Slide Toggle Card (with Color Settings) for Home Assistant
 *
 * Forked from https://github.com/ChadH360/slide-toggle-card
 * Inspired by the original slide-confirm card by itsbrianburton
 * (https://github.com/itsbrianburton/slide-confirm)
 */

const CARD_TYPE = 'slide-toggle-card-with-color-settings';
const SLIDE_TOGGLE_VERSION = '0.7.0';

console.info(
  `%c SLIDE-TOGGLE-CARD-WITH-COLOR-SETTINGS %c v${SLIDE_TOGGLE_VERSION} `,
  'color:#fff;background:#03a9f4;font-weight:bold;',
  'color:#03a9f4;background:#fff;font-weight:bold;'
);

const KNOB_SIZE = 48;
const TRACK_PADDING = 4;
const SLIDE_THRESHOLD = 0.75;
const UNKNOWN_HOLD_MS = 1000;
const KNOB_ANIMATION_MS = 300;

class SlideToggleCardWithColorSettings extends HTMLElement {
  constructor() {
    super();
    this._config = null;
    this._hass = null;
    this._els = {};
    this._resizeObserver = null;
    this._state = {
      dragging: false,
      startX: 0,
      currentX: 0,
      knobPosition: 0.5,
      snapBackTimeout: null,
      knobTransitionTimeout: null,
    };
  }

  connectedCallback() {
    if (this._els.track && !this._resizeObserver) {
      this._observeTrackResize();
    }
  }

  disconnectedCallback() {
    this._clearTimers();
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
  }

  set hass(hass) {
    const oldHass = this._hass;
    this._hass = hass;
    if (!this._config) return;

    const entityId = this._config.target_entity;
    const newState = hass.states[entityId]?.state;
    const oldState = oldHass?.states?.[entityId]?.state;

    if (!this.shadowRoot?.querySelector('.stc')) {
      this._render();
      return;
    }

    if (newState !== oldState) {
      this._updateFromState(newState);
    }
  }

  static getConfigForm() {
    return {
      schema: [
        {
          type: 'grid',
          name: '',
          flatten: true,
          schema: [
            { name: 'name', selector: { text: {} } },
            { name: 'icon', selector: { icon: {} } },
          ],
        },
        { name: 'target_entity', required: true, selector: { entity: {} } },
        {
          name: 'layout',
          selector: {
            select: {
              options: [
                { value: 'horizontal', label: 'Horizontal' },
                { value: 'vertical', label: 'Vertical (icon, name, slider)' },
              ],
              mode: 'dropdown',
            },
          },
        },
        {
          type: 'expandable',
          name: '',
          flatten: true,
          title: 'Entity States',
          schema: [
            {
              type: 'grid',
              name: '',
              flatten: true,
              schema: [
                { name: 'left_state', required: true, selector: { text: {} } },
                { name: 'right_state', required: true, selector: { text: {} } },
              ],
            },
            {
              name: 'unknown_state',
              selector: {
                select: {
                  options: [
                    { value: 'disabled', label: 'Disabled (greyed out)' },
                    { value: 'enabled', label: 'Enabled (slideable from middle)' },
                  ],
                  mode: 'dropdown',
                },
              },
            },
          ],
        },
        {
          type: 'expandable',
          name: '',
          flatten: true,
          title: 'Slider Text',
          schema: [
            {
              type: 'grid',
              name: '',
              flatten: true,
              schema: [
                { name: 'left_text', required: true, selector: { text: {} } },
                { name: 'right_text', required: true, selector: { text: {} } },
              ],
            },
            {
              type: 'grid',
              name: '',
              flatten: true,
              schema: [
                { name: 'unknown_left_text', selector: { text: {} } },
                { name: 'unknown_right_text', selector: { text: {} } },
              ],
            },
          ],
        },
        {
          type: 'expandable',
          name: '',
          flatten: true,
          title: 'Knob Icons',
          schema: [
            {
              type: 'grid',
              name: '',
              flatten: true,
              schema: [
                { name: 'left_icon', selector: { icon: {} } },
                { name: 'right_icon', selector: { icon: {} } },
                { name: 'unknown_icon', selector: { icon: {} } },
              ],
            },
          ],
        },
        {
          type: 'expandable',
          name: '',
          flatten: true,
          title: 'Colors (Hex, rgba, or CSS var)',
          schema: [
            {
              type: 'grid',
              name: '',
              flatten: true,
              schema: [
                { name: 'left_slider_color', selector: { text: {} } },
                { name: 'right_slider_color', selector: { text: {} } },
                { name: 'unknown_slider_color', selector: { text: {} } },
              ],
            },
            {
              type: 'grid',
              name: '',
              flatten: true,
              schema: [
                { name: 'left_knob_color', selector: { text: {} } },
                { name: 'right_knob_color', selector: { text: {} } },
                { name: 'unknown_knob_color', selector: { text: {} } },
              ],
            },
          ],
        },
        {
          type: 'expandable',
          name: '',
          flatten: true,
          title: 'Slide Right Action (left → right)',
          schema: [
            { name: 'slide_right_service', required: true, selector: { text: {} } },
            { name: 'slide_right_entity', selector: { entity: {} } },
            { name: 'slide_right_data', selector: { text: { multiline: true } } },
          ],
        },
        {
          type: 'expandable',
          name: '',
          flatten: true,
          title: 'Slide Left Action (right → left)',
          schema: [
            { name: 'slide_left_service', required: true, selector: { text: {} } },
            { name: 'slide_left_entity', selector: { entity: {} } },
            { name: 'slide_left_data', selector: { text: { multiline: true } } },
          ],
        },
      ],
      computeLabel(schema) {
        const labels = {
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
          left_slider_color: 'Left Slider Color',
          right_slider_color: 'Right Slider Color',
          unknown_slider_color: 'Unknown Slider Color',
          left_knob_color: 'Left Knob Color',
          right_knob_color: 'Right Knob Color',
          unknown_knob_color: 'Unknown Knob Color',
          slide_right_service: 'Service (e.g. light.turn_on)',
          slide_right_entity: 'Target Entity',
          slide_right_data: 'Service Data (JSON, e.g. {"option": "Heat"})',
          slide_left_service: 'Service (e.g. light.turn_off)',
          slide_left_entity: 'Target Entity',
          slide_left_data: 'Service Data (JSON, e.g. {"option": "Cool"})',
        };
        return labels[schema.name] ?? schema.name;
      },
    };
  }

  static getStubConfig() {
    return {
      name: 'My Slider',
      icon: 'mdi:door',
      target_entity: '',
      layout: 'vertical',
      left_state: 'off',
      right_state: 'on',
      left_text: 'Slide to turn on',
      right_text: 'Slide to turn off',
      unknown_left_text: '',
      unknown_right_text: '',
      left_icon: 'mdi:lock',
      right_icon: 'mdi:lock-open',
      unknown_icon: 'mdi:help-circle',
      unknown_state: 'disabled',
      left_slider_color: '',
      right_slider_color: '',
      unknown_slider_color: '',
      left_knob_color: '',
      right_knob_color: '',
      unknown_knob_color: '',
      slide_right_service: '',
      slide_right_entity: '',
      slide_right_data: '',
      slide_left_service: '',
      slide_left_entity: '',
      slide_left_data: '',
    };
  }

  setConfig(config) {
    if (!config?.target_entity) {
      throw new Error('target_entity is required');
    }
    this._config = { ...config };
    this._render();
  }

  _clearTimers() {
    if (this._state.snapBackTimeout) {
      clearTimeout(this._state.snapBackTimeout);
      this._state.snapBackTimeout = null;
    }
    if (this._state.knobTransitionTimeout) {
      clearTimeout(this._state.knobTransitionTimeout);
      this._state.knobTransitionTimeout = null;
    }
  }

  _observeTrackResize() {
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
    }
    if (!this._els.track || typeof ResizeObserver === 'undefined') return;

    this._resizeObserver = new ResizeObserver(() => {
      if (!this._state.dragging) {
        this._setKnob(this._state.knobPosition, false);
      }
    });
    this._resizeObserver.observe(this._els.track);
  }

  _getMaxTravel() {
    const trackWidth = this._els.track?.offsetWidth ?? 0;
    return Math.max(0, trackWidth - KNOB_SIZE - TRACK_PADDING);
  }

  _getEntitySide() {
    const state = this._hass?.states?.[this._config.target_entity]?.state;
    if (state === undefined) return 'unknown';
    if (state === this._config.left_state) return 'left';
    if (state === this._config.right_state) return 'right';
    return 'unknown';
  }

  _updateFromState(entityState) {
    if (this._state.dragging) return;
    if (this._state.snapBackTimeout) {
      clearTimeout(this._state.snapBackTimeout);
      this._state.snapBackTimeout = null;
    }

    let targetPos = 0.5;
    if (entityState === this._config.left_state) targetPos = 0;
    else if (entityState === this._config.right_state) targetPos = 1;

    this._setKnob(targetPos, false);
  }

  _setKnob(targetPos, animate) {
    const { knob, track } = this._els;
    if (!knob || !track) return;

    const max = this._getMaxTravel();
    const tx = targetPos * max;

    if (this._state.knobTransitionTimeout) {
      clearTimeout(this._state.knobTransitionTimeout);
      this._state.knobTransitionTimeout = null;
    }

    knob.style.transition = animate ? `left ${KNOB_ANIMATION_MS}ms ease-out` : '';
    knob.style.left = `${tx}px`;

    if (animate) {
      this._state.knobTransitionTimeout = setTimeout(() => {
        knob.style.transition = '';
        this._state.knobTransitionTimeout = null;
      }, KNOB_ANIMATION_MS + 10);
    }

    this._state.knobPosition = targetPos;
    this._state.currentX = tx;
    this._updateVisuals();
  }

  _updateVisuals() {
    const c = this._config;
    const { leftText, rightText, knobIcon, track, fill, headerIcon, knob } = this._els;
    if (!leftText || !rightText || !knobIcon || !track) return;

    const side = this._getEntitySide();
    const isUnknown = side === 'unknown';

    if (isUnknown) {
      leftText.textContent = c.unknown_left_text || 'Unknown';
      rightText.textContent = c.unknown_right_text || '';
      knobIcon.setAttribute('icon', c.unknown_icon || 'mdi:help-circle');
    } else if (side === 'left') {
      leftText.textContent = '';
      rightText.textContent = c.left_text || 'Slide Right';
      knobIcon.setAttribute('icon', c.left_icon || 'mdi:lock');
    } else {
      leftText.textContent = c.right_text || 'Slide Left';
      rightText.textContent = '';
      knobIcon.setAttribute('icon', c.right_icon || 'mdi:lock-open');
    }

    track.classList.toggle('disabled', isUnknown && c.unknown_state !== 'enabled');

    const sliderBg = isUnknown
      ? c.unknown_slider_color
      : side === 'left'
        ? c.left_slider_color
        : c.right_slider_color;

    const knobBg = isUnknown
      ? c.unknown_knob_color
      : side === 'left'
        ? c.left_knob_color
        : c.right_knob_color;

    track.style.background = sliderBg || '';
    if (knob) knob.style.background = knobBg || '';

    if (fill) {
      fill.style.background = c.right_slider_color || '';
      if (isUnknown || (side === 'right' && c.right_slider_color)) {
        fill.style.width = '0%';
        fill.style.opacity = '0';
      } else {
        fill.style.width = `${this._state.knobPosition * 100}%`;
        fill.style.opacity = this._state.knobPosition > 0.05 ? '1' : '0';
      }
    }

    if (headerIcon) {
      if (isUnknown) {
        headerIcon.setAttribute('icon', c.unknown_icon || c.icon || 'mdi:help-circle');
        headerIcon.classList.remove('active');
        headerIcon.style.color = '';
      } else if (side === 'left') {
        headerIcon.setAttribute('icon', c.left_icon || c.icon || 'mdi:lock');
        headerIcon.classList.remove('active');
        headerIcon.style.color = '';
      } else {
        headerIcon.setAttribute('icon', c.right_icon || c.icon || 'mdi:lock-open');
        headerIcon.classList.add('active');
        headerIcon.style.color = c.right_knob_color || '';
      }
    }
  }

  _onPointerDown(ev) {
    const side = this._getEntitySide();
    if (side === 'unknown' && this._config.unknown_state !== 'enabled') return;

    if (this._state.snapBackTimeout) {
      clearTimeout(this._state.snapBackTimeout);
      this._state.snapBackTimeout = null;
    }

    ev.currentTarget.setPointerCapture(ev.pointerId);
    this._state.dragging = true;
    this._state.startX = ev.clientX - this._state.currentX;
  }

  _onPointerMove(ev) {
    if (!this._state.dragging) return;
    const { knob, fill } = this._els;
    if (!knob) return;

    const max = this._getMaxTravel();
    if (max <= 0) return;

    const nx = Math.max(0, Math.min(ev.clientX - this._state.startX, max));
    knob.style.left = `${nx}px`;
    this._state.currentX = nx;
    this._state.knobPosition = nx / max;

    const side = this._getEntitySide();
    if (side !== 'unknown' && fill) {
      if (side === 'right' && this._config.right_slider_color) {
        fill.style.width = '0%';
        fill.style.opacity = '0';
      } else {
        fill.style.width = `${this._state.knobPosition * 100}%`;
        fill.style.opacity = this._state.knobPosition > 0.05 ? '1' : '0';
      }
    }
  }

  _onPointerUp() {
    if (!this._state.dragging) return;
    this._state.dragging = false;

    const max = this._getMaxTravel();
    const pos = max > 0 ? this._state.currentX / max : 0.5;
    const side = this._getEntitySide();
    const isUnknown = side === 'unknown';
    const c = this._config;

    if ((side === 'left' || (isUnknown && c.unknown_state === 'enabled')) && pos >= SLIDE_THRESHOLD) {
      this._callService(c.slide_right_service, c.slide_right_entity, c.slide_right_data);
      this._setKnob(1, true);
      if (isUnknown) {
        this._state.snapBackTimeout = setTimeout(() => {
          this._state.snapBackTimeout = null;
          this._setKnob(0.5, true);
        }, UNKNOWN_HOLD_MS);
      }
      return;
    }

    if ((side === 'right' || (isUnknown && c.unknown_state === 'enabled')) && pos <= 1 - SLIDE_THRESHOLD) {
      this._callService(c.slide_left_service, c.slide_left_entity, c.slide_left_data);
      this._setKnob(0, true);
      if (isUnknown) {
        this._state.snapBackTimeout = setTimeout(() => {
          this._state.snapBackTimeout = null;
          this._setKnob(0.5, true);
        }, UNKNOWN_HOLD_MS);
      }
      return;
    }

    this._setKnob(side === 'right' ? 1 : side === 'left' ? 0 : 0.5, true);
  }

  _callService(service, entityId, dataStr) {
    if (!this._hass || !service) return;
    const [domain, serviceName] = service.split('.');
    if (!domain || !serviceName) return;

    const target = entityId ? { entity_id: entityId } : {};
    let data = {};
    if (dataStr) {
      try {
        data = JSON.parse(dataStr);
      } catch {
        console.warn(`${CARD_TYPE}: invalid service data JSON:`, dataStr);
      }
    }

    this._hass.callService(domain, serviceName, data, target);
  }

  _render() {
    if (!this._config) return;
    if (!this.shadowRoot) this.attachShadow({ mode: 'open' });

    this._clearTimers();
    const root = this.shadowRoot;
    root.innerHTML = '';

    const c = this._config;
    const isVertical = (c.layout || 'horizontal') === 'vertical';

    const style = document.createElement('style');
    style.textContent = `
      :host {
        --bg: var(--primary-background-color, #f5f5f5);
        --tx: var(--primary-text-color, #333);
        --kn: var(--primary-color, #03a9f4);
        --kt: #fff;
        --db: var(--disabled-text-color, #bdbdbd);
        --fl: var(--primary-color, #03a9f4);
      }
      .stc {
        padding: 16px;
      }
      .hh {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
        color: var(--tx);
        font-size: 14px;
        font-weight: 500;
      }
      .hh ha-icon {
        --mdc-icon-size: 20px;
        color: var(--secondary-text-color, #666);
      }
      .rv {
        display: flex;
        flex-direction: column;
        align-items: center;
      }
      .iv {
        --mdc-icon-size: 24px;
        color: var(--secondary-text-color, #666);
        margin-bottom: 8px;
        transition: color 0.3s ease;
      }
      .iv.active {
        color: var(--kn);
      }
      .nv {
        font-size: 14px;
        font-weight: 500;
        color: var(--tx);
        margin-bottom: 10px;
        text-align: center;
      }
      .rv .tk {
        width: 100%;
      }
      .tk {
        position: relative;
        height: 52px;
        border-radius: 26px;
        background: var(--bg);
        overflow: hidden;
        user-select: none;
        touch-action: none;
        border: 1px solid rgba(0, 0, 0, 0.08);
        transition: background 0.3s ease;
      }
      .tk.disabled {
        opacity: 0.4;
        pointer-events: none;
      }
      .fl {
        position: absolute;
        top: 0;
        left: 0;
        height: 100%;
        background: var(--fl);
        opacity: 0;
        border-radius: 26px;
        pointer-events: none;
      }
      .tl, .tr {
        position: absolute;
        top: 0;
        bottom: 0;
        display: flex;
        align-items: center;
        font-size: 14px;
        font-weight: 500;
        color: var(--tx);
        opacity: 0.7;
        pointer-events: none;
        z-index: 1;
      }
      .tl { left: 16px; }
      .tr { right: 16px; }
      .kb {
        position: absolute;
        top: 2px;
        left: 0;
        width: ${KNOB_SIZE}px;
        height: ${KNOB_SIZE}px;
        border-radius: 50%;
        background: var(--kn);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: grab;
        z-index: 2;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
        transition: background 0.3s ease;
      }
      .kb:active {
        cursor: grabbing;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
      }
      .kb ha-icon {
        --mdc-icon-size: 24px;
        color: var(--kt);
        pointer-events: none;
      }
      .tk.disabled .kb {
        background: var(--db);
      }
    `;
    root.appendChild(style);

    const card = document.createElement('ha-card');
    const container = document.createElement('div');
    container.className = 'stc';

    const row = document.createElement('div');
    row.className = isVertical ? 'rv' : 'rh';

    let headerIcon = null;
    if (isVertical) {
      if (c.icon) {
        headerIcon = document.createElement('ha-icon');
        headerIcon.className = 'iv';
        headerIcon.setAttribute('icon', c.icon);
        row.appendChild(headerIcon);
      }
      if (c.name) {
        const nameEl = document.createElement('div');
        nameEl.className = 'nv';
        nameEl.textContent = c.name;
        row.appendChild(nameEl);
      }
    } else if (c.name) {
      const header = document.createElement('div');
      header.className = 'hh';
      if (c.icon) {
        const hIcon = document.createElement('ha-icon');
        hIcon.setAttribute('icon', c.icon);
        header.appendChild(hIcon);
      }
      const nameSpan = document.createElement('span');
      nameSpan.textContent = c.name;
      header.appendChild(nameSpan);
      row.appendChild(header);
    }

    const track = document.createElement('div');
    track.className = 'tk';

    const fill = document.createElement('div');
    fill.className = 'fl';
    track.appendChild(fill);

    const leftText = document.createElement('div');
    leftText.className = 'tl';
    track.appendChild(leftText);

    const rightText = document.createElement('div');
    rightText.className = 'tr';
    track.appendChild(rightText);

    const knob = document.createElement('div');
    knob.className = 'kb';

    const knobIcon = document.createElement('ha-icon');
    knobIcon.setAttribute('icon', c.unknown_icon || c.left_icon || 'mdi:help-circle');
    knob.appendChild(knobIcon);

    knob.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    knob.addEventListener('pointermove', (e) => this._onPointerMove(e));
    knob.addEventListener('pointerup', () => this._onPointerUp());
    knob.addEventListener('pointercancel', () => this._onPointerUp());

    track.appendChild(knob);
    row.appendChild(track);
    container.appendChild(row);
    card.appendChild(container);
    root.appendChild(card);

    this._els = { track, fill, leftText, rightText, knob, knobIcon, headerIcon };
    this._observeTrackResize();

    const currentState = this._hass?.states?.[c.target_entity]?.state;
    this._updateFromState(currentState);
  }

  getCardSize() {
    return 2;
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
