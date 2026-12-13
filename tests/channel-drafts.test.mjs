// Run with node --test tests/channel-drafts.test.mjs. The small transport
// fixture can delay JOIN and emit replies a synchronous demo cannot model.
import assert from 'node:assert/strict';
import test from 'node:test';
import {mount} from '../app.mjs';
import {mountDemo} from '../webos-demo.mjs';

const tick = () => new Promise(resolve => setImmediate(resolve));
function field() {
  return Object.assign(new EventTarget(), {
    value: '', dataset: {}, setAttribute() {}, removeAttribute() {}, focus() {},
  });
}
function form(name) {
  const input = field(), button = field();
  return Object.assign(new EventTarget(), {
    elements: Object.assign([input, button], {[name]:input}),
    querySelector: () => button, reset() { input.value = ''; },
  });
}
function fixture(demo = false) {
  const connect = form('nick'), join = form('channel'), compose = form('message');
  const history = {children:[], append(node) { this.children.push(node); }};
  const status = field(), stay = field();
  const nodes = {'.connection':connect,'.join':join,'.compose':compose,
    '[role=status]':status,'[role=log]':history,'.stay':stay};
  const root = {querySelector:name => nodes[name], append(node){ this.delivery = node; }, prepend() {}};
  const element = {attachShadow() {return root;}, shadowRoot:root};
  const wire = [], sockets = [];
  const host = {
    document: {createElement:name => name === 'section' ? element : field()},
    irc: { openChannel() {
      const socket = Object.assign(new EventTarget(), {
        readyState:1, send:line => wire.push(line), close() { this.readyState = 3; },
      });
      sockets.push(socket);
      return socket;
    }},
  };
  const view = demo ? mountDemo(host, {delivery:true}) : mount(host);
  const submit = form => form.dispatchEvent(new Event('submit', {cancelable:true}));
  const reply = data => sockets.at(-1).dispatchEvent(new MessageEvent('message', {data}));
  const enter = name => {
    join.elements.channel.value = name;
    join.elements.channel.dispatchEvent(new Event('input'));
  };
  return {
    view, wire, root, status, stay, enter, reply, text:compose.elements.message,
    send:() => submit(compose), join:() => submit(join), disconnect:() => submit(connect),
    async login(nick = 'Orchard') {
      connect.elements.nick.value = nick;
      submit(connect);
      await tick();
      if (!demo) reply(':server 001 ' + nick + ' :Welcome');
    },
    async open(name, nick = 'Orchard') {
      enter(name); submit(join);
      if (!demo) reply(':' + nick + '!host JOIN :' + name);
      await tick();
    },
  };
}

test('Editing the destination, invalid input and failed JOIN cannot send to the old channel', async t => {
  const f = fixture(); t.after(() => f.view.dispose());
  await f.login(); await f.open('#market');
  f.text.value = 'First room';
  f.enter('bad room'); f.join(); f.send();
  assert.match(f.status.textContent, /#webos/);
  assert.equal(f.text.disabled, true);
  f.enter('#private'); f.join(); f.send();
  assert.equal(f.text.disabled, true);
  f.reply(':server 473 Orchard #private :Cannot join'); f.send();
  assert.equal(f.wire.some(v => v.startsWith('PRIVMSG')), false);
  assert.match(f.stay.textContent, /#market/);
  f.stay.dispatchEvent(new Event('click'));
  assert.equal(f.text.disabled, false);
  assert.match(f.status.textContent, /Joined #market/);
  f.send();
  assert.equal(f.wire.at(-1), 'PRIVMSG #market :First room');
});

test('Each channel has its own draft until its send or window close', async t => {
  const f = fixture(); t.after(() => f.view.dispose());
  await f.login(); await f.open('#market');
  f.text.value = 'for market';
  await f.open('#garden');
  assert.equal(f.text.value, '');
  f.text.value = 'for garden';
  await f.open('#market');
  assert.equal(f.text.value, 'for market');
  f.send(); await f.open('#garden');
  assert.equal(f.text.value, 'for garden');
  await f.open('#market');
  assert.equal(f.text.value, '');
});

test('Leaving and reconnecting cannot put a draft under a different nickname', async t => {
  const f = fixture(); t.after(() => f.view.dispose());
  await f.login(); await f.open('#market');
  f.text.value = 'personal';
  f.disconnect();
  assert.equal(f.text.value, '');
  await f.login('Other'); await f.open('#market','Other');
  assert.equal(f.text.value, '');
  f.disconnect(); await f.login(); await f.open('#market');
  assert.equal(f.text.value, 'personal');
  f.reply(':moderator KICK #market Orchard :Gone');
  assert.equal(f.text.value, '');
  assert.equal(f.text.disabled, true);
  await f.open('#market');
  assert.equal(f.text.value, 'personal');
});

test('Successful correction clears a stale overlong-message error', async t => {
  const f = fixture(); t.after(() => f.view.dispose());
  await f.login(); await f.open('#market');
  f.text.value = '🍑'.repeat(150); f.send();
  assert.match(f.status.textContent, /too long/);
  assert.equal(f.text.value, '🍑'.repeat(150));
  f.text.value = 'peaches'; f.send();
  assert.equal(f.wire.at(-1), 'PRIVMSG #market :peaches');
  assert.equal(f.text.value, '');
  assert.equal(f.status.textContent, 'Joined #market');
});

test('A delayed delivery check cannot overwrite a new connection', async t => {
  const original = globalThis.fetch;
  t.after(() => {globalThis.fetch = original;});
  let resolve;
  globalThis.fetch = () => new Promise(done => {resolve = done;});
  const f = fixture(true); t.after(() => f.view.dispose());
  await f.login(); await f.open('#market');
  f.text.value = 'first'; f.send();
  f.disconnect(); await f.login('Other');
  resolve({text:async () => 'no connection'});
  await tick();
  assert.equal(f.root.delivery.textContent, '');
});
