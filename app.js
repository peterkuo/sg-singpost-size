'use strict';

const el = id => document.getElementById(id);
const storageKey = 'sg-singpost-size.language';
const stateKey = 'sg-singpost-size.state.v1';
const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastText = el('toastText');
const undoBtn = el('undoBtn');

const DEFAULT_STATE = Object.freeze({
  schemaVersion: 1,
  lengthMm: 220,
  widthMm: 110,
  thicknessMm: 3,
  weightG: 40,
  requireTracked: false,
  unitMode: 'mmg'
});

let state = loadState();
let lastUndoSnapshot = null;
let toastTimer = 0;

function showToast(message, options = {}) {
  if (!toast || !toastText) return;
  const durationMs = options.durationMs ?? 1800;
  clearTimeout(toastTimer);
  toastText.textContent = String(message ?? '');
  if (options.canUndo && undoBtn) {
    undoBtn.hidden = false;
    toast.classList.add('has-action');
  } else if (undoBtn) {
    undoBtn.hidden = true;
    toast.classList.remove('has-action');
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show', 'has-action');
    if (undoBtn) undoBtn.hidden = true;
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }, durationMs);
}

function loadState() {
  try {
    const raw = localStorage.getItem(stateKey);
    if (!raw) return normalizeParcelInput(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return normalizeParcelInput(DEFAULT_STATE);
    return normalizeParcelInput(parsed);
  } catch {
    return normalizeParcelInput(DEFAULT_STATE);
  }
}

function saveState() {
  try {
    localStorage.setItem(stateKey, JSON.stringify({ ...state, schemaVersion: 1 }));
  } catch {
    // Ignore storage quota or private mode restrictions cleanly.
  }
}

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(storageKey)); } catch {}
el('version').textContent = RELEASE;
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function formatWeight(grams) {
  if (grams >= 1000) {
    const kg = grams / 1000;
    return (Number.isInteger(kg) ? String(kg) : kg.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')) + ' kg';
  }
  return Math.round(grams) + ' g';
}

function tierInfo(tierId, t) {
  const map = {
    'standard-regular': { name: t.tierStandardRegular, limit: t.limitStandardRegular },
    'standard-large': { name: t.tierStandardLarge, limit: t.limitStandardLarge },
    'tracked-letterbox': { name: t.tierTrackedLetterbox, limit: t.limitTrackedLetterbox },
    'speedpost-standard': { name: t.tierSpeedpostStandard, limit: t.limitSpeedpostStandard },
    'speedpost-bulky': { name: t.tierSpeedpostBulky, limit: t.limitSpeedpostBulky }
  };
  return map[tierId];
}

function formatReason(reason, t) {
  if (!reason) return '';
  switch (reason.code) {
    case 'thickness': return t.failThickness.replace('{v}', String(reason.excess));
    case 'width': return t.failWidth.replace('{v}', String(reason.excess));
    case 'length': return t.failLength.replace('{v}', String(reason.excess));
    case 'girth': return t.failGirth.replace('{v}', String(reason.excess));
    case 'weight': return t.failWeight.replace('{v}', formatWeight(reason.excess));
    case 'belowMin': return t.failBelowMin;
    default: return '';
  }
}

function svgEl(tag, attrs = {}, text = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text) node.textContent = text;
  return node;
}

function renderGauge(result, t) {
  const svg = el('slotGaugeSvg');
  if (!svg) return;
  const [, , T] = result.sortedDims;
  const rec = result.recommended;
  const nodes = [];

  // Bar 1: Thickness slot (or Girth for Bulky)
  const barX = 10;
  const barW = 580;
  const isBulky = rec && rec.tier.id === 'speedpost-bulky';

  let ratio1 = 1;
  let label1 = '';
  let color1 = '#a63429';
  if (isBulky) {
    ratio1 = Math.min(1, result.linearMm / 3000);
    label1 = t.gaugeGirth.replace('{val}', String(result.linearMm)).replace('{max}', '3000');
    color1 = '#2f5746';
  } else {
    const maxT = rec ? rec.tier.maxDimsMm[2] : 300;
    ratio1 = Math.min(1, T / maxT);
    label1 = t.gaugeSlotThickness.replace('{val}', String(T)).replace('{max}', String(maxT));
    color1 = rec ? (ratio1 > 0.9 ? '#9a5b13' : '#2f5746') : '#a63429';
  }

  nodes.push(svgEl('text', { x: barX, y: 16, fill: '#242c27', 'font-size': 12, 'font-weight': 600 }, label1));
  nodes.push(svgEl('rect', { x: barX, y: 24, width: barW, height: 14, rx: 7, fill: '#e2e0d5' }));
  nodes.push(svgEl('rect', { x: barX, y: 24, width: Math.max(6, Math.round(barW * ratio1)), height: 14, rx: 7, fill: color1 }));

  // Bar 2: Weight limit
  const maxW = rec ? rec.tier.maxWeightG : 30000;
  const ratio2 = Math.min(1, result.input.weightG / maxW);
  const color2 = rec ? (ratio2 > 0.9 ? '#9a5b13' : '#2f5746') : '#a63429';
  const label2 = t.gaugeWeight
    .replace('{val}', formatWeight(result.input.weightG))
    .replace('{max}', formatWeight(maxW));

  nodes.push(svgEl('text', { x: barX, y: 62, fill: '#242c27', 'font-size': 12, 'font-weight': 600 }, label2));
  nodes.push(svgEl('rect', { x: barX, y: 70, width: barW, height: 14, rx: 7, fill: '#e2e0d5' }));
  nodes.push(svgEl('rect', { x: barX, y: 70, width: Math.max(6, Math.round(barW * ratio2)), height: 14, rx: 7, fill: color2 }));

  svg.replaceChildren(...nodes);
}

