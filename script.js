const preview = document.getElementById('preview');
const cssOutput = document.getElementById('cssOutput');
const copyBtn = document.getElementById('copyBtn');
const randomBtn = document.getElementById('randomBtn');
const angleInput = document.getElementById('angle');
const angleValue = document.getElementById('angleValue');
const angleRow = document.getElementById('angleRow');
const stopsEl = document.getElementById('stops');
const addStopBtn = document.getElementById('addStop');
const modeEl = document.getElementById('mode');
const presetsEl = document.getElementById('presets');
const stopCountEl = document.getElementById('stopCount');
const previewMeta = document.getElementById('previewMeta');

const STORAGE_KEY = 'gradient-studio-state';

const presets = [
  { name: 'Sunrise', mode: 'linear', angle: 115, stops: ['#ff7a18', '#ffb347', '#ffe29a'] },
  { name: 'Cobalt', mode: 'linear', angle: 140, stops: ['#0b1f66', '#1f4fff', '#5fa8ff'] },
  { name: 'Orchard', mode: 'radial', angle: 135, stops: ['#f3ffbd', '#7bd389', '#146b4a'] },
  { name: 'Ember', mode: 'linear', angle: 200, stops: ['#1a0b2e', '#7a1f3d', '#ff6b35'] },
  { name: 'Porcelain', mode: 'linear', angle: 120, stops: ['#fdfbf7', '#eee7dc', '#d7cabb'] },
  { name: 'Lagoon', mode: 'radial', angle: 160, stops: ['#052f3a', '#0e7c86', '#6ee7d8'] }
];

const defaults = {
  mode: 'linear',
  angle: 135,
  stops: ['#ff7a18', '#ffb347', '#ffe29a']
};

let state = {
  mode: defaults.mode,
  angle: defaults.angle,
  stops: defaults.stops.slice()
};

let copyTimer = null;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function isHex(value) {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (saved && (saved.mode === 'linear' || saved.mode === 'radial')) {
      state.mode = saved.mode;
    }
    if (saved && typeof saved.angle === 'number') {
      state.angle = clamp(Math.round(saved.angle), 0, 360);
    }
    if (saved && Array.isArray(saved.stops)) {
      const valid = saved.stops.filter(isHex).slice(0, 4);
      if (valid.length >= 2) {
        state.stops = valid;
      }
    }
  } catch (error) {
    return;
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    return;
  }
}

function setFill(element, percent) {
  element.style.setProperty('--fill', clamp(percent, 0, 100) + '%');
}

function gradientCss() {
  const count = state.stops.length;
  const parts = state.stops.map((color, index) => {
    const position = Math.round((index / (count - 1)) * 100);
    return color + ' ' + position + '%';
  });
  if (state.mode === 'radial') {
    return 'radial-gradient(circle at 30% 28%, ' + parts.join(', ') + ')';
  }
  return 'linear-gradient(' + state.angle + 'deg, ' + parts.join(', ') + ')';
}

function channelLuminance(value) {
  const channel = value / 255;
  return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
}

