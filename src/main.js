import {
  CalculationError,
  autoCloseParentheses,
  evaluateExpression,
  formatResult,
} from './engine.js';

const STORAGE_KEYS = {
  history: 'calc.history.v1',
  mode: 'calc.mode.v1',
  angle: 'calc.angle.v1',
  colorScheme: 'color-scheme',
};

const MAX_HISTORY = 30;
const BINARY_OPS = new Set(['+', '−', '×', '÷', '^']);

const state = {
  expression: '',
  lastResult: null,
  justEvaluated: false,
  angleMode: loadSetting(STORAGE_KEYS.angle, 'deg') === 'rad' ? 'rad' : 'deg',
  mode: loadSetting(STORAGE_KEYS.mode, 'standard') === 'scientific' ? 'scientific' : 'standard',
  historyOpen: false,
  history: loadHistory(),
};

// Elements
const appShell = document.querySelector('.app-shell');
const calculatorEl = document.querySelector('.calculator');
const expressionEl = document.getElementById('expression');
const outputEl = document.getElementById('output');
const errorBannerEl = document.getElementById('error-banner');
const errorTextEl = document.getElementById('error-text');
const sciPadEl = document.getElementById('sci-pad');
const angleToggleBtn = document.getElementById('angle-toggle');
const copyBtn = document.getElementById('copy-btn');
const copyLabelEl = document.getElementById('copy-label');
const themeToggleBtn = document.getElementById('theme-toggle');
const historyToggleBtn = document.getElementById('history-toggle');
const historyPanelEl = document.getElementById('history-panel');
const historyListEl = document.getElementById('history-list');
const historyEmptyEl = document.getElementById('history-empty');
const clearHistoryBtn = document.getElementById('clear-history');
const modeButtons = Array.from(document.querySelectorAll('[data-mode]'));

function loadSetting(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function saveSetting(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors (private browsing / blocked storage).
  }
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.history);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item) => typeof item?.expr === 'string' && typeof item?.result === 'string')
      : [];
  } catch {
    return [];
  }
}

function saveHistory() {
  saveSetting(STORAGE_KEYS.history, JSON.stringify(state.history.slice(0, MAX_HISTORY)));
}

function getSystemScheme() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function getColorSchemeMeta() {
  return document.querySelector('meta[name="color-scheme"]');
}

function toggleColorScheme() {
  const meta = getColorSchemeMeta();
  const stored = loadSetting(STORAGE_KEYS.colorScheme, null);
  const currentRendered = stored === 'light' || stored === 'dark' ? stored : getSystemScheme();
  const target = currentRendered === 'dark' ? 'light' : 'dark';

  if (target === getSystemScheme()) {
    saveSetting(STORAGE_KEYS.colorScheme, null);
    meta.content = 'light dark';
  } else {
    saveSetting(STORAGE_KEYS.colorScheme, target);
    meta.content = target;
  }
}

window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEYS.colorScheme) {
    const meta = getColorSchemeMeta();
    meta.content = event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : 'light dark';
  }
});

function showError(message) {
  errorTextEl.textContent = message;
  errorBannerEl.hidden = false;
}

function clearError() {
  errorBannerEl.hidden = true;
  errorTextEl.textContent = '';
}

function setMode(mode) {
  state.mode = mode === 'scientific' ? 'scientific' : 'standard';
  saveSetting(STORAGE_KEYS.mode, state.mode);
  const isSci = state.mode === 'scientific';
  sciPadEl.hidden = !isSci;
  calculatorEl.classList.toggle('is-scientific', isSci);
  for (const btn of modeButtons) {
    btn.setAttribute('aria-pressed', String(btn.dataset.mode === state.mode));
  }
}

function setAngleMode(mode) {
  state.angleMode = mode === 'rad' ? 'rad' : 'deg';
  saveSetting(STORAGE_KEYS.angle, state.angleMode);
  angleToggleBtn.textContent = state.angleMode.toUpperCase();
  const nextLabel = state.angleMode === 'deg' ? 'radians' : 'degrees';
  angleToggleBtn.setAttribute(
    'aria-label',
    `Angle unit: ${state.angleMode === 'deg' ? 'degrees' : 'radians'}. Click to switch to ${nextLabel}.`,
  );
  updateDisplay();
}

