const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'kv.db');
const db = new DatabaseSync(dbPath);

// Create table if not exists
db.exec(`
    CREATE TABLE IF NOT EXISTS kv_store (
        key TEXT PRIMARY KEY,
        val TEXT,
        expires_at INTEGER
    )
`);

const kv = {
    async get(key) {
        const now = Date.now();
        const stmt = db.prepare('SELECT val, expires_at FROM kv_store WHERE key = ?');
        const row = stmt.get(key);
        if (!row) return null;
        if (row.expires_at && row.expires_at < now) {
            db.prepare('DELETE FROM kv_store WHERE key = ?').run(key);
            return null;
        }
        try {
            return JSON.parse(row.val);
        } catch {
            return row.val;
        }
    },

    async set(key, value) {
        const serialized = JSON.stringify(value);
        const stmt = db.prepare(`
            INSERT INTO kv_store (key, val, expires_at)
            VALUES (?, ?, NULL)
            ON CONFLICT(key) DO UPDATE SET val = excluded.val
        `);
        stmt.run(key, serialized);
        return 'OK';
    },

    async incr(key) {
        const now = Date.now();
        const getStmt = db.prepare('SELECT val, expires_at FROM kv_store WHERE key = ?');
        const row = getStmt.get(key);
        let val = 0;
        let expiresAt = null;

        if (row) {
            if (!row.expires_at || row.expires_at >= now) {
                try {
                    val = parseInt(JSON.parse(row.val), 10) || 0;
                } catch {
                    val = parseInt(row.val, 10) || 0;
                }
                expiresAt = row.expires_at;
            }
        }

        val += 1;
        const upsertStmt = db.prepare(`
            INSERT INTO kv_store (key, val, expires_at)
            VALUES (?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET val = excluded.val
        `);
        upsertStmt.run(key, JSON.stringify(val), expiresAt);
        return val;
    },

    async expire(key, seconds) {
        const expiresAt = Date.now() + (seconds * 1000);
        const stmt = db.prepare('UPDATE kv_store SET expires_at = ? WHERE key = ?');
        stmt.run(expiresAt, key);
        return 1;
    }
};

module.exports = { kv };
