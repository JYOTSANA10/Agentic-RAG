require('./storage.cjs');
const {execFileSync} = require('node:child_process');
const run = (...args) => execFileSync(process.execPath, args, {stdio:'inherit',cwd:require('node:path').resolve(__dirname,'..')});
const fs = require('node:fs');
const file = require('node:path').resolve(__dirname,'../prisma',process.env.SENTINEL_DB_URL.slice(5));
if (!fs.existsSync(file)) fs.closeSync(fs.openSync(file,'wx'));
run(require.resolve('prisma'), 'generate');
run('scripts/prepare-db.mjs');
run(require.resolve('prisma'), 'db', 'push','--skip-generate');