function activePresetKey() {
  for (const [key, p] of Object.entries(SINGPOST_PRESETS)) {
    if (Math.abs(state.lengthMm - p.lengthMm) < 0.05 &&
        Math.abs(state.widthMm - p.widthMm) < 0.05 &&
        Math.abs(state.thicknessMm - p.thicknessMm) < 0.05 &&
        Math.abs(state.weightG - p.weightG) < 0.5) {
      return key;
    }
  }
  return null;
}

function syncUnitInputs() {
  const isCmKg = state.unitMode === 'cmkg';
  const t = messages[currentLang()];
  el('unitValue').textContent = isCmKg ? t.unitCmkg : t.unitMmg;
  el('unitToggle').setAttribute('aria-pressed', String(isCmKg));

  el('lenLabel').textContent = isCmKg ? t.lengthLabelCm : t.lengthLabelMm;
  el('widLabel').textContent = isCmKg ? t.widthLabelCm : t.widthLabelMm;
  el('thkLabel').textContent = isCmKg ? t.thicknessLabelCm : t.thicknessLabelMm;
  el('wgtLabel').textContent = isCmKg ? t.weightLabelKg : t.weightLabelG;

  el('lenDown').textContent = isCmKg ? '−1' : '−10';
  el('lenUp').textContent = isCmKg ? '+1' : '+10';
  el('widDown').textContent = isCmKg ? '−1' : '−10';
  el('widUp').textContent = isCmKg ? '+1' : '+10';
  el('thkDown').textContent = isCmKg ? '−0.5' : '−1';
  el('thkUp').textContent = isCmKg ? '+0.5' : '+1';
  el('wgtDown').textContent = isCmKg ? '−0.1' : '−50';
  el('wgtUp').textContent = isCmKg ? '+0.1' : '+50';

  const setInput = (id, val, min, max, step) => {
    const inp = el(id);
    inp.min = String(min);
    inp.max = String(max);
    inp.step = String(step);
    if (document.activeElement !== inp) inp.value = String(val);
  };

  if (isCmKg) {
    setInput('lenInput', +(state.lengthMm / 10).toFixed(1), 0.1, 300, 0.5);
    setInput('widInput', +(state.widthMm / 10).toFixed(1), 0.1, 300, 0.5);
    setInput('thkInput', +(state.thicknessMm / 10).toFixed(2), 0.01, 300, 0.1);
    setInput('wgtInput', +(state.weightG / 1000).toFixed(3), 0.001, 100, 0.05);
  } else {
    setInput('lenInput', state.lengthMm, 1, 3000, 1);
    setInput('widInput', state.widthMm, 1, 3000, 1);
    setInput('thkInput', state.thicknessMm, 0.1, 3000, 1);
    setInput('wgtInput', state.weightG, 1, 100000, 10);
  }
}