function luminance(hex) {
  const r = channelLuminance(parseInt(hex.slice(1, 3), 16));
  const g = channelLuminance(parseInt(hex.slice(3, 5), 16));
  const b = channelLuminance(parseInt(hex.slice(5, 7), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function toneForStops() {
  const total = state.stops.reduce((sum, color) => sum + luminance(color), 0);
  return total / state.stops.length > 0.45 ? 'dark' : 'light';
}

function update() {
  const css = gradientCss();
  preview.style.background = css;
  preview.dataset.tone = toneForStops();
  cssOutput.value = 'background: ' + css + ';\n';
  stopCountEl.textContent = state.stops.length + ' / 4';
  previewMeta.textContent = state.mode === 'linear'
    ? 'Linear · ' + state.angle + '°'
    : 'Radial · ' + state.stops.length + ' stops';
}

function syncControls() {
  modeEl.querySelectorAll('button').forEach((button) => {
    const active = button.dataset.mode === state.mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  angleInput.value = String(state.angle);
  angleValue.textContent = state.angle + '°';
  setFill(angleInput, (state.angle / 360) * 100);
  angleRow.hidden = state.mode === 'radial';
  addStopBtn.disabled = state.stops.length >= 4;
}

function renderStops() {
  stopsEl.innerHTML = '';
  state.stops.forEach((color, index) => {
    const row = document.createElement('div');
    row.className = 'stop';

    const picker = document.createElement('input');
    picker.type = 'color';
    picker.value = color;
    picker.dataset.index = String(index);
    picker.setAttribute('aria-label', 'Colour for stop ' + (index + 1));

    const hex = document.createElement('span');
    hex.className = 'hex';
    hex.textContent = color;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove';
    remove.dataset.index = String(index);
    remove.textContent = '×';
    remove.setAttribute('aria-label', 'Remove stop ' + (index + 1));
    remove.disabled = state.stops.length <= 2;
    remove.title = state.stops.length <= 2 ? 'Keep at least two stops' : 'Remove this stop';

    row.appendChild(picker);
    row.appendChild(hex);
    row.appendChild(remove);
    stopsEl.appendChild(row);
  });
  syncControls();
}

function syncPresetButtons() {
  presetsEl.innerHTML = '';
  presets.forEach((preset, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'preset';
    button.dataset.index = String(index);
    button.setAttribute('aria-label', 'Load ' + preset.name + ' preset');
    button.style.background = preset.mode === 'radial'
      ? 'radial-gradient(circle at 30% 28%, ' + preset.stops.join(', ') + ')'
      : 'linear-gradient(' + preset.angle + 'deg, ' + preset.stops.join(', ') + ')';
    const label = document.createElement('span');
    label.textContent = preset.name;
    button.appendChild(label);
    presetsEl.appendChild(button);
  });
}

function applyPreset(index) {
  const preset = presets[index];
  if (!preset) return;
  state.mode = preset.mode;
  state.angle = preset.angle;
  state.stops = preset.stops.slice();
  syncControls();
  renderStops();
  update();
  saveState();
}

function addStop() {
  if (state.stops.length >= 4) return;
  const last = state.stops[state.stops.length - 1];
  const baseHue = Math.random() * 360;
  state.stops.push(hslToHex(baseHue, 72, 58 + Math.random() * 12));
  syncControls();
  renderStops();
  update();
  saveState();
}

function removeStop(index) {
  if (state.stops.length <= 2) return;
  state.stops.splice(index, 1);
  renderStops();
  update();
  saveState();
}

function hslToHex(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const sat = s / 100;
  const light = l / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;

  if (hue < 60) {
    r = c;
    g = x;
  } else if (hue < 120) {
    r = x;
    g = c;
  } else if (hue < 180) {
    g = c;
    b = x;
  } else if (hue < 240) {
    g = x;
    b = c;
  } else if (hue < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (value) => Math.round((value + m) * 255).toString(16).padStart(2, '0');
  return '#' + toHex(r) + toHex(g) + toHex(b);
}

function randomise() {
  const count = 2 + Math.floor(Math.random() * 3);
  const baseHue = Math.floor(Math.random() * 360);
  const spread = 30 + Math.floor(Math.random() * 75);
  const stops = [];

  for (let i = 0; i < count; i += 1) {
    const ratio = count === 1 ? 0 : i / (count - 1);
    const hue = baseHue + ratio * spread + (Math.random() * 18 - 9);
    const sat = 62 + Math.floor(Math.random() * 30);
    const light = 38 + ratio * 32 + Math.floor(Math.random() * 8);
    stops.push(hslToHex(hue, sat, Math.min(light, 84)));
  }

  state.stops = stops;
  state.mode = Math.random() < 0.72 ? 'linear' : 'radial';
  state.angle = Math.floor(Math.random() * 360);
  syncControls();
  renderStops();
  update();
  saveState();
}

function showCopied() {
  copyBtn.textContent = 'Copied';
  copyBtn.classList.add('copied');
  window.clearTimeout(copyTimer);
  copyTimer = window.setTimeout(() => {
    copyBtn.textContent = 'Copy CSS';
    copyBtn.classList.remove('copied');
  }, 1500);
}

async function copyCss() {
  const text = cssOutput.value;
  cssOutput.focus();
  cssOutput.select();

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      document.execCommand('copy');
    }
    showCopied();
  } catch (error) {
    try {
      document.execCommand('copy');
      showCopied();
    } catch (fallbackError) {
      copyBtn.textContent = 'Press Ctrl+C';
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        copyBtn.textContent = 'Copy CSS';
      }, 1800);
    }
  }
}

modeEl.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  state.mode = button.dataset.mode;
  syncControls();
  update();
  saveState();
});

angleInput.addEventListener('input', (event) => {
  state.angle = Number(event.target.value);
  angleValue.textContent = state.angle + '°';
  setFill(angleInput, (state.angle / 360) * 100);
  update();
  saveState();
});

stopsEl.addEventListener('input', (event) => {
  const input = event.target;
  if (input.type !== 'color') return;
  const index = Number(input.dataset.index);
  state.stops[index] = input.value;
  const hex = input.closest('.stop').querySelector('.hex');
  if (hex) hex.textContent = input.value;
  update();
  saveState();
});

stopsEl.addEventListener('click', (event) => {
  const button = event.target.closest('.remove');
  if (!button) return;
  removeStop(Number(button.dataset.index));
});

addStopBtn.addEventListener('click', addStop);
randomBtn.addEventListener('click', randomise);
copyBtn.addEventListener('click', copyCss);

presetsEl.addEventListener('click', (event) => {
  const button = event.target.closest('.preset');
  if (!button) return;
  applyPreset(Number(button.dataset.index));
});

document.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key.toLowerCase() !== 'r') return;
  const tag = event.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  event.preventDefault();
  randomise();
});

loadState();
syncPresetButtons();
syncControls();
renderStops();
update();
