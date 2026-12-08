// Camada de interface: liga o DOM aos casos de uso.
import { BUDGET_TEXT, THEMES } from './domain/themes.js';
import {
  createRegistrationCode, hasDraw, parseRegistrationCode, revealResult, runDraw,
} from './app/useCases.js';
import { WrongPasswordError } from './infra/crypto.js';

const $ = (id) => document.getElementById(id);
const RESULT_URL = 'data/resultado.json';

// ---------- abas ----------
const tabs = ['register', 'draw', 'reveal'];
function showTab(active) {
  for (const tab of tabs) {
    $(`tab-${tab}`).setAttribute('aria-selected', String(tab === active));
    $(`panel-${tab}`).hidden = tab !== active;
  }
  try { history.replaceState(null, '', `#${active}`); } catch { /* ignora */ }
}
for (const tab of tabs) $(`tab-${tab}`).addEventListener('click', () => showTab(tab));

// ---------- util ----------
async function withBusy(button, errorEl, task) {
  errorEl.textContent = '';
  button.disabled = true;
  try {
    await task();
  } catch (error) {
    errorEl.textContent = error instanceof WrongPasswordError
      ? 'Senha incorreta para esse nome.'
      : error.message;
  } finally {
    button.disabled = false;
  }
}

document.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-copy]');
  if (!button) return;
  const field = $(button.dataset.copy);
  try {
    await navigator.clipboard.writeText(field.value);
    button.textContent = 'Copiado ✓';
  } catch {
    field.select();
    button.textContent = 'Selecione e copie (Ctrl+C)';
  }
});

async function loadPublishedResult() {
  const response = await fetch(`${RESULT_URL}?t=${Date.now()}`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Não encontrei o arquivo do sorteio.');
  return response.json();
}

// ---------- 1. cadastro ----------
$('register-form').addEventListener('submit', (event) => {
  event.preventDefault();
  withBusy($('register-submit'), $('register-error'), async () => {
    $('register-code').value = await createRegistrationCode(
      $('register-name').value, $('register-password').value,
    );
    $('register-output').hidden = false;
    $('register-password').value = '';
  });
});

// ---------- 2. sorteio ----------
function codesFromTextarea() {
  return $('draw-codes').value.split('\n').map((line) => line.trim()).filter(Boolean);
}

$('draw-codes').addEventListener('input', () => {
  try {
    const names = codesFromTextarea().map((code) => parseRegistrationCode(code).name);
    $('draw-names').textContent = names.length ? `${names.length} pessoa(s): ${names.join(', ')}` : '';
  } catch {
    $('draw-names').textContent = 'Há uma linha com código inválido.';
  }
});

let drawJson = '';
$('draw-submit').addEventListener('click', () => {
  withBusy($('draw-submit'), $('draw-error'), async () => {
    const result = await runDraw(codesFromTextarea());
    drawJson = JSON.stringify(result);
    $('draw-result').value = drawJson;
    $('draw-output').hidden = false;
  });
});

$('draw-download').addEventListener('click', () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([drawJson], { type: 'application/json' }));
  link.download = 'resultado.json';
  link.click();
  URL.revokeObjectURL(link.href);
});

// ---------- 3. resultado ----------
let published = null;

async function initReveal() {
  try {
    published = await loadPublishedResult();
  } catch {
    published = null;
  }
  if (!hasDraw(published)) {
    $('reveal-status').textContent = 'O sorteio ainda não foi publicado. Volte mais tarde!';
    return;
  }
  $('draw-existing').hidden = false;
  $('reveal-status').textContent = '';
  $('reveal-name').replaceChildren(
    ...published.participants.map(({ name }) => new Option(name, name)),
  );
  $('reveal-form').hidden = false;
}

$('reveal-form').addEventListener('submit', (event) => {
  event.preventDefault();
  withBusy($('reveal-submit'), $('reveal-error'), async () => {
    const secret = await revealResult(published, $('reveal-name').value, $('reveal-password').value);
    $('reveal-password').value = '';
    $('reveal-budget').textContent = `💰 Valor: ${BUDGET_TEXT}.`;
    $('reveal-cards').replaceChildren(
      ...THEMES.map(({ id, label, hint }) => {
        const item = document.createElement('li');
        item.append(
          element('div', 'theme', label),
          element('div', 'who', secret[id]),
          element('div', 'hint', hint(secret[id])),
        );
        return item;
      }),
    );
    $('reveal-output').hidden = false;
  });
});

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

// ---------- início ----------
function showTabFromHash() {
  const requested = location.hash.slice(1);
  showTab(tabs.includes(requested) ? requested : 'register');
}
window.addEventListener('hashchange', showTabFromHash);
showTabFromHash();
initReveal();