function render() {
  const code = currentLang();
  const t = messages[code];
  const result = calculateSingPost(state);
  state = result.input;

  // Hero section
  el('heroLabel').textContent = state.requireTracked ? t.heroLabelTracked : t.heroLabel;
  const pill = el('statusPill');
  const rec = result.recommended;
  if (rec) {
    const info = tierInfo(rec.tier.id, t);
    el('heroPrice').textContent = formatSGD(rec.tier.rateCents);
    el('heroTierName').textContent = info.name;
    el('heroTierSpec').textContent = info.limit + ' · ' + (rec.tier.delivery === 'letterbox' ? t.deliveryLetterbox : t.deliveryDoorstep);
    pill.dataset.status = rec.tier.tracked ? 'tracked' : 'untracked';
    pill.textContent = rec.tier.tracked ? t.statusTracked : t.statusUntracked;
    el('gaugeFitText').textContent = t.gaugeFit.replace('{tier}', info.name);
  } else {
    el('heroPrice').textContent = '—';
    el('heroTierName').textContent = t.outOfLimitTitle;
    el('heroTierSpec').textContent = t.outOfLimitSpec;
    pill.dataset.status = 'over';
    pill.textContent = t.statusOverLimit;
    el('gaugeFitText').textContent = t.outOfLimitTitle;
  }

  const [L, W, T] = result.sortedDims;
  el('sortedDimsText').textContent = t.sortedDims
    .replace('{l}', String(L))
    .replace('{w}', String(W))
    .replace('{t}', String(T))
    .replace('{wgt}', formatWeight(state.weightG));
  el('girthText').textContent = t.girthReadout.replace('{g}', String(result.linearMm));

  const minAlert = el('minSizeAlert');
  if (result.belowMinBasicMail) {
    minAlert.hidden = false;
    minAlert.textContent = t.belowMinNote;
  } else {
    minAlert.hidden = true;
    minAlert.textContent = '';
  }

  renderGauge(result, t);

  // Presets & toggles
  const activePreset = activePresetKey();
  for (const btn of document.querySelectorAll('[data-preset]')) {
    btn.setAttribute('aria-pressed', String(btn.dataset.preset === activePreset));
  }
  el('trackedToggle').setAttribute('aria-pressed', String(state.requireTracked));
  syncUnitInputs();

  // Tier ladder
  const list = el('tierList');
  const rows = result.evaluations.map(ev => {
    const info = tierInfo(ev.tier.id, t);
    const isRec = rec && rec.tier.id === ev.tier.id;
    const row = document.createElement('div');
    row.className = 'tier-row' + (isRec ? ' is-recommended' : '') + (ev.fits ? '' : ' is-fail');
    row.setAttribute('role', 'listitem');

    const main = document.createElement('div');
    main.className = 'tier-main';

    const nameLine = document.createElement('div');
    nameLine.className = 'tier-name-line';
    const title = document.createElement('strong');
    title.textContent = info.name;
    nameLine.append(title);

    const trackTag = document.createElement('span');
    trackTag.className = 'tier-tag' + (ev.tier.tracked ? ' tracked' : '');
    trackTag.textContent = ev.tier.tracked ? t.statusTracked : t.statusUntracked;
    nameLine.append(trackTag);

    if (isRec) {
      const recTag = document.createElement('span');
      recTag.className = 'tier-tag tracked';
      recTag.textContent = t.badgeRecommended;
      nameLine.append(recTag);
    }

    const limitLine = document.createElement('span');
    limitLine.className = 'tier-limit num';
    limitLine.textContent = info.limit;
    main.append(nameLine, limitLine);

    const right = document.createElement('div');
    right.className = 'tier-right';
    const price = document.createElement('strong');
    price.className = 'tier-price num';
    price.dir = 'ltr';
    price.textContent = formatSGD(ev.tier.rateCents);

    const status = document.createElement('span');
    status.className = 'tier-status num ' + (ev.fits ? 'ok' : 'fail');
    if (ev.fits) {
      if (ev.margins.thicknessMm !== null) {
        status.textContent = t.marginNote
          .replace('{t}', String(ev.margins.thicknessMm))
          .replace('{w}', formatWeight(ev.margins.weightG));
      } else {
        status.textContent = t.marginBulkyNote
          .replace('{g}', String(ev.margins.linearMm))
          .replace('{w}', formatWeight(ev.margins.weightG));
      }
    } else {
      status.textContent = formatReason(ev.primaryReason, t);
    }

    right.append(price, status);
    row.append(main, right);
    return row;
  });
  list.replaceChildren(...rows);
}

function translate() {
  const code = currentLang();
  const t = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = 'ltr';
  document.title = t.appTitle;
  el('appTitle').textContent = t.appTitle;
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    const node = el(id);
    if (node) node.setAttribute('aria-label', t[id]);
  }
  for (const node of document.querySelectorAll('[data-text]')) {
    const key = node.dataset.text;
    if (Object.hasOwn(t, key)) node.textContent = t[key];
  }
  const moreApps = el('moreApps');
  if (moreApps) moreApps.setAttribute('aria-label', t.moreAppsAria);
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'sg-singpost-size', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  render();
}

language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(storageKey, choice);
    else localStorage.removeItem(storageKey);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};

window.addEventListener('languagechange', () => { if (!choice) translate(); });
el('help').onclick = () => dialog.showModal();

