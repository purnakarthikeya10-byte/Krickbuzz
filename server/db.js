const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dbPath = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.resolve(__dirname, '../data/krikbuzz.sqlite');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new sqlite3.Database(dbPath);

const exec = (sql) => new Promise((resolve, reject) =>
  db.exec(sql, (err) => err ? reject(err) : resolve()));
const run = (sql, params = []) => new Promise((resolve, reject) =>
  db.run(sql, params, function(err) { err ? reject(err) : resolve({ lastID: this.lastID, changes: this.changes }); }));
const get = (sql, params = []) => new Promise((resolve, reject) =>
  db.get(sql, params, (err, row) => err ? reject(err) : resolve(row)));
const all = (sql, params = []) => new Promise((resolve, reject) =>
  db.all(sql, params, (err, rows) => err ? reject(err) : resolve(rows)));
const transaction = async (fn) => {
  await exec('BEGIN IMMEDIATE');
  try { const value = await fn(); await exec('COMMIT'); return value; }
  catch (error) { await exec('ROLLBACK'); throw error; }
};

async function migrate() {
  await exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'fan',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, status TEXT NOT NULL,
      team_a TEXT NOT NULL, team_a_code TEXT NOT NULL, team_b TEXT NOT NULL, team_b_code TEXT NOT NULL,
      venue TEXT NOT NULL, format TEXT NOT NULL DEFAULT 'T20', innings INTEGER NOT NULL DEFAULT 1,
      legal_deliveries INTEGER NOT NULL DEFAULT 0, simulator_enabled INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS innings (
      id INTEGER PRIMARY KEY AUTOINCREMENT, match_id TEXT NOT NULL REFERENCES matches(id),
      innings INTEGER NOT NULL, batting_team TEXT NOT NULL, bowling_team TEXT NOT NULL,
      runs INTEGER NOT NULL DEFAULT 0, wickets INTEGER NOT NULL DEFAULT 0,
      extras INTEGER NOT NULL DEFAULT 0, legal_deliveries INTEGER NOT NULL DEFAULT 0,
      UNIQUE(match_id, innings)
    );
    CREATE TABLE IF NOT EXISTS balls (
      id INTEGER PRIMARY KEY AUTOINCREMENT, match_id TEXT NOT NULL REFERENCES matches(id),
      seq INTEGER NOT NULL, innings INTEGER NOT NULL, kind TEXT NOT NULL,
      runs_total INTEGER NOT NULL, batsman_runs INTEGER NOT NULL DEFAULT 0,
      extras INTEGER NOT NULL DEFAULT 0, is_legal INTEGER NOT NULL DEFAULT 1,
      is_wicket INTEGER NOT NULL DEFAULT 0, commentary TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(match_id, seq)
    );
    CREATE TABLE IF NOT EXISTS predictions (
      id INTEGER PRIMARY KEY AUTOINCREMENT, match_id TEXT NOT NULL, user_id INTEGER NOT NULL,
      innings INTEGER NOT NULL, over_number INTEGER NOT NULL, bucket TEXT NOT NULL,
      actual_bucket TEXT, points INTEGER, scored INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(match_id, user_id, innings, over_number)
    );
    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT, match_id TEXT NOT NULL, user_id INTEGER NOT NULL,
      text TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_balls_match_seq ON balls(match_id, seq);
    CREATE INDEX IF NOT EXISTS idx_chat_match ON chat_messages(match_id, id);
  `);
  await run(`INSERT OR IGNORE INTO matches
    (id,title,status,team_a,team_a_code,team_b,team_b_code,venue,format)
    VALUES ('demo','Mumbai Hawks vs Bengaluru Blazers','live','Mumbai Hawks','MUM','Bengaluru Blazers','BEN','Wankhede Stadium','T20')`);
  await run(`INSERT OR IGNORE INTO innings (match_id,innings,batting_team,bowling_team) VALUES ('demo',1,'Mumbai Hawks','Bengaluru Blazers')`);
}

module.exports = { db, dbPath, exec, run, get, all, transaction, migrate };
