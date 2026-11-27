'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const { once, EventEmitter } = require('node:events');
const { createDiagnostics, supportReport } = require('../diagnostics');

test('connection check opens TCP then closes without sending any command bytes', async t => {
  let bytes = 0; const sockets = new Set();
  const server = net.createServer(socket => { sockets.add(socket); socket.on('data', data => bytes += data.length); socket.on('close', () => sockets.delete(socket)); });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(async () => { for (const socket of sockets) socket.destroy(); await new Promise(resolve => server.close(resolve)); });
  const checker = createDiagnostics({ discover: async () => '127.0.0.1', port: server.address().port });
  assert.deepEqual(await checker.check([{ id: 'aabbccddeeff' }]), [{ side: 1, status: 'reachable' }]);
  await new Promise(resolve => setTimeout(resolve, 10)); assert.equal(bytes, 0);
});
test('diagnostics distinguish invalid, undiscovered, refused and timed-out controllers and close sockets', async () => {
  let connections = 0, destroyed = 0;
  const checker = createDiagnostics({ discover: async id => { if (id === '112233445566') throw new Error('private details'); return 'private address'; }, connectMs: 5,
    connect: () => { connections++; const socket = new EventEmitter(); socket.destroy = () => destroyed++; return socket; } });
  assert.deepEqual(await checker.check([{ id: 'bad' }, { id: '112233445566' }]), [{ side: 1, status: 'invalidConfig' }, { side: 2, status: 'notDiscovered' }]);
  assert.equal(connections, 0);
  assert.deepEqual(await checker.check([{ id: 'aabbccddeeff' }]), [{ side: 1, status: 'unreachable' }]); assert.equal(destroyed, 1);
  const refused = createDiagnostics({ discover: async () => '127.0.0.1', connect: () => { const s = new EventEmitter(); s.destroy = () => {}; queueMicrotask(() => s.emit('error', new Error('private error'))); return s; } });
  assert.equal((await refused.check([{ id: 'aabbccddeeff' }]))[0].status, 'unreachable');
  await assert.rejects(checker.check([])); await assert.rejects(checker.check([{}, {}, {}]));
});
test('support report is an allowlist and never includes private fields or arbitrary errors', () => {
  const report = supportReport([{ name: 'PRIVATE PERSON', id: 'aabbccddeeff', preset1Name: 'PRIVATE LABEL', _bridge: { pin: 'SECRET PIN' }, ip: '192.0.2.45', controls: { massage: false, headMassageOn: true } }], [{ status: 'PRIVATE ERROR 192.0.2.1', id: 'PRIVATE ID' }], { homebridge: '2.5.0', ui: 'SECRET TOKEN' });
  const output = JSON.stringify(report);
  for (const secret of ['PRIVATE', 'SECRET', 'aabbccddeeff', '192.0.2']) assert.ok(!output.includes(secret));
  assert.equal(report.homebridge, '2.5.0'); assert.equal(report.homebridgeUi, 'unknown');
  assert.equal(report.sides[0].connection, 'notChecked');
  assert.ok(report.sides[0].enabledControls.includes('headMassageOn')); assert.ok(!report.sides[0].enabledControls.includes('massageOff'));
  assert.equal(report.sides[0].customPresetLabels.position1, true);
});
