/* ==========================================================================
   WOLVESVILLE API DASHBOARD — v2.0.0 MODULES
   1. Theme Engine (System default / Light / Dark)
   2. Ranked & Highscores Hub (/ranked/season, /ranked/leaderboard, /players/highscores)
   3. Battle Pass Hub (/battlePass/season, /battlePass/challenges, /battlePass/shop)
   4. Shop & Events Hub (/shop/activeOffers, /items/bundles, /events)
   ========================================================================== */

(function () {
    const APP_VERSION = 'v3.0.9';
    const THEME_STORAGE_KEY = 'wolvesville_theme';

    // ======================================================================
    // 1. THEME ENGINE (Default = System)
    // ======================================================================
    const mediaDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    function resolveTheme(pref) {
        if (pref === 'dark') return 'dark';
        if (pref === 'light') return 'light';
        return mediaDark && mediaDark.matches ? 'dark' : 'light';
    }

    function applyTheme(pref, persist = true) {
        const validPref = ['system', 'light', 'dark'].includes(pref) ? pref : 'system';
        if (persist) {
            try { localStorage.setItem(THEME_STORAGE_KEY, validPref); } catch (e) {}
        }
        const resolved = resolveTheme(validPref);
        document.documentElement.setAttribute('data-theme', resolved);
        document.documentElement.setAttribute('data-theme-pref', validPref);

        const meta = document.getElementById('meta-theme-color');
        if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0b1120' : '#f8fafc');

        document.querySelectorAll('[data-theme-set]').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-theme-set') === validPref);
        });

        // Update Chart.js colors live if rendered
        if (typeof apiChartInstance !== 'undefined' && apiChartInstance) {
            const isDark = resolved === 'dark';
            const gridColor = isDark ? 'rgba(148, 163, 184, 0.14)' : '#f1f5f9';
            const tickColor = isDark ? '#94a3b8' : '#64748b';
            if (apiChartInstance.options?.scales?.y) {
                apiChartInstance.options.scales.y.grid.color = gridColor;
                apiChartInstance.options.scales.y.ticks.color = tickColor;
            }
            if (apiChartInstance.options?.scales?.x) {
                apiChartInstance.options.scales.x.ticks.color = tickColor;
            }
            apiChartInstance.update('none');
        }
    }

    window.WapiTheme = {
        getPref: () => {
            try { return localStorage.getItem(THEME_STORAGE_KEY) || 'system'; } catch { return 'system'; }
        },
        getResolved: () => document.documentElement.getAttribute('data-theme') || 'light',
        set: (pref) => applyTheme(pref, true)
    };

    if (mediaDark) {
        const onSystemChange = () => {
            if (window.WapiTheme.getPref() === 'system') applyTheme('system', false);
        };
        if (mediaDark.addEventListener) mediaDark.addEventListener('change', onSystemChange);
        else if (mediaDark.addListener) mediaDark.addListener(onSystemChange);
    }

    // ======================================================================
    // 2. HELPERS
    // ======================================================================
    async function fetchWovApi(endpoint, { withLocale = false } = {}) {
        const key = localStorage.getItem('wolvesville_api_key');
        if (!key) return { error: true, needKey: true, message: 'กรุณาตั้งค่า Wolvesville API Key ในหน้า "การตั้งค่า" ก่อนใช้งาน' };

        let finalEndpoint = endpoint;
        if (withLocale && !finalEndpoint.includes('locale=')) {
            finalEndpoint += (finalEndpoint.includes('?') ? '&' : '?') + 'locale=th';
        }

        try {
            const url = `${window.location.origin}/api/wolvesville?endpoint=${encodeURIComponent(finalEndpoint)}&apiKey=${encodeURIComponent(key)}&_t=${Date.now()}`;
            const res = await fetch(url);
            if (res.ok) {
                if (typeof sendIncrementSignal === 'function') sendIncrementSignal('requests');
                return await res.json();
            }
            let detail = `HTTP ${res.status}`;
            try {
                const errJson = await res.json();
                if (errJson && errJson.message) detail = errJson.message;
            } catch {}
            return { error: true, status: res.status, message: detail };
        } catch (e) {
            return { error: true, message: e.message };
        }
    }

    function escapeHtml(str) {
        return String(str ?? '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
    }

    function fmtDate(iso) {
        if (!iso) return '-';
        try {
            return new Date(iso).toLocaleString('th-TH', {
                year: 'numeric', month: 'short', day: 'numeric',
                hour: '2-digit', minute: '2-digit'
            });
        } catch {
            return iso;
        }
    }

    function fmtCountdown(endDateIso) {
        if (!endDateIso) return '';
        const diff = new Date(endDateIso).getTime() - Date.now();
        if (isNaN(diff)) return '';
        if (diff <= 0) return 'หมดเวลาแล้ว';
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        if (d > 0) return `เหลือ ${d} วัน ${h} ชม.`;
        return `เหลือ ${h} ชม. ${m} นาที`;
    }

    function renderErrorBox(err) {
        const goSettings = err.needKey
            ? `<div style="margin-top:12px;"><button class="v2-btn-accent" onclick="document.querySelector('.nav-link[data-page=\\'settings\\']')?.click()"><span class="material-icons">vpn_key</span> ไปหน้าตั้งค่า API Key</button></div>`
            : '';
        return `
            <div class="v2-card" style="text-align:center; padding:36px 20px;">
                <span class="material-icons" style="font-size:44px; color:#f59e0b; margin-bottom:8px;">${err.needKey ? 'vpn_key' : 'error_outline'}</span>
                <div style="font-weight:600; font-size:1rem; margin-bottom:4px;">ไม่สามารถดึงข้อมูลได้</div>
                <div class="v2-muted">${escapeHtml(err.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อ Wolvesville API')}</div>
                ${goSettings}
            </div>
        `;
    }

    window.openImageViewer = function (url) {
        if (!url) return;
        const modal = document.getElementById('image-viewer-modal');
        const img = document.getElementById('image-viewer-img');
        if (img && modal) {
            img.src = url;
            modal.style.display = 'flex';
        }
    };

    window.jumpToPlayer = function (username) {
        if (!username) return;
        const input = document.getElementById('username-input');
        const nav = document.querySelector('.nav-link[data-page="player-search"]');
        if (nav) nav.click();
        if (input) {
            input.value = username;
            if (typeof searchAndDisplayPlayer === 'function') searchAndDisplayPlayer();
        }
    };

    // ======================================================================
    // 3. RANKED & HIGHSCORES HUB
    // ======================================================================
    const rankedState = {
        activeTab: 'ranked',
        language: '',
        highscorePeriod: 'allTime',
        seasonCache: null,
        lbCache: {},
        highscoresCache: null
    };

    async function initRankedHub(force = false) {
        const container = document.getElementById('ranked-hub-container');
        if (!container) return;

        if (force) {
            rankedState.seasonCache = null;
            rankedState.lbCache = {};
            rankedState.highscoresCache = null;
        }

        if (rankedState.activeTab === 'ranked') {
            await renderRankedTab(container);
        } else {
            await renderHighscoresTab(container);
        }
    }

    async function renderRankedTab(container) {
        const langKey = rankedState.language || 'global';
        if (!rankedState.seasonCache || !rankedState.lbCache[langKey]) {
            container.innerHTML = `<div class="v2-loading-box"><span class="material-icons loading-spinner">sync</span><div>กำลังโหลดข้อมูล Ranked Season & Leaderboard...</div></div>`;
        }

        const lbEndpoint = rankedState.language
            ? `/ranked/leaderboard?language=${encodeURIComponent(rankedState.language)}`
            : '/ranked/leaderboard';

        const [seasonRes, lbRes] = await Promise.all([
            rankedState.seasonCache ? Promise.resolve(rankedState.seasonCache) : fetchWovApi('/ranked/season'),
            rankedState.lbCache[langKey] ? Promise.resolve(rankedState.lbCache[langKey]) : fetchWovApi(lbEndpoint)
        ]);

        if (seasonRes.error && lbRes.error) {
            container.innerHTML = renderErrorBox(seasonRes);
            return;
        }
        if (!seasonRes.error) rankedState.seasonCache = seasonRes;
        if (!lbRes.error) rankedState.lbCache[langKey] = lbRes;

        const season = rankedState.seasonCache || {};
        const lb = rankedState.lbCache[langKey] || {};
        const rows = lb.ranksTop || [];

        const langs = [
            { code: '', label: '🌐 Global (Top 100)' },
            { code: 'th', label: '🇹🇭 ไทย (TH)' },
            { code: 'en', label: '🇺🇸 English (EN)' },
            { code: 'de', label: '🇩🇪 Deutsch' },
            { code: 'fr', label: '🇫🇷 Français' },
            { code: 'es', label: '🇪🇸 Español' },
            { code: 'pt', label: '🇧🇷 Português' }
        ];

        const seasonHtml = season.season ? `
            <div class="v2-season-banner">
                <div>
                    <div class="v2-head-badge" style="display:inline-block; margin-bottom:6px;">ACTIVE RANKED SEASON</div>
                    <h3 style="margin:0; font-size:1.35rem;">Ranked Season #${season.season}</h3>
                    <div class="v2-muted">ค่าเข้าเล่น ${season.goldPricePerGame ?? 0} Gold • Skill เริ่มต้น ${season.startSkillDefault ?? '-'}</div>
                </div>
                <div class="v2-season-stats">
                    <div class="v2-mini-stat"><span>ชนะทีมชาวบ้าน</span><strong>+${season.goldPrizeWinAsVillage ?? 0} 🪙</strong></div>
                    <div class="v2-mini-stat"><span>ชนะทีมหมาป่า</span><strong>+${season.goldPrizeWinAsWerewolf ?? 0} 🪙</strong></div>
                    <div class="v2-mini-stat"><span>ชนะทีมโหวต</span><strong>+${season.goldPrizeWinAsVoting ?? 0} 🪙</strong></div>
                    <div class="v2-mini-stat"><span>ชนะทีมเดี่ยว</span><strong>+${season.goldPrizeWinAsSolo ?? 0} 🪙</strong></div>
                </div>
            </div>
        ` : '';

        const tableRows = rows.length > 0 ? rows.map((p, idx) => {
            const rank = idx + 1;
            const rankCls = rank === 1 ? 'v2-rank-1' : rank === 2 ? 'v2-rank-2' : rank === 3 ? 'v2-rank-3' : '';
            return `
                <tr>
                    <td style="width:70px;"><span class="v2-rank-badge ${rankCls}">#${rank}</span></td>
                    <td>
                        <button type="button" class="v2-player-link" onclick="window.jumpToPlayer('${escapeHtml(p.username).replace(/'/g, "\\'")}')">
                            ${escapeHtml(p.username)}
                            <span class="material-icons" style="font-size:15px; opacity:0.6;">open_in_new</span>
                        </button>
                    </td>
                    <td style="text-align:right; font-weight:700; font-family:monospace;">${Number(p.skill || 0).toLocaleString()} SP</td>
                </tr>
            `;
        }).join('') : `<tr><td colspan="3" style="text-align:center; padding:30px;" class="v2-muted">ไม่พบข้อมูลอันดับในโซนภาษานี้</td></tr>`;

        const podiumHtml = rows.length >= 3 ? `
            <div class="gg-podium">
                ${[0, 1, 2].map(i => {
                    const p = rows[i];
                    const medals = ['🥇 #1', '🥈 #2', '🥉 #3'];
                    return `
                        <div class="gg-podium-card gg-podium-${i + 1}" onclick="window.jumpToPlayer('${escapeHtml(p.username).replace(/'/g, "\\'")}')">
                            <div class="gg-podium-rank">${medals[i]}</div>
                            <div class="gg-podium-name">${escapeHtml(p.username)}</div>
                            <div class="gg-podium-score">${Number(p.skill || 0).toLocaleString()} SP</div>
                        </div>
                    `;
                }).join('')}
            </div>
        ` : '';

        container.innerHTML = `
            ${seasonHtml}
            <div class="v2-toolbar">
                <div class="v2-pill-group">
                    ${langs.map(l => `<button type="button" class="v2-pill ${rankedState.language === l.code ? 'active' : ''}" data-rlang="${l.code}">${l.label}</button>`).join('')}
                </div>
                <span class="v2-muted" style="font-size:0.82rem;">คลิกชื่อผู้เล่นเพื่อดูโปรไฟล์ทันที</span>
            </div>
            ${podiumHtml}
            <div class="v2-lb-table-wrap">
                <table class="v2-lb-table">
                    <thead>
                        <tr>
                            <th>อันดับ</th>
                            <th>ผู้เล่น</th>
                            <th style="text-align:right;">คะแนน Skill</th>
                        </tr>
                    </thead>
                    <tbody>${tableRows}</tbody>
                </table>
            </div>
        `;

        container.querySelectorAll('[data-rlang]').forEach(btn => {
            btn.addEventListener('click', () => {
                rankedState.language = btn.getAttribute('data-rlang') || '';
                renderRankedTab(container);
            });
        });
    }

    async function renderHighscoresTab(container) {
        if (!rankedState.highscoresCache) {
            container.innerHTML = `<div class="v2-loading-box"><span class="material-icons loading-spinner">sync</span><div>กำลังโหลดอันดับ XP สูงสุด...</div></div>`;
            const res = await fetchWovApi('/players/highscores');
            if (res.error) {
                container.innerHTML = renderErrorBox(res);
                return;
            }
            rankedState.highscoresCache = res;
        }

        const periods = [
            { key: 'allTime', label: '🏆 ตลอดกาล (All-Time)' },
            { key: 'monthly', label: '📅 รายเดือน (Monthly)' },
            { key: 'weekly', label: '📆 รายสัปดาห์ (Weekly)' },
            { key: 'daily', label: '⚡ รายวัน (Daily)' }
        ];

        const list = rankedState.highscoresCache[rankedState.highscorePeriod] || [];
        const rowsHtml = list.length > 0 ? list.map((p, idx) => {
            const rank = idx + 1;
            const rankCls = rank === 1 ? 'v2-rank-1' : rank === 2 ? 'v2-rank-2' : rank === 3 ? 'v2-rank-3' : '';
            let deltaHtml = '<span class="v2-delta-same">—</span>';
            if (typeof p.oldRank === 'number' && p.oldRank >= 0) {
                const oldR = p.oldRank + 1;
                const diff = oldR - rank;
                if (diff > 0) deltaHtml = `<span class="v2-delta-up">▲ ${diff}</span>`;
                else if (diff < 0) deltaHtml = `<span class="v2-delta-down">▼ ${Math.abs(diff)}</span>`;
            }
            return `
                <tr>
                    <td style="width:70px;"><span class="v2-rank-badge ${rankCls}">#${rank}</span></td>
                    <td style="width:75px;">${deltaHtml}</td>
                    <td>
                        <button type="button" class="v2-player-link" onclick="window.jumpToPlayer('${escapeHtml(p.username).replace(/'/g, "\\'")}')">
                            ${escapeHtml(p.username)}
                            <span class="material-icons" style="font-size:15px; opacity:0.6;">open_in_new</span>
                        </button>
                    </td>
                    <td style="text-align:right; font-weight:700; font-family:monospace;">${Number(p.xp || 0).toLocaleString()} XP</td>
                </tr>
            `;
        }).join('') : `<tr><td colspan="4" style="text-align:center; padding:30px;" class="v2-muted">ไม่มีข้อมูลอันดับ</td></tr>`;

        container.innerHTML = `
            <div class="v2-toolbar">
                <div class="v2-pill-group">
                    ${periods.map(p => `<button type="button" class="v2-pill ${rankedState.highscorePeriod === p.key ? 'active' : ''}" data-hs="${p.key}">${p.label}</button>`).join('')}
                </div>
                <span class="v2-muted" style="font-size:0.82rem;">Top ${list.length} ผู้เล่น XP สูงสุด</span>
            </div>
            <div class="v2-lb-table-wrap">
                <table class="v2-lb-table">
                    <thead>
                        <tr>
                            <th>อันดับ</th>
                            <th>เปลี่ยนแปลง</th>
                            <th>ผู้เล่น</th>
                            <th style="text-align:right;">XP</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        `;

        container.querySelectorAll('[data-hs]').forEach(btn => {
            btn.addEventListener('click', () => {
                rankedState.highscorePeriod = btn.getAttribute('data-hs');
                renderHighscoresTab(container);
            });
        });
    }

    window.refreshRankedHub = () => initRankedHub(true);

    // ======================================================================
    // 4. BATTLE PASS HUB
    // ======================================================================
    const bpState = {
        activeTab: 'season',
        seasonCache: null,
        challengesCache: null,
        shopCache: null
    };

    const BP_REWARD_LABELS = {
        AVATAR_ITEM: { name: 'ไอเทมตัวละคร', icon: 'checkroom' },
        GOLD: { name: 'เหรียญทอง (Gold)', icon: 'monetization_on' },
        GEM: { name: 'เพชร (Gems)', icon: 'diamond' },
        BATTLE_PASS_COIN: { name: 'เหรียญ BP', icon: 'toll' },
        TALISMAN: { name: 'เครื่องราง', icon: 'auto_fix_high' },
        LOOT_BOX: { name: 'กล่องสุ่ม (Loot Box)', icon: 'inventory_2' },
        CARD_LOOT_BOX: { name: 'กล่องการ์ดบทบาท', icon: 'style' },
        ROSE_PACKAGE: { name: 'แพ็กกุหลาบ', icon: 'local_florist' },
        EMOJI: { name: 'อีโมจิ', icon: 'mood' },
        PROFILE_ICON: { name: 'ไอคอนโปรไฟล์', icon: 'account_circle' },
        LOADING_SCREEN: { name: 'หน้าจอโหลด', icon: 'wallpaper' },
        BACKGROUND: { name: 'พื้นหลังตัวละคร', icon: 'landscape' },
        ROLE_CARD: { name: 'การ์ดบทบาท', icon: 'badge' },
        ROLE_ICON: { name: 'ไอคอนบทบาท', icon: 'stars' },
        BODY_PAINT: { name: 'สีตัว (Body Paint)', icon: 'brush' },
        HONOR_BORDER: { name: 'กรอบเกียรติยศ', icon: 'crop_square' },
        ROLE_CARD_ABILITY_EXCHANGE_VOUCHER: { name: 'บัตรเปลี่ยนสกิลการ์ด', icon: 'swap_horiz' },
        DAILY_CHALLENGE_SHUFFLE_VOUCHER: { name: 'บัตรรีภารกิจ', icon: 'shuffle' }
    };

    function getBpRewardImg(r) {
        const itemId = r.avatarItemId || r.avatarItemIdMale || r.avatarItemIdFemale;
        if (itemId) {
            if (typeof avatarItemsCache !== 'undefined' && avatarItemsCache.has(itemId)) {
                const cached = avatarItemsCache.get(itemId);
                if (cached?.imageUrl) return cached.imageUrl;
            }
            return `https://cdn.wolvesville.com/avatarItems/png/256x/${itemId}.png`;
        }
        return null;
    }

    async function initBattlePass(force = false) {
        const container = document.getElementById('battle-pass-container');
        if (!container) return;

        if (force) {
            bpState.seasonCache = null;
            bpState.challengesCache = null;
            bpState.shopCache = null;
        }

        if (bpState.activeTab === 'season') await renderBpSeason(container);
        else if (bpState.activeTab === 'challenges') await renderBpChallenges(container);
        else await renderBpShop(container);
    }

    async function renderBpSeason(container) {
        if (!bpState.seasonCache) {
            container.innerHTML = `<div class="v2-loading-box"><span class="material-icons loading-spinner">sync</span><div>กำลังโหลดข้อมูล Battle Pass ซีซั่นปัจจุบัน...</div></div>`;
            const [res] = await Promise.all([
                fetchWovApi('/battlePass/season'),
                typeof fetchAndCacheAvatarItems === 'function' ? fetchAndCacheAvatarItems().catch(() => {}) : Promise.resolve()
            ]);
            if (res.error) {
                container.innerHTML = renderErrorBox(res);
                return;
            }
            bpState.seasonCache = res;
        }

        const bp = bpState.seasonCache;
        const endIso = bp.startTime && bp.durationInDays
            ? new Date(new Date(bp.startTime).getTime() + bp.durationInDays * 86400000).toISOString()
            : null;
        const rewards = bp.rewards || [];

        const cardsHtml = rewards.map((r, idx) => {
            const meta = BP_REWARD_LABELS[r.type] || { name: r.type, icon: 'card_giftcard' };
            const imgUrl = getBpRewardImg(r);
            const visual = imgUrl
                ? `<img class="v2-bp-img" src="${imgUrl}" loading="lazy" alt="${escapeHtml(meta.name)}" onerror="this.style.display='none'">`
                : `<div class="v2-bp-icon-fallback"><span class="material-icons" style="font-size:30px;">${meta.icon}</span></div>`;
            return `
                <div class="v2-bp-card ${r.free ? 'is-free' : 'is-gold'}">
                    <span class="v2-bp-tier">Lv.${idx + 1}</span>
                    <span class="v2-bp-tag ${r.free ? 'free' : 'gold'}">${r.free ? 'FREE' : 'PASS'}</span>
                    ${visual}
                    <div class="v2-bp-name">${escapeHtml(meta.name)}</div>
                    <div class="v2-bp-amount">×${Number(r.amount || 1).toLocaleString()}</div>
                </div>
            `;
        }).join('');

        container.innerHTML = `
            <div class="v2-season-banner">
                <div style="display:flex; align-items:center; gap:14px;">
                    ${bp.iconUrl ? `<img src="${bp.iconUrl}" style="width:64px; height:64px; object-fit:contain; border-radius:12px;" alt="BP Icon">` : ''}
                    <div>
                        <div class="v2-head-badge" style="display:inline-block; margin-bottom:5px;">BATTLE PASS SEASON #${bp.number}</div>
                        <h3 style="margin:0; font-size:1.3rem;">ซีซั่นที่ ${bp.number} ${endIso ? `(${fmtCountdown(endIso)})` : ''}</h3>
                        <div class="v2-muted">เริ่ม: ${fmtDate(bp.startTime)} • ระยะเวลา ${bp.durationInDays} วัน</div>
                    </div>
                </div>
                <div class="v2-season-stats">
                    <div class="v2-mini-stat"><span>ราคา Pass</span><strong>${Number(bp.goldPrice || 0).toLocaleString()} 🪙</strong></div>
                    <div class="v2-mini-stat"><span>XP ต่อขั้น</span><strong>${Number(bp.xpPerReward || 0).toLocaleString()} XP</strong></div>
                    <div class="v2-mini-stat"><span>จำนวนรางวัล</span><strong>${rewards.length} ขั้น</strong></div>
                </div>
            </div>
            <div class="v2-grid-rewards">${cardsHtml}</div>
        `;
    }

    async function renderBpChallenges(container) {
        if (!bpState.challengesCache) {
            container.innerHTML = `<div class="v2-loading-box"><span class="material-icons loading-spinner">sync</span><div>กำลังโหลดภารกิจ Battle Pass...</div></div>`;
            const res = await fetchWovApi('/battlePass/challenges', { withLocale: true });
            if (res.error) {
                container.innerHTML = renderErrorBox(res);
                return;
            }
            bpState.challengesCache = Array.isArray(res) ? res : [];
        }

        const list = bpState.challengesCache;
        if (list.length === 0) {
            container.innerHTML = `<div class="v2-card" style="text-align:center; padding:40px;" class="v2-muted">ยังไม่มีภารกิจ Battle Pass ในช่วงนี้</div>`;
            return;
        }

        container.innerHTML = `
            <div class="v2-grid-2">
                ${list.map(ch => {
                    const endIso = ch.startTime && ch.durationInDays
                        ? new Date(new Date(ch.startTime).getTime() + ch.durationInDays * 86400000).toISOString()
                        : null;
                    return `
                        <div class="v2-challenge-card">
                            ${ch.iconUrl ? `<img src="${ch.iconUrl}" loading="lazy" alt="Challenge">` : `<div class="v2-bp-icon-fallback" style="margin:0;"><span class="material-icons">task_alt</span></div>`}
                            <div style="flex:1; min-width:0;">
                                <div style="font-weight:600; color:var(--text-main); margin-bottom:4px;">${escapeHtml(ch.description || 'ภารกิจ Battle Pass')}</div>
                                <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:6px;">
                                    <span class="v2-chip">🎯 เป้าหมาย: ${Number(ch.target || 0).toLocaleString()}</span>
                                    ${ch.rewardInGold ? `<span class="v2-chip">🪙 +${Number(ch.rewardInGold).toLocaleString()} Gold</span>` : ''}
                                    ${endIso ? `<span class="v2-chip">⏳ ${fmtCountdown(endIso)}</span>` : ''}
                                </div>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    async function renderBpShop(container) {
        if (!bpState.shopCache) {
            container.innerHTML = `<div class="v2-loading-box"><span class="material-icons loading-spinner">sync</span><div>กำลังโหลดร้านค้าเหรียญ BP...</div></div>`;
            const res = await fetchWovApi('/battlePass/shop');
            if (res.error) {
                container.innerHTML = renderErrorBox(res);
                return;
            }
            bpState.shopCache = res;
        }

        const shop = bpState.shopCache;
        const items = shop.rewards || [];
        if (items.length === 0) {
            container.innerHTML = `<div class="v2-card" style="text-align:center; padding:40px;" class="v2-muted">ไม่มีสินค้าในร้านค้าเหรียญ BP ขณะนี้</div>`;
            return;
        }

        container.innerHTML = `
            <div class="v2-grid-rewards">
                ${items.map(item => {
                    const meta = BP_REWARD_LABELS[item.type] || { name: item.type, icon: 'local_mall' };
                    const imgUrl = getBpRewardImg(item);
                    const visual = imgUrl
                        ? `<img class="v2-bp-img" src="${imgUrl}" loading="lazy" alt="${escapeHtml(meta.name)}" onerror="this.style.display='none'">`
                        : `<div class="v2-bp-icon-fallback"><span class="material-icons" style="font-size:30px;">${meta.icon}</span></div>`;
                    return `
                        <div class="v2-bp-card">
                            <span class="v2-bp-tier">Block ${item.startBlock ?? 1}</span>
                            <span class="v2-bp-tag gold">${Number(item.costInBattlePassCoins || 0)} BP</span>
                            ${visual}
                            <div class="v2-bp-name">${escapeHtml(meta.name)}</div>
                            <div class="v2-bp-amount">×${Number(item.amount || 1).toLocaleString()}</div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    window.refreshBattlePass = () => initBattlePass(true);

    // ======================================================================
    // 5. SHOP HUB (/shop/activeOffers + Item/Set/Collection/Role enrichment)
    // ======================================================================
    const shopState = {
        offersCache: null,
        catalog: {
            setsMap: null,
            collectionsMap: null,
            itemsMap: null,
            advCardsMap: null,
            rolesMap: null
        }
    };

    const ITEM_TYPE_TH = {
        HAT: 'หมวก',
        HAIR: 'ทรงผม',
        SHIRT: 'เสื้อ',
        LEGS: 'กางเกง/กระโปรง',
        GLASSES: 'แว่นตา',
        MASK: 'หน้ากาก',
        BACK: 'ของติดหลัง',
        FRONT: 'ของถือ/ด้านหน้า',
        EYES: 'ดวงตา',
        MOUTH: 'ปาก',
        BADGE: 'เข็มกลัด',
        GRAVESTONE: 'ป้ายหลุมศพ'
    };

    async function ensureShopCatalogs(offers) {
        const needsSets = offers.some(o => (o.avatarItemSetIds && o.avatarItemSetIds.length > 0) || o.advancedRoleCardOfferId);
        const needsCollections = offers.some(o => !!o.avatarItemsCollectionId);
        const needsAdvCards = offers.some(o => !!o.advancedRoleCardOfferId);
        const needsItems = needsSets || needsCollections;
        const needsRoles = needsAdvCards;

        const tasks = [];
        if (needsSets && !shopState.catalog.setsMap) {
            tasks.push(fetchWovApi('/items/avatarItemSets').then(res => {
                const map = new Map();
                if (Array.isArray(res)) res.forEach(s => s?.id && map.set(s.id, s));
                shopState.catalog.setsMap = map;
            }));
        }
        if (needsCollections && !shopState.catalog.collectionsMap) {
            tasks.push(fetchWovApi('/items/avatarItemCollections').then(res => {
                const map = new Map();
                if (Array.isArray(res)) res.forEach(c => c?.id && map.set(c.id, c));
                shopState.catalog.collectionsMap = map;
            }));
        }
        if (needsItems && !shopState.catalog.itemsMap) {
            tasks.push(fetchWovApi('/items/avatarItems').then(res => {
                const map = new Map();
                if (Array.isArray(res)) res.forEach(it => it?.id && map.set(it.id, it));
                shopState.catalog.itemsMap = map;
            }));
        }
        if (needsAdvCards && !shopState.catalog.advCardsMap) {
            tasks.push(fetchWovApi('/items/advancedRoleCardOffers').then(res => {
                const map = new Map();
                if (Array.isArray(res)) res.forEach(c => c?.id && map.set(c.id, c));
                shopState.catalog.advCardsMap = map;
            }));
        }
        if (needsRoles && !shopState.catalog.rolesMap) {
            tasks.push(fetchWovApi('/roles', { withLocale: true }).then(res => {
                const map = new Map();
                if (res && Array.isArray(res.roles)) res.roles.forEach(r => r?.id && map.set(r.id, r));
                shopState.catalog.rolesMap = map;
            }));
        }

        if (tasks.length > 0) await Promise.all(tasks);
    }

    function resolveOfferDetails(offer) {
        const { setsMap, collectionsMap, itemsMap, advCardsMap, rolesMap } = shopState.catalog;
        let title = String(offer.type || 'OFFER').replace(/_/g, ' ');
        const thumbs = [];
        let extraCount = 0;
        const metaChips = [];
        let roleInfo = null;
        const resolvedSets = [];
        let resolvedCollection = null;
        let resolvedAdvCard = null;

        if (offer.avatarItemSetIds && offer.avatarItemSetIds.length > 0) {
            offer.avatarItemSetIds.forEach(sid => {
                const setObj = setsMap?.get(sid);
                if (setObj) resolvedSets.push(setObj);
            });

            if (offer.avatarItemSetIds.length > 1) {
                metaChips.push(`👗 ${offer.avatarItemSetIds.length} ชุดเซ็ต`);
                const previewSets = resolvedSets.slice(0, 6);
                previewSets.forEach(s => {
                    if (s.promoImageUrl) thumbs.push({ url: s.promoImageUrl, label: 'ชุดเซ็ต' });
                });
                extraCount = Math.max(0, resolvedSets.length - previewSets.length);
            } else if (resolvedSets.length === 1) {
                const s = resolvedSets[0];
                const itemIds = s.avatarItemIds || [];
                metaChips.push(`👕 ${itemIds.length} ชิ้น`);
                const previewItems = itemIds.slice(0, 6);
                previewItems.forEach(iid => {
                    const it = itemsMap?.get(iid);
                    if (it?.imageUrl) thumbs.push({ url: it.imageUrl, label: ITEM_TYPE_TH[it.type] || it.type });
                });
                extraCount = Math.max(0, itemIds.length - previewItems.length);
            }
        }

        if (offer.avatarItemsCollectionId) {
            resolvedCollection = collectionsMap?.get(offer.avatarItemsCollectionId) || null;
            if (resolvedCollection) {
                const itemIds = resolvedCollection.avatarItemIds || [];
                const bonusIds = resolvedCollection.bonusAvatarItemIds || [];
                metaChips.push(`🎒 ${itemIds.length} ไอเทม`);
                if (bonusIds.length > 0) metaChips.push(`🎁 โบนัส ${bonusIds.length} ชิ้น`);
                const allIds = [...itemIds, ...bonusIds];
                const previewIds = allIds.slice(0, 6);
                previewIds.forEach(iid => {
                    const it = itemsMap?.get(iid);
                    if (it?.imageUrl) thumbs.push({ url: it.imageUrl, label: ITEM_TYPE_TH[it.type] || it.type });
                });
                extraCount = Math.max(0, allIds.length - previewIds.length);
            }
        }

        if (offer.advancedRoleCardOfferId) {
            resolvedAdvCard = advCardsMap?.get(offer.advancedRoleCardOfferId) || null;
            if (resolvedAdvCard) {
                const role = rolesMap?.get(resolvedAdvCard.advancedRoleId) || null;
                const roleName = role?.name || String(resolvedAdvCard.advancedRoleId || '').replace(/_/g, ' ');
                title = `การ์ดขั้นสูง: ${roleName}`;
                roleInfo = {
                    name: roleName,
                    icon: role?.image?.url || '',
                    desc: role?.description || ''
                };
                if (resolvedAdvCard.abilityExchangeVoucherCount > 0) {
                    metaChips.push(`🎟️ ใบแลกสกิล ×${resolvedAdvCard.abilityExchangeVoucherCount}`);
                }
                if (resolvedAdvCard.talismanCount > 0) {
                    metaChips.push(`🔮 เครื่องราง ×${resolvedAdvCard.talismanCount}`);
                }
                if (resolvedAdvCard.loyaltyTokenCount > 0) {
                    metaChips.push(`🪙 เหรียญภักดี ×${resolvedAdvCard.loyaltyTokenCount}`);
                }
                if (resolvedAdvCard.avatarItemSetId) {
                    const advSet = setsMap?.get(resolvedAdvCard.avatarItemSetId);
                    if (advSet) {
                        resolvedSets.push(advSet);
                        const itemIds = advSet.avatarItemIds || [];
                        itemIds.slice(0, 5).forEach(iid => {
                            const it = itemsMap?.get(iid);
                            if (it?.imageUrl) thumbs.push({ url: it.imageUrl, label: ITEM_TYPE_TH[it.type] || it.type });
                        });
                        extraCount = Math.max(0, itemIds.length - 5);
                    }
                }
            }
        }

        return {
            title,
            thumbs,
            extraCount,
            metaChips,
            roleInfo,
            resolvedSets,
            resolvedCollection,
            resolvedAdvCard
        };
    }

    async function initShopEvents(force = false) {
        const container = document.getElementById('shop-events-container');
        if (!container) return;

        if (force) {
            shopState.offersCache = null;
        }

        await renderShopOffers(container);
    }

    async function renderShopOffers(container) {
        if (!shopState.offersCache) {
            container.innerHTML = `<div class="v2-loading-box"><span class="material-icons loading-spinner">sync</span><div>กำลังโหลดโปรโมชั่นร้านค้าและรูปไอเทม...</div></div>`;
            const res = await fetchWovApi('/shop/activeOffers');
            if (res.error) {
                container.innerHTML = renderErrorBox(res);
                return;
            }
            const list = Array.isArray(res) ? res : [];
            await ensureShopCatalogs(list);
            shopState.offersCache = list;
        }

        const list = shopState.offersCache;
        if (list.length === 0) {
            container.innerHTML = `<div class="v2-card v2-muted" style="text-align:center; padding:40px;">ไม่มีโปรโมชั่นร้านค้าที่เปิดขายอยู่ในขณะนี้</div>`;
            return;
        }

        container.innerHTML = `
            <div class="v2-grid-3">
                ${list.map((o, idx) => {
                    const d = resolveOfferDetails(o);
                    const img = o.promoImageUrl || o.iconUrl || '';
                    const hasDetail = d.resolvedSets.length > 0 || d.resolvedCollection || d.resolvedAdvCard;
                    return `
                        <div class="v2-promo-card">
                            <div class="v2-promo-media" onclick="window.openImageViewer('${escapeHtml(img)}')">
                                ${img ? `<img src="${img}" loading="lazy" alt="${escapeHtml(d.title)}">` : ''}
                                ${o.iconUrl && o.promoImageUrl ? `<img src="${o.iconUrl}" class="v2-shop-corner-icon" loading="lazy" alt="icon">` : ''}
                                ${o.costInGems ? `<span class="v2-promo-price">💎 ${Number(o.costInGems).toLocaleString()}</span>` : ''}
                            </div>
                            <div class="v2-promo-body">
                                <div class="v2-shop-title-row">
                                    ${d.roleInfo?.icon ? `<img src="${d.roleInfo.icon}" class="v2-shop-role-icon" loading="lazy" alt="">` : ''}
                                    <h4 class="v2-promo-title">${escapeHtml(d.title)}</h4>
                                </div>
                                ${d.thumbs.length > 0 ? `
                                    <div class="v2-shop-thumbs" ${hasDetail ? `onclick="window.openShopOfferDetail(${idx})"` : ''}>
                                        ${d.thumbs.map(t => `<img src="${t.url}" title="${escapeHtml(t.label)}" loading="lazy" alt="">`).join('')}
                                        ${d.extraCount > 0 ? `<span class="v2-shop-thumbs-more">+${d.extraCount}</span>` : ''}
                                    </div>
                                ` : ''}
                                <div class="v2-promo-meta">
                                    ${d.metaChips.map(c => `<span class="v2-chip">${c}</span>`).join('')}
                                    ${o.expireDate ? `<span class="v2-chip">⏳ ${fmtCountdown(o.expireDate)}</span>` : ''}
                                </div>
                                ${hasDetail ? `
                                    <button type="button" class="v2-shop-detail-btn" onclick="window.openShopOfferDetail(${idx})">
                                        <span class="material-icons">visibility</span> ดูไอเทมทั้งหมดในแพ็ก
                                    </button>
                                ` : ''}
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    window.openShopOfferDetail = (idx) => {
        const offer = shopState.offersCache?.[idx];
        if (!offer) return;
        const d = resolveOfferDetails(offer);
        const { itemsMap } = shopState.catalog;
        const bannerImg = offer.promoImageUrl || offer.iconUrl || '';

        const renderItemTiles = (itemIds) => {
            if (!itemIds || itemIds.length === 0) return '';
            return `
                <div class="v2-shop-modal-items">
                    ${itemIds.map(iid => {
                        const it = itemsMap?.get(iid);
                        const img = it?.imageUrl || `https://cdn.wolvesville.com/avatarItems/png/256x/${iid}.png`;
                        const typeLabel = ITEM_TYPE_TH[it?.type] || it?.type || 'ไอเทม';
                        const rarity = it?.rarity || '';
                        return `
                            <div class="v2-shop-modal-item" onclick="window.openImageViewer('${escapeHtml(img)}')">
                                <img src="${img}" loading="lazy" alt="${escapeHtml(typeLabel)}">
                                <span class="v2-shop-item-type">${escapeHtml(typeLabel)}</span>
                                ${rarity ? `<span class="v2-shop-item-rarity r-${rarity.toLowerCase()}">${rarity}</span>` : ''}
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        };

        let bodyHtml = `
            ${bannerImg ? `<img src="${bannerImg}" class="gg-qmodal-banner" onclick="window.openImageViewer('${escapeHtml(bannerImg)}')" style="cursor:pointer;">` : ''}
            <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:14px;">
                ${offer.costInGems ? `<span class="v2-chip" style="color:var(--gem); font-weight:800;">💎 ${Number(offer.costInGems).toLocaleString()} เพชร</span>` : ''}
                ${offer.expireDate ? `<span class="v2-chip">⏳ ${fmtCountdown(offer.expireDate)}</span>` : ''}
                ${offer.expireDate ? `<span class="v2-chip">หมดเขต ${fmtDate(offer.expireDate)}</span>` : ''}
            </div>
        `;

        if (d.roleInfo) {
            bodyHtml += `
                <div class="v2-shop-modal-role">
                    ${d.roleInfo.icon ? `<img src="${d.roleInfo.icon}" alt="">` : ''}
                    <div>
                        <strong>${escapeHtml(d.roleInfo.name)}</strong>
                        ${d.roleInfo.desc ? `<p>${escapeHtml(d.roleInfo.desc)}</p>` : ''}
                        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:6px;">
                            ${d.metaChips.map(c => `<span class="v2-chip">${c}</span>`).join('')}
                        </div>
                    </div>
                </div>
            `;
        }

        if (d.resolvedCollection) {
            const col = d.resolvedCollection;
            bodyHtml += `<h4 class="gg-qmodal-heading"><span class="material-icons">backpack</span> ไอเทมในคอลเลกชัน (${(col.avatarItemIds || []).length} ชิ้น)</h4>`;
            bodyHtml += renderItemTiles(col.avatarItemIds || []);
            if (col.bonusAvatarItemIds && col.bonusAvatarItemIds.length > 0) {
                bodyHtml += `<h4 class="gg-qmodal-heading" style="margin-top:14px;"><span class="material-icons">card_giftcard</span> โบนัสเพิ่มเติม (${col.bonusAvatarItemIds.length} ชิ้น)</h4>`;
                bodyHtml += renderItemTiles(col.bonusAvatarItemIds);
            }
        }

        if (d.resolvedSets.length > 0) {
            bodyHtml += `<h4 class="gg-qmodal-heading" style="margin-top:14px;"><span class="material-icons">checkroom</span> ชุดเซ็ตในแพ็ก (${d.resolvedSets.length} ชุด)</h4>`;
            bodyHtml += d.resolvedSets.map((s, sIdx) => `
                <div class="v2-shop-modal-set">
                    <div class="v2-shop-modal-set-head">
                        ${s.promoImageUrl ? `<img src="${s.promoImageUrl}" class="v2-shop-set-preview" onclick="window.openImageViewer('${escapeHtml(s.promoImageUrl)}')" alt="Set ${sIdx + 1}">` : ''}
                        <div class="v2-shop-set-meta">
                            <strong>ชุดที่ ${sIdx + 1}</strong>
                            <span>${(s.avatarItemIds || []).length} ชิ้น</span>
                        </div>
                    </div>
                    ${renderItemTiles(s.avatarItemIds || [])}
                </div>
            `).join('');
        }

        if (typeof showCustomInfoModal === 'function') {
            showCustomInfoModal(d.title, bodyHtml, true);
        }
    };

    window.refreshShopEvents = () => initShopEvents(true);

    // ======================================================================
    // 6. WIRE UP EVENTS ON DOMContentLoaded
    // ======================================================================
    document.addEventListener('DOMContentLoaded', () => {
        // Init theme buttons
        applyTheme(window.WapiTheme.getPref(), false);
        document.querySelectorAll('[data-theme-set]').forEach(btn => {
            btn.addEventListener('click', () => {
                applyTheme(btn.getAttribute('data-theme-set'), true);
            });
        });

        // Wiki dropdown toggle
        const wikiDrop = document.getElementById('wiki-dropdown');
        const wikiDropBtn = document.getElementById('wiki-dropdown-btn');
        if (wikiDrop && wikiDropBtn) {
            wikiDropBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                wikiDrop.classList.toggle('open');
            });
            document.addEventListener('click', (e) => {
                if (!wikiDrop.contains(e.target)) wikiDrop.classList.remove('open');
            });
        }

        // Mobile Drawer toggle
        const drawer = document.getElementById('mobile-drawer');
        const backdrop = document.getElementById('mobile-drawer-backdrop');
        const openDrawer = () => {
            if (drawer) drawer.classList.add('open');
            if (backdrop) backdrop.classList.add('open');
        };
        const closeDrawer = () => {
            if (drawer) drawer.classList.remove('open');
            if (backdrop) backdrop.classList.remove('open');
        };
        document.getElementById('mobile-drawer-open')?.addEventListener('click', openDrawer);
        document.getElementById('bottom-nav-more')?.addEventListener('click', openDrawer);
        document.getElementById('mobile-drawer-close')?.addEventListener('click', closeDrawer);
        backdrop?.addEventListener('click', closeDrawer);

        // Hero Omnibox Search (Player / Clan directly from Home Hero)
        let heroSearchMode = 'player';
        const heroInput = document.getElementById('hero-search-input');
        const heroSubmit = document.getElementById('hero-search-submit');
        document.querySelectorAll('#hero-search-modes [data-omnimode]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('#hero-search-modes [data-omnimode]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                heroSearchMode = btn.getAttribute('data-omnimode') || 'player';
                if (heroInput) {
                    heroInput.placeholder = heroSearchMode === 'clan'
                        ? 'พิมพ์ชื่อแคลน หรือ Clan ID แล้วกด Enter...'
                        : 'พิมพ์ชื่อผู้เล่น หรือ Player ID แล้วกด Enter...';
                }
            });
        });

        function runHeroSearch() {
            const q = (heroInput?.value || '').trim();
            if (!q) {
                heroInput?.focus();
                return;
            }
            if (heroSearchMode === 'clan') {
                document.querySelector('.gg-nav-links [data-page="clan-manager"]')?.click();
                const clanInput = document.getElementById('clan-name-input');
                if (clanInput) clanInput.value = q;
                document.getElementById('search-clan-btn')?.click();
            } else {
                window.jumpToPlayer(q);
            }
        }
        heroSubmit?.addEventListener('click', runHeroSearch);
        heroInput?.addEventListener('keydown', (e) => { if (e.key === 'Enter') runHeroSearch(); });

        document.getElementById('hero-my-clan-btn')?.addEventListener('click', () => {
            document.querySelector('.gg-nav-links [data-page="clan-manager"]')?.click();
            document.getElementById('my-clan-btn')?.click();
        });

        // Sync active state across Topbar, Dropdown, Drawer, Bottom Nav & init v2/v3 pages
        const wikiPages = ['role-wiki', 'game-modes', 'quest-wiki'];
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', () => {
                const page = link.getAttribute('data-page');
                if (!page) return;
                document.querySelectorAll('.nav-link').forEach(n => {
                    n.classList.toggle('active', n.getAttribute('data-page') === page);
                });
                if (wikiDrop) {
                    wikiDrop.classList.toggle('has-active', wikiPages.includes(page));
                    wikiDrop.classList.remove('open');
                }
                closeDrawer();
                window.scrollTo({ top: 0, behavior: 'smooth' });

                if (page === 'ranked-hub') initRankedHub();
                else if (page === 'battle-pass') initBattlePass();
                else if (page === 'shop-events') initShopEvents();
            });
        });

        // Sub-tabs: Ranked Hub
        document.querySelectorAll('#ranked-hub-tabs [data-rtab]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('#ranked-hub-tabs [data-rtab]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                rankedState.activeTab = btn.getAttribute('data-rtab');
                initRankedHub();
            });
        });

        // Sub-tabs: Battle Pass
        document.querySelectorAll('#bp-tabs [data-bptab]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('#bp-tabs [data-bptab]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                bpState.activeTab = btn.getAttribute('data-bptab');
                initBattlePass();
            });
        });

        // Role Wiki: Team filter + live search sync (supports SOLO sub-teams & RANDOM_* roles)
        let selectedRoleTeam = 'ALL';
        function getTeamGroup(team) {
            if (!team) return 'SOLO';
            if (team === 'VILLAGER') return 'VILLAGER';
            if (team === 'WEREWOLF') return 'WEREWOLF';
            if (team === 'RANDOM' || team.startsWith('RANDOM_')) return 'RANDOM';
            return 'SOLO';
        }
        window.filterRoleWiki = function () {
            if (typeof rolesCache === 'undefined' || rolesCache.size === 0 || typeof renderRoleGrid !== 'function') return;
            const term = (document.getElementById('role-search-input')?.value || '').trim().toLowerCase();
            const list = Array.from(rolesCache.values()).filter(r => {
                const group = getTeamGroup(r.team);
                const matchTeam = selectedRoleTeam === 'ALL' || group === selectedRoleTeam;
                const matchTerm = !term ||
                    (r.name && r.name.toLowerCase().includes(term)) ||
                    (r.team && r.team.toLowerCase().includes(term)) ||
                    (r.id && r.id.toLowerCase().includes(term));
                return matchTeam && matchTerm;
            });
            renderRoleGrid(list);
        };
        const filterRoleWiki = window.filterRoleWiki;

        document.querySelectorAll('#role-team-filters [data-rteam]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('#role-team-filters [data-rteam]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                selectedRoleTeam = btn.getAttribute('data-rteam') || 'ALL';
                filterRoleWiki();
            });
        });

        const roleSearchInput = document.getElementById('role-search-input');
        if (roleSearchInput) {
            roleSearchInput.addEventListener('input', filterRoleWiki);
        }

        // Quest Wiki: Currency filter (ALL / GOLD / GEM)
        document.querySelectorAll('#quest-type-filters [data-qtype]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('#quest-type-filters [data-qtype]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                if (typeof allQuestsCache === 'undefined' || !Array.isArray(allQuestsCache) || typeof renderWikiGrid !== 'function') return;
                const qtype = btn.getAttribute('data-qtype') || 'ALL';
                const filtered = qtype === 'ALL'
                    ? allQuestsCache
                    : allQuestsCache.filter(q => qtype === 'GEM' ? q.purchasableWithGems : !q.purchasableWithGems);
                renderWikiGrid(filtered);
            });
        });

        // Initial active state sync for dashboard across topbar, drawer, bottom nav
        document.querySelectorAll('.nav-link[data-page="dashboard"]').forEach(n => n.classList.add('active'));

        console.log(`[WAPI ${APP_VERSION}] Theme engine & v2 modules ready.`);
    });
})();