function setHistoryOpen(open) {
  state.historyOpen = open;
  historyPanelEl.hidden = !open;
  historyToggleBtn.setAttribute('aria-expanded', String(open));
  appShell.classList.toggle('is-expanded', open);
}

function renderHistory() {
  historyListEl.replaceChildren();
  historyEmptyEl.hidden = state.history.length > 0;
  clearHistoryBtn.disabled = state.history.length === 0;

  for (const entry of state.history) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'history-item';
    btn.title = 'Click to reuse this result';

    const exprSpan = document.createElement('span');
    exprSpan.className = 'history-expr';
    exprSpan.textContent = `${entry.expr} =`;

    const resSpan = document.createElement('span');
    resSpan.className = 'history-res';
    resSpan.textContent = entry.result;

    btn.append(exprSpan, resSpan);
    btn.addEventListener('click', () => {
      state.expression = entry.result.replaceAll(',', '');
      state.justEvaluated = true;
      clearError();
      updateDisplay();
    });

    li.append(btn);
    historyListEl.append(li);
  }
}

function updateDisplay() {
  expressionEl.textContent = state.expression;
  expressionEl.scrollLeft = expressionEl.scrollWidth;

  if (!state.expression) {
    outputEl.textContent = '0';
    outputEl.classList.remove('is-preview', 'is-compact');
    return;
  }

  let displayValue = '';
  let isPreview = false;

  if (state.justEvaluated && state.lastResult !== null) {
    displayValue = state.lastResult;
  } else {
    try {
      const candidate = autoCloseParentheses(state.expression);
      const value = evaluateExpression(candidate, { angleMode: state.angleMode });
      displayValue = formatResult(value);
      isPreview = true;
    } catch {
      displayValue = state.lastResult ?? '0';
      isPreview = true;
    }
  }

  outputEl.textContent = displayValue;
  outputEl.classList.toggle('is-preview', isPreview);
  outputEl.classList.toggle('is-compact', displayValue.length > 13);
}

function smartParens() {
  const expr = state.expression;
  let openCount = 0;
  for (const ch of expr) {
    if (ch === '(') openCount += 1;
    else if (ch === ')') openCount -= 1;
  }
  const last = expr.at(-1);
  const canClose = openCount > 0 && last && /[0-9)!%πe]/.test(last);
  insertToken(canClose ? ')' : '(');
}

function insertToken(token) {
  clearError();

  if (state.justEvaluated) {
    const continuesFromResult =
      BINARY_OPS.has(token) || token === '%' || token === '!' || token === '^2';
    if (continuesFromResult && state.lastResult !== null) {
      state.expression = state.lastResult.replaceAll(',', '');
    } else if (!continuesFromResult) {
      state.expression = '';
    }
    state.justEvaluated = false;
  }

  // Replace trailing binary operator instead of stacking e.g. "5+×"
  const last = state.expression.at(-1);
  if (BINARY_OPS.has(token) && last && BINARY_OPS.has(last)) {
    state.expression = state.expression.slice(0, -1) + token;
    updateDisplay();
    return;
  }

  // Prevent multiple decimal points inside the same number segment
  if (token === '.') {
    const segmentMatch = state.expression.match(/[0-9.]+$/);
    if (segmentMatch && segmentMatch[0].includes('.')) {
      return;
    }
    if (!segmentMatch) {
      state.expression += '0.';
      updateDisplay();
      return;
    }
  }

  state.expression += token;
  updateDisplay();
}

function handleClear() {
  state.expression = '';
  state.lastResult = null;
  state.justEvaluated = false;
  clearError();
  updateDisplay();
}

