const bcrypt = require('bcryptjs');
const { migrate, run, get } = require('./db');

(async () => {
  await migrate();
  const hash = await bcrypt.hash('Admin123!', 12);
  await run(`INSERT OR IGNORE INTO users (name,email,password_hash,role) VALUES ('Krikbuzz Admin','admin@krikbuzz.live',?, 'admin')`, [hash]);
  console.log('Seed complete');
  process.exit(0);
})().catch((error) => { console.error(error); process.exit(1); });
