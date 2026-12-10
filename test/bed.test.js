'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const { once } = require('node:events');
const { createClient, encode, COMMANDS } = require('../bed');
const ID = 'aabbccddeeff';
const service = (id = ID) => ({ port: 5000, txt: { bedinfo: JSON.stringify({ device_id: id }) }, addresses: ['::1', '127.0.0.1'] });
function discovery(services = [service()], failure) {
  const calls = { stopped: 0, destroyed: 0 };
  class FakeBonjour {
    constructor(options, onError) { if (failure) queueMicrotask(() => onError(failure)); }
    find(options, callback) {
      assert.deepEqual(options, { type: 'keeson', protocol: 'tcp' });
      queueMicrotask(() => services.forEach(callback));
      return { stop() { calls.stopped++; } };
    }
    destroy() { calls.destroyed++; }
  }
  return { BonjourClass: FakeBonjour, calls };
}
function status(head = 0, foot = 0) {
  const frame = Buffer.alloc(27);
  frame[0] = 0xaa; frame[1] = 0x83; frame[3] = 23;
  frame[11] = head; frame[12] = foot; frame[26] = 0x55;
  frame[25] = ~frame.subarray(1, 25).reduce((sum, byte) => sum + byte, 0) & 255;
  return frame;
}
async function controller(t, respond) {
  const sockets = new Set();
  const frames = [];
  let connections = 0;
  const server = net.createServer(socket => {
    const connection = ++connections;
    sockets.add(socket); socket.on('error', () => {}); socket.on('close', () => sockets.delete(socket));
    let input = Buffer.alloc(0);
    socket.on('data', chunk => {
      input = Buffer.concat([input, chunk]);
      while (input.length >= 14) {
        const frame = input.subarray(0, 14); input = input.subarray(14);
        const code = frame.readUInt32LE(7);
        frames.push({ code, time: performance.now(), connection });
        respond(socket, code, frames, connection);
      }
    });
  });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(async () => { for (const socket of sockets) socket.destroy(); await new Promise(resolve => server.close(resolve)); });
  const client = createClient({ ...discovery(), port: server.address().port, responseMs: 80, massageDelayMs: 1 });
  return { client, frames, port: server.address().port };
}
test('discovery ignores wrong IDs, ports, malformed TXT and IPv6-only devices; cleans up once', async () => {
  const fake = discovery([
    { ...service(), txt: { bedinfo: '{' } }, service('000000000000'),
    { ...service(), port: 80 }, { ...service(), addresses: ['::1'] }, service(ID.toUpperCase()), service(),
  ]);
  assert.equal(await createClient(fake).discover(ID), '127.0.0.1');
  assert.deepEqual(fake.calls, { stopped: 1, destroyed: 1 });
});
test('discovery timeout and error clean resources', async () => {
  for (const failure of [undefined, new Error('mDNS failed')]) {
    const fake = discovery([], failure);
    await assert.rejects(createClient({ ...fake, discoveryMs: 10 }).discover(ID));
    assert.deepEqual(fake.calls, { stopped: 1, destroyed: 1 });
  }
});
test('address cache is per controller, case insensitive and expires without extending on hits', async () => {
  let clock = 0;
  const records = [service(), service('112233445566')];
  const fake = discovery(records);
  const client = createClient({ ...fake, now: () => clock, addressTtlMs: 100 });
  assert.equal(await client.discover(ID), '127.0.0.1');
  clock = 90;
  records[0].addresses = ['127.0.0.2'];
  assert.equal(await client.discover(ID.toUpperCase()), '127.0.0.1');
  assert.equal(fake.calls.stopped, 1);
  await client.discover('112233445566');
  assert.equal(fake.calls.stopped, 2);
  clock = 100;
  assert.equal(await client.discover(ID), '127.0.0.2');
  assert.equal(fake.calls.stopped, 3);
});
test('successful commands reuse discovery; failure invalidates for the next request without replay', async t => {
  let fail = false;
  const { port, frames } = await controller(t, socket => fail ? socket.destroy() : socket.write(status()));
  const fake = discovery();
  const client = createClient({ ...fake, port, responseMs: 80 });
  await client.send(ID, 'light');
  await client.send(ID, 'massageTimer');
  assert.equal(fake.calls.stopped, 1);
  fail = true;
  await assert.rejects(client.send(ID, 'light'));
  assert.equal(frames.length, 3);
  assert.equal(fake.calls.stopped, 1);
  fail = false;
  await client.send(ID, 'light');
  assert.equal(fake.calls.stopped, 2);
  assert.equal(frames.length, 4);
});
test('all fourteen controls retain known protocol codes and frame checksums', () => {
  assert.equal(Object.values(COMMANDS).filter(command => !command.optional).length, 14);
  assert.equal(encode(COMMANDS.headUp.code).toString('hex'), 'aa03000a00040101000000f9f355');
  assert.equal(encode(COMMANDS.flat.code).readUInt32LE(7), 0x08000000);
  assert.equal(COMMANDS.preset1.name, 'Position 1');
});
test('fragmented status, junk prefix and coalesced invalid frame are handled', async t => {
  const { client } = await controller(t, socket => {
    const bad = status(); bad[25] ^= 1;
    socket.write(Buffer.concat([Buffer.from([1, 2]), bad, status().subarray(0, 9)]));
    setTimeout(() => socket.write(status().subarray(9)), 5);
  });
  assert.deepEqual(await client.exchange('127.0.0.1', 0), status());
});
test('invalid checksum, short reply, silent peer and oversized input fail within deadline', async t => {
  for (const reply of [Buffer.alloc(0), encode(0), Buffer.alloc(513), (() => { const f = status(); f[25] ^= 1; return f; })()]) {
    const { client } = await controller(t, socket => socket.write(reply));
    await assert.rejects(client.exchange('127.0.0.1', 0));
  }
});
test('manual movement ignores early status and sends RELEASE after the full 650ms hold', async t => {
  const { client, frames } = await controller(t, socket => socket.write(status()));
  await client.send(ID, 'headUp');
  assert.deepEqual(frames.map(f => f.code), [1, 0]);
  assert.ok(frames[1].time - frames[0].time >= 625);
});
test('broken movement connection triggers fresh RELEASE, never a movement retry', async t => {
  const { client, frames } = await controller(t, (socket, code) => code ? socket.destroy() : socket.write(status()));
  await assert.rejects(client.send(ID, 'lumbarUp'));
  assert.deepEqual(frames.map(f => f.code), [0x40, 0]);
  assert.notEqual(frames[0].connection, frames[1].connection);
});
test('same-side overlap is rejected; another side may run; gate clears after success', async t => {
  const { port, frames } = await controller(t, socket => setTimeout(() => socket.write(status()), 10));
  const client = createClient({ ...discovery([service(), service('112233445566')]), port });
  const first = client.send(ID, 'flat');
  await assert.rejects(client.send(ID.toUpperCase(), 'light'), /busy/);
  await Promise.all([first, client.send('112233445566', 'zeroG')]);
  await client.send(ID, 'light');
  assert.deepEqual(frames.map(frame => frame.code).sort((a,b) => a-b), [0x1000, 0x20000, 0x8000000]);
});
test('invalid ID and unknown commands do not start discovery', async () => {
  let touched = false;
  const client = createClient({ BonjourClass: class { constructor() { touched = true; } } });
  await assert.rejects(client.send('bad', 'flat'), /Invalid/);
  await assert.rejects(client.send(ID, '__proto__'), /Unknown/);
  assert.equal(touched, false);
});

