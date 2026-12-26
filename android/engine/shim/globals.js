// Globalne nazwy, których biblioteki poczty oczekują jak w Node.
import { Buffer } from 'buffer/';
const later = typeof queueMicrotask === 'function' ? queueMicrotask : (f) => Promise.resolve().then(f);
const process = { env: globalThis.PAKER_TEST ? { PAKER_TEST_DIR: '/test', PAKER_TEST_OFFLINE: '1' } : {}, platform: 'android', arch: 'arm64', argv: ['mail'], pid: 1, version: 'v22.0.0', versions: { node: '22.0.0' }, title: 'mail', nextTick: (f, ...a) => later(() => f(...a)), cwd: () => '/', on() {}, once() {}, off() {}, removeListener() {}, emitWarning() {}, exit() {}, hrtime: Object.assign(() => [Math.floor(performance.now() / 1e3), 0], { bigint: () => BigInt(Math.floor(performance.now() * 1e6)) }), stdout: { write() {} }, stderr: { write() {} } };
const setImmediate = (f, ...a) => setTimeout(f, 0, ...a), clearImmediate = clearTimeout, global = globalThis;
if (!globalThis.Buffer) globalThis.Buffer = Buffer; if (!globalThis.process) globalThis.process = process;
export { Buffer, process, setImmediate, clearImmediate, global };
