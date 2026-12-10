'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const { once } = require('node:events');
const { createTimedMover } = require('../timed-movement');
const { createClient, encode } = require('../bed');
const timedLumbar = (address, direction, ms, options = {}) => createTimedMover({ connect: options.connect || net.createConnection, encode, port: options.port, responseMs: options.responseMs, cadenceMs: options.cadenceMs, release: host => createClient(options).exchange(host, 0) })(address, direction, ms, { signal: options.signal });
function status() {
  const f = Buffer.alloc(27); f[0]=0xaa; f[1]=0x83; f[3]=23; f[26]=0x55;
  f[25]=~f.subarray(1,25).reduce((a,b)=>a+b,0)&255;
  return f;
}
async function fake(t, respond) {
  const frames=[], sockets=new Set(); let connections=0;
  const server=net.createServer(socket=>{
    const connection=++connections; sockets.add(socket);
    socket.on('error',()=>{}); socket.on('close',()=>sockets.delete(socket));
    let input=Buffer.alloc(0);
    socket.on('data',chunk=>{
      input=Buffer.concat([input,chunk]);
      while(input.length>=14) {
        const frame=input.subarray(0,14); input=input.subarray(14);
        const code=frame.readUInt32LE(7);
        frames.push({code,time:performance.now(),connection});
        respond(socket,code);
      }
    });
  });
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  t.after(async()=>{for(const s of sockets)s.destroy();await new Promise(r=>server.close(r));});
  return {frames,options:{port:server.address().port,cadenceMs:40,responseMs:100}};
}
test('bounded hold repeats only chosen lumbar direction; early replies do not end hold',async t=>{
  const {frames,options}=await fake(t,s=>s.write(status()));
  const result=await timedLumbar('127.0.0.1','up',160,options);
  assert.ok(frames.length>=4);
  assert.ok(frames.slice(0,-1).every(f=>f.code===0x40));
  assert.equal(frames.at(-1).code,0);
  assert.ok(frames.at(-1).time-frames[0].time>=145);
  assert.equal(result.releaseReplyReceived,true);
});
test('downward hold uses only down then release',async t=>{
  const {frames,options}=await fake(t,s=>s.write(status()));
  await timedLumbar('127.0.0.1','down',100,options);
  assert.ok(frames.slice(0,-1).every(f=>f.code===0x80));
  assert.equal(frames.at(-1).code,0);
});
test('disconnect aborts and attempts fresh release without movement replay',async t=>{
  const {frames,options}=await fake(t,(s,c)=>c?s.destroy():s.write(status()));
  await assert.rejects(timedLumbar('127.0.0.1','up',160,options));
  assert.deepEqual(frames.map(f=>f.code),[0x40,0]);
  assert.notEqual(frames[0].connection,frames[1].connection);
});
test('cancellation stops repeated commands and attempts release',async t=>{
  const {frames,options}=await fake(t,s=>s.write(status()));
  const abort=new AbortController();
  const run=timedLumbar('127.0.0.1','up',500,{...options,signal:abort.signal});
  setTimeout(()=>abort.abort(),90);
  await assert.rejects(run);
  assert.equal(frames.at(-1).code,0);
  const count=frames.length; await new Promise(r=>setTimeout(r,100));
  assert.equal(frames.length,count);
});
test('silent controller still receives bounded release; failure never replays movement',async t=>{
  const {frames,options}=await fake(t,()=>{});
  await assert.rejects(timedLumbar('127.0.0.1','up',100,options));
  const zeros=frames.findIndex(f=>f.code===0);
  assert.ok(zeros>0);
  assert.ok(frames.slice(zeros).every(f=>f.code===0));
  assert.ok(frames[zeros].time-frames[0].time<170);
});
test('invalid arguments or pre-cancelled operation never open a connection',async()=>{
  let opened=0; const connect=()=>{opened++;throw new Error('must not connect');};
  for(const [dir,ms] of [['head',100],['up',0],['down',30001],['up',NaN]])
    await assert.rejects(timedLumbar('127.0.0.1',dir,ms,{connect}));
  const a=new AbortController();a.abort();
  await assert.rejects(timedLumbar('127.0.0.1','up',100,{connect,signal:a.signal}));
  assert.equal(opened,0);
});
