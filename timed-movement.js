'use strict';
// Bounded lumbar holds only; callers own per-controller sequencing and cancellation.
function createTimedMover({ connect, encode, release: recoverRelease, port = 5000, responseMs = 1600, cadenceMs = 400 }) {
  return async function timedLumbar(address, direction, durationMs, { signal } = {}) {
    if (!['up', 'down'].includes(direction) || !Number.isInteger(durationMs) || durationMs < 100 || durationMs > 30000)
      throw new Error('Invalid timed lumbar request');
    if (signal?.aborted) throw new Error('Cancelled before movement');
    const code = direction === 'up' ? 0x40 : 0x80;
    let sentMovement = false;
    try {
      return await new Promise((resolve, reject) => {
        const socket = connect({ host: address, port });
        let stopTimer, repeatTimer, deadline, finished = false, released = false, started;
        let received = Buffer.alloc(0), movementFrames = 0;
        function finish(error) {
          if (finished) return;
          finished = true;
          clearTimeout(stopTimer); clearInterval(repeatTimer); clearTimeout(deadline);
          signal?.removeEventListener('abort', cancel);
          socket.destroy();
          if (error) reject(error);
          else resolve({ movementFrames, requestedMs: durationMs, elapsedMs: Math.round(performance.now() - started), releaseReplyReceived: true });
        }
        function cancel() { finish(new Error('Cancelled; movement will not be replayed')); }
        function release() {
          clearInterval(repeatTimer);
          if (released || finished) return;
          // Mark released only after the bounded Stop/Release write completes.
          socket.write(encode(0), error => {
            if (error) finish(error);
            else released = true;
          });
        }
        function press() {
          if (finished || released) return;
          if (performance.now() - started >= durationMs) return release();
          sentMovement = true;
          movementFrames++;
          if (!socket.write(encode(code))) finish(new Error('Backpressure; movement aborted'));
        }
        deadline = setTimeout(() => finish(new Error('Controller connection timed out')), responseMs);
        signal?.addEventListener('abort', cancel, { once: true });
        socket.once('connect', () => {
          if (finished) return;
          clearTimeout(deadline);
          started = performance.now();
          deadline = setTimeout(() => finish(new Error('No release status response')), durationMs + responseMs);
          stopTimer = setTimeout(release, durationMs);
          press();
          if (!finished) repeatTimer = setInterval(press, cadenceMs);
        });
        socket.once('error', finish);
        socket.once('end', () => finish(new Error('Controller disconnected')));
        socket.once('close', () => finish(new Error('Controller connection closed')));
        socket.on('data', chunk => {
          received = Buffer.concat([received, chunk]);
          if (received.length > 512) return finish(new Error('Unexpected controller response'));
          while (received.length >= 4) {
            if (received[0] !== 0xaa) return finish(new Error('Unrecognized frame header'));
            const length = 4 + received[3];
            if (length !== 27) return finish(new Error('Unrecognized frame length'));
            if (received.length < length) return;
            const frame = received.subarray(0, length);
            received = received.subarray(length);
            const checksum = ~frame.subarray(1, -2).reduce((sum, byte) => sum + byte, 0) & 255;
            if (frame[1] !== 0x83 || frame.at(-1) !== 0x55 || frame.at(-2) !== checksum)
              return finish(new Error('Invalid status response'));
            // Early replies must not end the hold or extend its deadline.
            if (released) return finish();
          }
        });
      });
    } catch (error) {
      // One best-effort fresh RELEASE; never repeat uncertain movement.
      if (sentMovement) {
        try { await recoverRelease(address); } catch { /* remote remains necessary */ }
      }
      throw error;
    }
  };
}
module.exports = { createTimedMover };
