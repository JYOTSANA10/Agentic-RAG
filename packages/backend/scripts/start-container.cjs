const { file } = require('./storage.cjs');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const schema = path.resolve(__dirname, '../prisma/schema.prisma');
const prisma = (...args) => execFileSync(process.execPath, [require.resolve('prisma'), ...args], { stdio: 'inherit' });

if (fs.existsSync(file)) {
  try {
    prisma('migrate', 'diff', '--from-schema-datasource', schema,
      '--to-schema-datamodel', schema, '--exit-code');
  } catch (error) {
    if (error.status !== 2) throw error;
    throw Error('Existing SQLite schema differs. Automatic migration is disabled. Back up the database and review the upgrade before starting.');
  }
} else {
  // Exclusive creation protects against a file appearing between the check and initialization.
  fs.closeSync(fs.openSync(file, 'wx'));
  prisma('db', 'push', '--schema', schema, '--skip-generate');
  execFileSync(process.execPath, [path.join(__dirname, 'create-admin.mjs')], { stdio: 'inherit' });
}
require('../dist/index.js');