const shareBtn = el('share');
if (shareBtn) {
  shareBtn.onclick = async () => {
    const t = messages[currentLang()];
    const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
    const title = document.title;
    const summary = url ? `${title} — ${url}` : title;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(url ? { title, text: title, url } : { title, text: title });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(summary);
        showToast(t.shareCopied);
        return;
      } catch {}
    }
    try {
      const area = document.createElement('textarea');
      area.value = summary;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      const ok = document.execCommand('copy');
      area.remove();
      showToast(ok ? t.shareCopied : t.shareFailed);
    } catch {
      showToast(t.shareFailed);
    }
  };
}

function updateState(patch) {
  state = normalizeParcelInput({ ...state, ...patch });
  saveState();
  render();
}

for (const btn of document.querySelectorAll('[data-preset]')) {
  btn.onclick = () => {
    const p = SINGPOST_PRESETS[btn.dataset.preset];
    if (p) updateState(p);
  };
}

el('unitToggle').onclick = () => {
  updateState({ unitMode: state.unitMode === 'mmg' ? 'cmkg' : 'mmg' });
};

el('trackedToggle').onclick = () => {
  updateState({ requireTracked: !state.requireTracked });
};

function bindDimensionControl(inputId, downId, upId, field, mmStep, cmStep, isWeight = false) {
  const stepValue = dir => {
    const delta = state.unitMode === 'cmkg' ? dir * cmStep : dir * mmStep;
    updateState({ [field]: state[field] + delta });
  };
  el(downId).onclick = () => stepValue(-1);
  el(upId).onclick = () => stepValue(1);
  el(inputId).oninput = () => {
    const raw = Number(el(inputId).value);
    if (!Number.isFinite(raw) || raw <= 0) return;
    const canonical = state.unitMode === 'cmkg' ? raw * (isWeight ? 1000 : 10) : raw;
    updateState({ [field]: canonical });
  };
  el(inputId).onblur = () => syncUnitInputs();
}

bindDimensionControl('lenInput', 'lenDown', 'lenUp', 'lengthMm', 10, 10, false);
bindDimensionControl('widInput', 'widDown', 'widUp', 'widthMm', 10, 10, false);
bindDimensionControl('thkInput', 'thkDown', 'thkUp', 'thicknessMm', 1, 5, false);
bindDimensionControl('wgtInput', 'wgtDown', 'wgtUp', 'weightG', 50, 100, true);

el('copySummary').onclick = async () => {
  const t = messages[currentLang()];
  const res = calculateSingPost(state);
  const [L, W, T] = res.sortedDims;
  const rec = res.recommended;
  const tierText = rec ? tierInfo(rec.tier.id, t).name : t.outOfLimitTitle;
  const priceText = rec ? formatSGD(rec.tier.rateCents) : '—';
  const deliveryText = rec ? (rec.tier.delivery === 'letterbox' ? t.deliveryLetterbox : t.deliveryDoorstep) : '—';
  const trackText = rec ? (rec.tier.tracked ? t.statusTracked : t.statusUntracked) : t.statusOverLimit;

  const text = t.summaryTemplate
    .replace('{l}', String(L))
    .replace('{w}', String(W))
    .replace('{t}', String(T))
    .replace('{wgt}', formatWeight(state.weightG))
    .replace('{tier}', tierText)
    .replace('{price}', priceText)
    .replace('{delivery}', deliveryText)
    .replace('{track}', trackText);

  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      showToast(t.copied);
      return;
    }
  } catch {}
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    showToast(ok ? t.copied : t.copyFallback);
  } catch {
    showToast(t.copyFallback);
  }
};

el('resetBtn').onclick = () => {
  lastUndoSnapshot = { ...state };
  state = normalizeParcelInput(DEFAULT_STATE);
  saveState();
  render();
  showToast(messages[currentLang()].resetDone, { durationMs: 4200, canUndo: true });
};

undoBtn.onclick = () => {
  if (!lastUndoSnapshot) return;
  state = normalizeParcelInput(lastUndoSnapshot);
  lastUndoSnapshot = null;
  saveState();
  render();
  clearTimeout(toastTimer);
  toast.classList.remove('show', 'has-action');
  undoBtn.hidden = true;
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
};

document.addEventListener('keydown', event => {
  if (event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (!dialog.open) {
      event.preventDefault();
      dialog.showModal();
    }
  }
});

window.addEventListener('error', () => {
  showToast('Unexpected error. Use Reset if display looks wrong.', { durationMs: 3000 });
});
window.addEventListener('unhandledrejection', () => {
  showToast('Unexpected error. Use Reset if display looks wrong.', { durationMs: 3000 });
});

translate();
