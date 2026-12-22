// Exercise the container entrypoint in an isolated directory with real Prisma CLI calls.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const tmp = require('node:os').tmpdir();
const root = fs.mkdtempSync(path.join(tmp, 'sentinel-boot-'));
fs.writeFileSync(path.join(root, 'package.json'), '{}');
fs.symlinkSync(path.resolve(__dirname, '../node_modules'), path.join(root, 'node_modules'), 'junction');
const backend = path.resolve(__dirname, '../packages/backend');
for (const dir of ['scripts', 'prisma', 'dist']) fs.mkdirSync(path.join(root, dir));
for (const name of ['storage.cjs', 'start-container.cjs', 'create-admin.mjs']) {
  fs.copyFileSync(path.join(backend, 'scripts', name), path.join(root, 'scripts', name));
}
const schema = path.join(root, 'prisma/schema.prisma');
const db = path.join(root, 'prisma/dev.db');
fs.copyFileSync(path.join(backend, 'prisma/schema.prisma'), schema);
fs.writeFileSync(path.join(root, 'dist/index.js'), "console.log('server entry reached')");
fs.writeFileSync(path.join(root, 'mount.cjs'), `
const fs = require('node:fs');
const read = fs.readFileSync;
fs.readFileSync = (file,...rest) => file === '/proc/self/mountinfo'
  ? '1 2 0:1 / / rw - overlay overlay rw' : read(file,...rest);
`);

function boot(settings, expected, ok = true) {
  const env = { ...process.env, NODE_OPTIONS:'--require="./mount.cjs"', CHECKPOINT_DISABLE:'1', RENDER:'true', NODE_ENV:'production', SENTINEL_DB_URL:'',
    INITIALIZE_STORE:'no', ADMIN_EMAIL:'', ADMIN_PASSWORD:'', ...settings };
  const result = spawnSync(process.execPath, ['scripts/start-container.cjs'],
    { cwd:root, env, encoding:'utf8', timeout:45000 });
  const log = result.stdout + result.stderr;
  assert.equal(result.status === 0, ok, log);
  assert.ok(log.includes(expected), log);
  if (ok) assert.ok(log.includes('server entry reached'), log);
}
try {
  boot({SENTINEL_DB_URL:'file:./wrong.db'}, 'absolute file', false);
  boot({SENTINEL_DB_URL:'file:' + db}, 'Missing persistent mount', false);
  boot({RENDER:'', SENTINEL_DB_URL:'file:' + db}, 'Missing database', false);
  assert.ok(!fs.existsSync(db));
  boot({}, 'temporary SQLite');
  const before = fs.readFileSync(db);
  assert.ok(before.length > 0);
  boot({SENTINEL_DB_URL:'file:./dev.db'}, 'temporary SQLite');
  assert.ok(fs.readFileSync(db).equals(before), 'Database bytes changed during check');
  fs.appendFileSync(schema, '\nmodel DeliberateDrift {\n  id Int @id\n}\n');
  boot({}, 'Automatic migration is disabled', false);
  assert.ok(fs.readFileSync(db).equals(before), 'Database bytes changed during check');
  console.log('Six container startup checks passed');
} finally {

  assert.equal(path.dirname(root), tmp);
  fs.unlinkSync(path.join(root, 'node_modules'));
  for (const name of ['scripts', 'dist', 'prisma', '']) {
    const dir = path.join(root, name);
    for (const entry of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, entry));
    try { fs.rmdirSync(dir); } catch (error) {
      if (error.code !== 'EBUSY' || dir !== root) throw error;
      console.warn('Windows still holds the empty temporary directory');
    }
  }
}
