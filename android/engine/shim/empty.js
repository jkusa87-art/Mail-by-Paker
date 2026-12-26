'use strict';
const no = () => { throw new Error('niedostępne'); };
module.exports = { spawn: no, request: no, get: no, isMainThread: true, threadId: 0, hostname: () => 'localhost', platform: () => 'android', networkInterfaces: () => ({}), tmpdir: () => '/tmp', EOL: '\n', type: () => 'Linux', release: () => '', arch: () => 'arm64', constants: { signals: {} }, Agent: class {} };
