// Builds tools/test_steps.cpp against the firmware's steps.h with the
// computer's C++ compiler and runs it. Run from the repo root:
//   node tools/test_steps.js
const { spawnSync } = require('child_process');
const os = require('os');
const path = require('path');

const root = path.resolve(__dirname, '..');
const exe = path.join(os.tmpdir(), `starboy_test_steps${process.platform === 'win32' ? '.exe' : ''}`);
const cxx = process.env.CXX || 'c++';
const build = spawnSync(cxx, ['-std=c++17', '-O2', '-o', exe, path.join(__dirname, 'test_steps.cpp')], { cwd: root, encoding: 'utf8' });
if (build.error || build.status !== 0) {
  console.error(build.error ? `no C++ compiler (${cxx}): ${build.error.message}` : build.stderr);
  process.exit(1);
}
const run = spawnSync(exe, { encoding: 'utf8' });
process.stdout.write(run.stdout || '');
process.exit(run.status === 0 ? 0 : 1);