test('assisted preset completes lumbar down and up before one native preset, with no trailing stop', async t => {
  const { client, frames } = await controller(t, socket => socket.write(status()));
  await client.send(ID, 'preset1', { lumbarAssist: { resetMs: 100, raiseMs: 100 } });
  assert.deepEqual(frames.map(f => f.code), [0x80, 0, 0x40, 0, COMMANDS.preset1.code]);
  assert.ok(frames[1].time - frames[0].time >= 85);
  assert.ok(frames[3].time - frames[2].time >= 85);
  await new Promise(resolve => setTimeout(resolve, 100));
  assert.equal(frames.at(-1).code, COMMANDS.preset1.code);
});
test('zero raise requests fully lowered lumbar then preset2; invalid timings send nothing', async t => {
  const { client, frames } = await controller(t, socket => socket.write(status()));
  await client.send(ID, 'preset2', { lumbarAssist: { resetMs: 100, raiseMs: 0 } });
  assert.deepEqual(frames.map(f => f.code), [0x80, 0, COMMANDS.preset2.code]);
  for (const lumbarAssist of [{ resetMs: 0, raiseMs: 100 }, { resetMs: 100, raiseMs: 50 }, { resetMs: 100, raiseMs: NaN }, { resetMs: 30001, raiseMs: 0 }]) {
    await assert.rejects(client.send(ID, 'preset1', { lumbarAssist }));
  }
  await assert.rejects(client.send(ID, 'flat', { lumbarAssist: { resetMs: 100, raiseMs: 0 } }));
  assert.equal(frames.length, 3);
});
test('lost lumbar reply aborts the rest of the sequence without preset or movement replay', async t => {
  const { client, frames } = await controller(t, (socket, code) => code ? socket.destroy() : socket.write(status()));
  await assert.rejects(client.send(ID, 'preset1', { lumbarAssist: { resetMs: 100, raiseMs: 100 } }));
  assert.deepEqual(frames.map(f => f.code), [0x80, 0]);
});
test('cancelled lumbar sequence releases the motor and never sends the preset', async t => {
  const abort = new AbortController();
  const { client, frames } = await controller(t, (socket, code) => {
    socket.write(status()); if (code === 0x80) setTimeout(() => abort.abort(), 20);
  });
  await assert.rejects(client.send(ID, 'preset1', { lumbarAssist: { resetMs: 500, raiseMs: 100 }, signal: abort.signal }));
  assert.deepEqual(frames.map(f => f.code), [0x80, 0]);
});
test('discovery cancellation stops before any connection and requery can recover a missed advertisement', async () => {
  const { EventEmitter } = require('node:events'); let updates = 0, stopped = 0;
  class BonjourClass {
    find(options, callback) {
      const browser = new EventEmitter();
      browser.stop = () => stopped++;
      browser.update = () => { updates++; if (updates === 2) callback(service()); };
      return browser;
    }
    destroy() {}
  }
  const client = createClient({ BonjourClass, discoveryRefreshMs: 5, discoveryMs: 100 });
  assert.equal(await client.discover(ID), '127.0.0.1'); assert.equal(updates, 2); assert.equal(stopped, 1);
  await new Promise(resolve => setTimeout(resolve, 20)); assert.equal(updates, 2);
  const abort = new AbortController();
  const pending = createClient({ ...discovery([]), connect() { throw new Error('Must not connect'); } }).send(ID, 'preset1', { lumbarAssist: { resetMs: 100, raiseMs: 100 }, signal: abort.signal });
  abort.abort(); await assert.rejects(pending, /cancelled/);
});
test('massage toggles both motors on then drains up to six intensity steps to zero', async t => {
  let head = 0, foot = 0;
  const { client } = await controller(t, (socket, code) => {
    const previous = status(head, foot);
    if (code === 0x800) head++;
    if (code === 0x400) foot++;
    if (code === 0x800000) head = Math.max(0, head - 1);
    if (code === 0x1000000) foot = Math.max(0, foot - 1);
    socket.write(previous); // Button replies may contain the preceding state.
  });
  await client.send(ID, 'massage'); assert.deepEqual([head, foot], [1, 1]);
  head = 6; foot = 5;
  await client.send(ID, 'massage'); assert.deepEqual([head, foot], [0, 0]);
});
test('massage stops on no progress and releases the per-side gate after failure', async t => {
  const { client, frames } = await controller(t, socket => socket.write(status()));
  await assert.rejects(client.send(ID, 'massage'), /did not change/);
  assert.deepEqual(frames.map(f => f.code), [0, 0x800, 0]);
  await client.send(ID, 'flat');
});