function handleBackspace() {
  clearError();
  if (state.justEvaluated) {
    state.justEvaluated = false;
  }
  // Delete function tokens cleanly (e.g. "sin(" -> "")
  const fnMatch = state.expression.match(/(asin|acos|atan|sin|cos|tan|log|ln|abs|√)\($/);
  if (fnMatch) {
    state.expression = state.expression.slice(0, -fnMatch[0].length);
  } else {
    state.expression = state.expression.slice(0, -1);
  }
  updateDisplay();
}

function handleEquals() {
  if (!state.expression.trim()) return;
  clearError();

  const prepared = autoCloseParentheses(state.expression);
  try {
    const value = evaluateExpression(prepared, { angleMode: state.angleMode });
    const formatted = formatResult(value);
    const entry = { expr: prepared, result: formatted };

    state.history = [entry, ...state.history.filter((h) => h.expr !== entry.expr || h.result !== entry.result)].slice(
      0,
      MAX_HISTORY,
    );
    saveHistory();
    renderHistory();

    state.expression = prepared;
    state.lastResult = formatted;
    state.justEvaluated = true;
    updateDisplay();
  } catch (err) {
    const message = err instanceof CalculationError ? err.message : 'Invalid expression.';
    showError(message);
  }
}

let copyTimer = null;
async function handleCopy() {
  const value = outputEl.textContent.trim();
  if (!value) return;

  try {
    await navigator.clipboard.writeText(value);
    copyBtn.classList.add('is-copied');
    copyLabelEl.textContent = 'Copied';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copyBtn.classList.remove('is-copied');
      copyLabelEl.textContent = 'Copy';
    }, 1500);
  } catch {
    showError('Clipboard access unavailable.');
  }
}

function flashKey(selector) {
  const el = document.querySelector(selector);
  if (!el) return;
  el.classList.add('is-pressed');
  setTimeout(() => el.classList.remove('is-pressed'), 100);
}

// Event bindings
calculatorEl.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-insert], button[data-action]');
  if (!button) return;

  if (button.dataset.insert !== undefined) {
    insertToken(button.dataset.insert);
    return;
  }

  switch (button.dataset.action) {
    case 'clear':
      handleClear();
      break;
    case 'backspace':
      handleBackspace();
      break;
    case 'parens':
      smartParens();
      break;
    case 'equals':
      handleEquals();
      break;
    default:
      break;
  }
});

for (const btn of modeButtons) {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
}

angleToggleBtn.addEventListener('click', () => {
  setAngleMode(state.angleMode === 'deg' ? 'rad' : 'deg');
});

copyBtn.addEventListener('click', handleCopy);
themeToggleBtn.addEventListener('click', toggleColorScheme);
historyToggleBtn.addEventListener('click', () => setHistoryOpen(!state.historyOpen));

clearHistoryBtn.addEventListener('click', () => {
  state.history = [];
  saveHistory();
  renderHistory();
});

// Keyboard support
window.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;

  const { key } = event;
  const targetIsButton = event.target instanceof HTMLButtonElement;

  if (/^[0-9.]$/.test(key)) {
    event.preventDefault();
    insertToken(key);
    flashKey(`[data-insert="${key}"]`);
    return;
  }

  const opMap = {
    '+': '+',
    '-': '−',
    '*': '×',
    '/': '÷',
    '^': '^',
    '%': '%',
    '!': '!',
    '(': '(',
    ')': ')',
  };

  if (Object.hasOwn(opMap, key)) {
    event.preventDefault();
    insertToken(opMap[key]);
    flashKey(`[data-insert="${opMap[key]}"]`);
    return;
  }

  if (key === 'Enter' && !targetIsButton) {
    event.preventDefault();
    handleEquals();
    flashKey('[data-action="equals"]');
    return;
  }

  if (key === '=') {
    event.preventDefault();
    handleEquals();
    flashKey('[data-action="equals"]');
    return;
  }

  if (key === 'Backspace') {
    event.preventDefault();
    handleBackspace();
    flashKey('[data-action="backspace"]');
    return;
  }

  if (key === 'Escape') {
    event.preventDefault();
    handleClear();
    flashKey('[data-action="clear"]');
    return;
  }

  if (key === 'h' || key === 'H') {
    event.preventDefault();
    setHistoryOpen(!state.historyOpen);
  }
});

// Initialize UI
setMode(state.mode);
setAngleMode(state.angleMode);
renderHistory();
updateDisplay();
