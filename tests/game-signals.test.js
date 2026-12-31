const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'client', 'game-signals.js'), 'utf8');

function createClassList(initial = []) {
  const values = new Set(initial);
  return {
    add(value) { values.add(value); },
    remove(value) { values.delete(value); },
    contains(value) { return values.has(value); },
    toggle(value, force) {
      const shouldAdd = force === undefined ? !values.has(value) : Boolean(force);
      if (shouldAdd) values.add(value); else values.delete(value);
      return shouldAdd;
    }
  };
}
function createElement(id = '') {
  const listeners = {};
  return {
    id, className: '', classList: createClassList(['oculto']), dataset: {}, style: {}, attrs: {},
    children: [], parentNode: null, listeners,
    addEventListener(name, callback) { (listeners[name] ||= []).push(callback); },
    setAttribute(name, value) { this.attrs[name] = String(value); },
    contains(target) { return target === this || this.children.includes(target); },
    appendChild(child) { child.parentNode = this; this.children.push(child); },
    remove() {
      if (!this.parentNode) return;
      const list = this.parentNode.children;
      const index = list.indexOf(this);
      if (index >= 0) list.splice(index, 1);
      this.parentNode = null;
    },
    getBoundingClientRect() { return { left: 10, top: 20, width: 80, height: 80 }; },
    click() { for (const callback of this.listeners.click || []) callback({ preventDefault() {}, target: this }); }
  };
}
function loadSignals({ withDom = false } = {}) {
  const handlers = {}, timers = new Map(), cleared = [];
  let nextTimer = 1;
  const body = createElement('body'), elements = {}, documentListeners = {};
  if (withDom) {
    elements.btnSinais = createElement('btnSinais');
    elements.sinaisPanel = createElement('sinaisPanel');
    for (const id of ['p0', 'p1', 'p2', 'p3']) elements[id] = createElement(id);
  }
  const document = {
    body,
    getElementById(id) { return elements[id] || null; },
    createElement() { return createElement(); },
    addEventListener(name, callback) { (documentListeners[name] ||= []).push(callback); }
  };
  const emitted = [];
  const socket = { on(name, callback) { handlers[name] = callback; }, emit(...args) { emitted.push(args); } };
  const window = {
    myPlayerIndex: 0, trucoSocket: socket,
    setTimeout(callback, delay) { const id = nextTimer++; timers.set(id, { callback, delay }); return id; },
    clearTimeout(id) { cleared.push(id); timers.delete(id); }
  };
  vm.runInNewContext(source, { window, document, console });
  return { window, document, elements, handlers, timers, cleared, documentListeners, body, emitted };
}

test('rotação posiciona cada assento corretamente para os quatro jogadores locais', () => {
  const { window } = loadSignals();
  const slots = ['p0', 'p3', 'p2', 'p1'];
  for (let local = 0; local < 4; local++) {
    for (let sender = 0; sender < 4; sender++) {
      const visualPosition = (local - sender + 4) % 4;
      assert.equal(window.trucoSignals.getVisualSeatId(sender, local), slots[visualPosition]);
    }
  }
  assert.equal(window.trucoSignals.getVisualSeatId(4, 0), null);
});

test('sinal dura três segundos e um sinal novo substitui o anterior', () => {
  const { handlers, timers, cleared, body, window } = loadSignals({ withDom: true });
  handlers.privateSignal({ signal: 'zap', senderIndex: 1 });
  assert.equal(body.children.length, 1);
  assert.equal(body.children[0].src, '/docs/sinal-zap.png');
  assert.equal([...timers.values()][0].delay, 3000);
  const firstTimer = [...timers.keys()][0];
  handlers.privateSignal({ signal: 'copas', senderIndex: 1 });
  assert.equal(cleared.includes(firstTimer), true);
  assert.equal(body.children.length, 1);
  assert.equal(body.children[0].src, '/docs/sinal-copas.png');
  assert.equal([...timers.values()].length, 1);
  assert.equal([...timers.values()][0].delay, 3000);
  assert.equal(window.trucoSignals.getVisualSeatId(1, 0), 'p1');
});

test('menu fecha ao clicar fora, pressionar Esc ou perder os controles', () => {
  const { window, elements, documentListeners } = loadSignals({ withDom: true });
  window.trucoSignals.setControlsAvailable(true);
  assert.equal(elements.btnSinais.classList.contains('oculto'), false);
  elements.btnSinais.click();
  assert.equal(elements.sinaisPanel.classList.contains('oculto'), false);
  for (const callback of documentListeners.click || []) callback({ target: createElement('outside') });
  assert.equal(elements.sinaisPanel.classList.contains('oculto'), true);
  elements.btnSinais.click();
  assert.equal(elements.sinaisPanel.classList.contains('oculto'), false);
  for (const callback of documentListeners.keydown || []) callback({ key: 'Escape' });
  assert.equal(elements.sinaisPanel.classList.contains('oculto'), true);
  elements.btnSinais.click();
  assert.equal(elements.sinaisPanel.classList.contains('oculto'), false);
  window.trucoSignals.setControlsAvailable(false);
  assert.equal(elements.btnSinais.classList.contains('oculto'), true);
  assert.equal(elements.sinaisPanel.classList.contains('oculto'), true);
});

test('implementação de sinais não instala MutationObserver', () => {
  assert.doesNotMatch(source, /MutationObserver/);
});


test('botão de sinais acompanha controles da vez e não herda turno antigo durante resposta', () => {
  const game = fs.readFileSync(path.join(__dirname, '..', 'client', 'game.js'), 'utf8');
  assert.match(game, /isMaoDe11Decision\|\|\(aguardandoResposta\?isRespondingToBet:isMyTurn\)/);
});


test('selecionar um sinal envia somente o tipo escolhido e fecha o menu', () => {
  const { window, elements, emitted } = loadSignals({ withDom: true });
  window.trucoSignals.setControlsAvailable(true);
  elements.btnSinais.click();
  const option = { dataset: { sinal: 'espadas' } };
  const target = { closest(selector) { return selector === '[data-sinal]' ? option : null; } };
  for (const callback of elements.sinaisPanel.listeners.click || []) callback({ target });
  assert.equal(emitted.length, 1);
  assert.equal(emitted[0][0], 'sendSignal');
  assert.deepEqual(emitted[0][1], { signal: 'espadas' });
  assert.equal(elements.sinaisPanel.classList.contains('oculto'), true);
});
