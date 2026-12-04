'use strict';
const path = require('node:path');
const { createRequire } = require('node:module');

/**
 * Windows node-pty runtime with the ConPTY lifetime fix (#159867).
 *
 * Upstream @lydell/node-pty never closes the pseudoconsole after a natural
 * shell exit (microsoft/node-pty#965), leaving one conhost.exe per Bash call.
 * bin/native/node-pty-win32 is upstream 1.2.0-beta.14 with only conpty.node
 * rebuilt from native/node-pty/conpty.patch (scripts/build-node-pty-win32.cjs).
 * Delete this loader and that directory once an upstream release passes the
 * lifecycle regression without them.
 */
function runtimeRoot() {
    // __dirname is bin/ for the bootstrap and dist*/ inside the bundles.
    return path.resolve(__dirname, '../bin/native/node-pty-win32');
}

function loadWindowsPty() {
    if (process.platform !== 'win32') { throw new Error('Windows PTY runtime requires win32'); }
    return createRequire(__filename)(path.join(runtimeRoot(), 'lib/index.js'));
}

function windowsPtyWorkerPath() {
    return path.join(runtimeRoot(), 'lib/worker/conoutSocketWorker.js');
}

module.exports = { loadWindowsPty, windowsPtyWorkerPath };
