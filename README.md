# WAPI — Wolvesville API Dashboard (VPS Edition)

A full-stack web dashboard and API proxy for the **Wolvesville** game API, featuring player profile search, clan management & automated quest queue scheduling, ranked leaderboards, Battle Pass tracking, shop offers, a role/item encyclopedia, and live request analytics.

- **Live Demo:** [https://wapi.pingkung.xyz](https://wapi.pingkung.xyz)
- **Original Vercel Version:** [pingggch/wolvesville-api-web-page](https://github.com/pingggch/wolvesville-api-web-page)

<!-- TODO: Add screenshots -->

---

## Key Features

- **API Proxy & Request Analytics (`/api/*`)** — Express backend proxying authenticated Wolvesville Bot API requests (`api.wolvesville.com`), tracking request metrics across minute, hourly, daily, monthly, and yearly ranges.
- **Player Profile Lookup** — Search players by username to view full-body avatar, level, online status, rose counts, win-rate breakdown (Village / Werewolf / Voting), Ranked stats, and role cards.
- **Clan Management & Automated Quest Queue** — Inspect clan details, members, ledger/donations, votes, and schedule clan quests with a server-side background cron runner (executes every 60 seconds).
- **Ranked Hub & Highscores** — View current ranked season standings and global leaderboards.
- **Battle Pass & Active Shop** — Browse active Battle Pass seasons, challenges, rewards, and current in-game shop offers.
- **Wiki / Encyclopedia** — Searchable catalog of Wolvesville roles, avatar items, and game assets.
- **Theme Support** — System, Light, and Dark themes persisted client-side.

---

## Tech Stack & VPS Deployment Note

- **Backend:** Node.js (built-in `node:sqlite`), Express 4 (`server.js`), CORS, `node-fetch`
- **Frontend:** Vanilla HTML5, CSS3 (`app.css`, `styles.css`), Vanilla JavaScript (`script.js`, `features-v2.js`)
- **Storage:** Local SQLite key-value store (`api/local-kv.js` -> `data/kv.db`) with TTL support

### Migration from Vercel to Linux VPS
Originally built for Vercel Serverless Functions + Upstash/Vercel KV ([wolvesville-api-web-page](https://github.com/pingggch/wolvesville-api-web-page)), this edition was migrated to run continuously on a **Linux VPS** behind **Nginx** and **PM2**:
- Replaced serverless routing (`vercel.json`) with a persistent Express server (`server.js`).
- Replaced external cloud KV with an embedded zero-dependency SQLite KV store (`api/local-kv.js` using Node's native `node:sqlite`), removing external Redis/KV latency and hosting limits.
- Replaced Vercel Cron limits with an in-process 60-second background queue processor for scheduled clan quest purchases.

---

## Getting Started

### Prerequisites
- **Node.js v22.5+** (required for built-in `node:sqlite` module)
- A Wolvesville Bot API Key (entered directly in the dashboard UI at runtime)

### Installation & Run
```bash
git clone https://github.com/pingggch/wolvesville-api-vps.git
cd wolvesville-api-vps
npm install
cp .env.example .env
npm start
```

The server listens on `http://0.0.0.0:3001` by default (configurable via `PORT`).

### Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Port the Express server listens on |