test('Snore and timer cycle send exactly one native button command, with no movement retry', async t => {
  for (const [command, expected] of [['snore', 0x8000], ['massageTimer', 0x200]]) {
    const { client, frames } = await controller(t, socket => socket.write(status()));
    await client.send(ID, command);
    assert.deepEqual(frames.map(frame => frame.code), [expected]);
  }
});
test('failed Snore and timer commands report failure without repeating the action', async t => {
  for (const command of ['snore', 'massageTimer']) {
    const { client, frames } = await controller(t, socket => socket.destroy());
    await assert.rejects(client.send(ID, command));
    assert.equal(frames.length, 1);
  }
});

test('explicit massage On and Off are idempotent and zone controls leave the other motor unchanged', async t => {
  let head = 3, foot = 0;
  const { client, frames } = await controller(t, (socket, code) => {
    const before = status(head, foot);
    if (code === 0x800) head = Math.min(6, head + 1);
    if (code === 0x400) foot = Math.min(6, foot + 1);
    if (code === 0x800000) head = Math.max(0, head - 1);
    if (code === 0x1000000) foot = Math.max(0, foot - 1);
    socket.write(before);
  });
  await client.send(ID, 'massageOn'); assert.deepEqual([head, foot], [3, 1]);
  const before = frames.length; await client.send(ID, 'massageOn'); assert.equal(frames.length - before, 1);
  await client.send(ID, 'headMassageOff'); assert.deepEqual([head, foot], [0, 1]);
  await client.send(ID, 'headMassageOn'); assert.deepEqual([head, foot], [1, 1]);
  await client.send(ID, 'headMassageUp'); assert.deepEqual([head, foot], [2, 1]);
  await client.send(ID, 'footMassageUp'); assert.deepEqual([head, foot], [2, 2]);
  await client.send(ID, 'headMassageDown'); assert.deepEqual([head, foot], [1, 2]);
  await client.send(ID, 'footMassageDown'); assert.deepEqual([head, foot], [1, 1]);
  await client.send(ID, 'footMassageOff'); assert.deepEqual([head, foot], [1, 0]);
  await client.send(ID, 'footMassageOn'); assert.deepEqual([head, foot], [1, 1]);
  await client.send(ID, 'massageOff'); assert.deepEqual([head, foot], [0, 0]);
  const off = frames.length; await client.send(ID, 'massageOff'); assert.equal(frames.length - off, 1);
  head = 6; await client.send(ID, 'headMassageUp'); assert.equal(head, 6);
  head = 0; await client.send(ID, 'headMassageDown'); assert.equal(head, 0);
});
test('unsupported massage state and lost replies fail without replaying a zone command', async t => {
  const invalid = await controller(t, socket => socket.write(status(7, 0)));
  await assert.rejects(invalid.client.send(ID, 'massageOn'), /Unrecognized/);
  assert.deepEqual(invalid.frames.map(frame => frame.code), [0]);
  const lost = await controller(t, (socket, code) => code === 0 ? socket.write(status()) : socket.destroy());
  await assert.rejects(lost.client.send(ID, 'headMassageOn'));
  assert.deepEqual(lost.frames.map(frame => frame.code), [0, 0x800]);
});

test('massage activation and one-step adjustment accept non-linear intensity steps within the known range', async t => {
  let head = 0;
  const { client, frames } = await controller(t, (socket, code) => {
    const previous = status(head, 0);
    if (code === 0x800) head = head === 0 ? 3 : 6;
    socket.write(previous);
  });
  await client.send(ID, 'headMassageOn'); assert.equal(head, 3);
  const before = frames.length;
  await client.send(ID, 'headMassageUp'); assert.equal(head, 6);
  assert.deepEqual(frames.slice(before).map(frame => frame.code), [0, 0x800, 0]);
});
