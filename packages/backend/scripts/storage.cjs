require('dotenv/config');
const fs = require('node:fs');
const path = require('node:path');
const env = process.env;
const fallback = 'file:./dev.db';
const url = env.SENTINEL_DB_URL || fallback;
if (!url.startsWith('file:') || !url.slice(5)) throw Error('Expected a SQLite file URL');

// Prisma resolves relative SQLite URLs from the schema directory, not process.cwd().
const file = path.resolve(__dirname, '../prisma', url.slice(5));
if (env.RENDER || env.NODE_ENV === 'production') {
  const legacy = env.RENDER && url === fallback;
  if (!legacy && !path.isAbsolute(url.slice(5))) {
    throw Error('Set SENTINEL_DB_URL to an absolute file on persistent storage');
  }
  let temporary = false;
  if (env.RENDER) {
    const mounted = fs.readFileSync('/proc/self/mountinfo', 'utf8').split('\n').some(line => {
      const mount = line.split(' ')[4];
      return mount && mount !== '/' && file.startsWith(mount + '/');
    });
    if (!mounted && !legacy) throw Error('Missing persistent mount for SQLite');
    temporary = !mounted;
    if (temporary) console.warn('Render is using temporary SQLite at the legacy path. Redeploys and restarts can erase local records.');
  }
  if (!temporary && !fs.existsSync(file) && env.INITIALIZE_STORE !== 'yes') {
    throw Error('Missing database. Restore backup or explicitly initialize a new store');
  }
}
env.SENTINEL_DB_URL = url;
module.exports = { file };
