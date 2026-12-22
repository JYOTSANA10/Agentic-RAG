require('dotenv/config');
const fs = require('node:fs');
const path = require('node:path');
const env = process.env;
const url = env.SENTINEL_DB_URL || 'file:./dev.db';
if (!url.startsWith('file:')) throw Error('Expected a SQLite file URL');
if (env.RENDER || env.NODE_ENV === 'production') {
  const file = url.slice(5);
  if (!path.isAbsolute(file)) throw Error('Set SENTINEL_DB_URL to an absolute file on persistent storage');
  if (env.RENDER && !fs.readFileSync('/proc/self/mountinfo','utf8').split('\n').some(line => {
    const mount = line.split(' ')[4];
    return mount && mount !== '/' && path.resolve(file).startsWith(mount + '/');
  })) throw Error('Missing persistent mount for SQLite');
  if (!fs.existsSync(file) && env.INITIALIZE_STORE !== 'yes') throw Error('Missing database. Restore backup or explicitly initialize a new store');
}
env.SENTINEL_DB_URL = url;
