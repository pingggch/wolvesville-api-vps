const express = require('express');
const path = require('path');
const cors = require('cors');
const handler = require('./api/index.js');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Route /api and /api/* through handler
app.all('/api', (req, res) => handler(req, res));
app.all('/api/*', (req, res) => handler(req, res));

// Serve static frontend files with no-cache headers to prevent stale browser cache
app.use(express.static(path.join(__dirname), {
    etag: false,
    maxAge: 0,
    setHeaders: (res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
    }
}));

// Fallback to index.html for SPA if requested
app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`[✓] Wolvesville API Web Server running at http://0.0.0.0:${PORT}`);
    
    // รันเช็กคิวทันทีตอนเปิดเซิร์ฟเวอร์ และวนเช็กทุกๆ 60 วินาที
    runBackgroundQueueProcessor();
    setInterval(runBackgroundQueueProcessor, 60 * 1000);
});

// Background Cron: ตรวจสอบและประมวลผลคิวซื้อเควสอัตโนมัติทุก 60 วินาที
async function runBackgroundQueueProcessor() {
    try {
        const mockReq = {
            method: 'GET',
            query: { endpoint: '/api/cron/process-queue' },
            url: '/api/cron/process-queue'
        };
        const mockRes = {
            setHeader: () => {},
            status: () => mockRes,
            json: (data) => {
                if (data && data.processed > 0) {
                    console.log(`[Queue Cron] ประมวลผลซื้อเควสสำเร็จ ${data.processed} รายการ!`);
                }
            },
            send: () => {},
            end: () => {}
        };
        await handler(mockReq, mockRes);
    } catch (err) {
        console.error('[Queue Cron] Error processing queue:', err.message);
    }
}
