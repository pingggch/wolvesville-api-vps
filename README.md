# WAPI — Wolvesville API Dashboard (VPS Edition)

<p align="left">
  <a href="#-english">English</a> •
  <a href="#-ภาษาไทย">ภาษาไทย</a>
</p>

- **Live Demo:** [https://wapi.pingkung.xyz](https://wapi.pingkung.xyz)
- **Original Vercel Version:** [pingggch/wolvesville-api-web-page](https://github.com/pingggch/wolvesville-api-web-page)

<!-- TODO: Add screenshots -->

---

## 🇬🇧 English

A full-stack web dashboard and API proxy for the **Wolvesville** game API, featuring player profile search, clan management & automated quest queue scheduling, ranked leaderboards, Battle Pass tracking, shop offers, a role/item encyclopedia, and live request analytics.

### Key Features

- **API Proxy & Request Analytics (`/api/*`)** — Express backend proxying authenticated Wolvesville Bot API requests (`api.wolvesville.com`), tracking request metrics across minute, hourly, daily, monthly, and yearly ranges.
- **Player Profile Lookup** — Search players by username to view full-body avatar, level, online status, rose counts, win-rate breakdown (Village / Werewolf / Voting), Ranked stats, and role cards.
- **Clan Management & Automated Quest Queue** — Inspect clan details, members, ledger/donations, votes, and schedule clan quests with a server-side background cron runner (executes every 60 seconds).
- **Ranked Hub & Highscores** — View current ranked season standings and global leaderboards.
- **Battle Pass & Active Shop** — Browse active Battle Pass seasons, challenges, rewards, and current in-game shop offers.
- **Wiki / Encyclopedia** — Searchable catalog of Wolvesville roles, avatar items, and game assets.
- **Theme Support** — System, Light, and Dark themes persisted client-side.

### Tech Stack & VPS Deployment Note

- **Backend:** Node.js (built-in `node:sqlite`), Express 4 (`server.js`), CORS, `node-fetch`
- **Frontend:** Vanilla HTML5, CSS3 (`app.css`, `styles.css`), Vanilla JavaScript (`script.js`, `features-v2.js`)
- **Storage:** Local SQLite key-value store (`api/local-kv.js` → `data/kv.db`) with TTL support

#### Migration from Vercel to Linux VPS
Originally built for Vercel Serverless Functions + Upstash/Vercel KV ([wolvesville-api-web-page](https://github.com/pingggch/wolvesville-api-web-page)), this edition was migrated to run continuously on a **Linux VPS** behind **Nginx** and **PM2**:
- Replaced serverless routing (`vercel.json`) with a persistent Express server (`server.js`).
- Replaced external cloud KV with an embedded zero-dependency SQLite KV store (`api/local-kv.js` using Node's native `node:sqlite`), removing external Redis/KV latency and hosting limits.
- Replaced Vercel Cron limits with an in-process 60-second background queue processor for scheduled clan quest purchases.

### Getting Started

#### Prerequisites
- **Node.js v22.5+** (required for built-in `node:sqlite` module)
- A Wolvesville Bot API Key (entered directly in the dashboard UI at runtime)

#### Installation & Run
```bash
git clone https://github.com/pingggch/wolvesville-api-vps.git
cd wolvesville-api-vps
npm install
cp .env.example .env
npm start
```

The server listens on `http://0.0.0.0:3001` by default (configurable via `PORT`).

#### Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3001` | Port the Express server listens on |

---

## 🇹🇭 ภาษาไทย

เว็บแดชบอร์ดและ API Proxy แบบ Full-stack สำหรับ **Wolvesville API** รองรับการค้นหาโปรไฟล์ผู้เล่น, จัดการแคลนและตั้งคิวซื้อเควสอัตโนมัติ, ดูอันดับ Ranked, ติดตาม Battle Pass, ร้านค้าในเกม, สารานุกรมบทบาท/ไอเทม และกราฟสถิติการใช้งาน API แบบเรียลไทม์

### ฟีเจอร์หลัก

- **API Proxy & กราฟสถิติการใช้งาน (`/api/*`)** — Backend ด้วย Express สำหรับส่งคำขอไปยัง Wolvesville Bot API (`api.wolvesville.com`) พร้อมเก็บและแสดงสถิติย้อนหลังแบบรายนาที ชั่วโมง วัน เดือน และปี
- **ค้นหาโปรไฟล์ผู้เล่น** — ค้นหาด้วยชื่อผู้เล่นเพื่อดูรูปอวาตาร์เต็มตัว เลเวล สถานะออนไลน์ จำนวนกุหลาบ อัตราชนะแยกตามทีม (ชาวบ้าน / หมาป่า / โหวต) สถิติ Ranked และการ์ดบทบาท
- **จัดการแคลน & ระบบตั้งคิวซื้อเควสอัตโนมัติ** — ดูข้อมูลแคลน สมาชิก ประวัติบริจาค ผลโหวต และตั้งเวลาซื้อเควสแคลนล่วงหน้าโดยมี Background Cron ฝั่งเซิร์ฟเวอร์ทำงานทุก 60 วินาที
- **อันดับ Ranked & Highscores** — ดูข้อมูลซีซัน Ranked ปัจจุบันและกระดานผู้นำระดับโลก
- **Battle Pass & ร้านค้า** — ดูข้อมูล Battle Pass ประจำซีซัน ภารกิจ รางวัล และไอเทมในร้านค้าที่เปิดขายอยู่
- **สารานุกรม (Wiki)** — ค้นหาข้อมูลบทบาท ไอเทมแต่งตัว และทรัพยากรในเกม
- **รองรับ 3 ธีม** — ระบบ (System), สว่าง (Light) และมืด (Dark)

### เทคโนโลยีที่ใช้ & การย้ายขึ้น VPS

- **Backend:** Node.js (ใช้ `node:sqlite` ในตัว), Express 4 (`server.js`), CORS, `node-fetch`
- **Frontend:** Vanilla HTML5, CSS3 (`app.css`, `styles.css`), Vanilla JavaScript (`script.js`, `features-v2.js`)
- **Database:** Local SQLite Key-Value Store (`api/local-kv.js` → `data/kv.db`) รองรับ TTL

#### การย้ายจาก Vercel มาบน Linux VPS
เดิมโปรเจกต์นี้พัฒนาบน Vercel Serverless Functions + Vercel KV ([wolvesville-api-web-page](https://github.com/pingggch/wolvesville-api-web-page)) และถูกย้ายมารันแบบถาวรบน **Linux VPS** ผ่าน **Nginx** และ **PM2**:
- เปลี่ยนจาก Serverless (`vercel.json`) เป็น Express Server (`server.js`)
- เปลี่ยนจาก Cloud KV เป็น SQLite KV Store ในเครื่อง (`api/local-kv.js` ผ่าน `node:sqlite`) เพื่อลดความหน่วงและไม่ติดข้อจำกัดโควตาภายนอก
- เปลี่ยนจากข้อจำกัด Vercel Cron เป็น Background Queue Processor ที่รันในโปรเซสทุก 60 วินาที

### วิธีติดตั้งและรันใช้งาน

#### สิ่งที่ต้องมี
- **Node.js v22.5+** (จำเป็นสำหรับโมดูล `node:sqlite`)
- Wolvesville Bot API Key (กรอกผ่านหน้าเว็บแดชบอร์ดตอนใช้งานจริง)

#### ขั้นตอนการรัน
```bash
git clone https://github.com/pingggch/wolvesville-api-vps.git
cd wolvesville-api-vps
npm install
cp .env.example .env
npm start
```

เซิร์ฟเวอร์จะรันที่ `http://0.0.0.0:3001` (เปลี่ยนพอร์ตได้ผ่านตัวแปร `PORT`)

#### ตัวแปรสภาพแวดล้อม (Environment Variables)

| ตัวแปร | ค่าเริ่มต้น | คำอธิบาย |
|---|---|---|
| `PORT` | `3001` | พอร์ตที่ Express Server ใช้เปิดรับการเชื่อมต่อ |
