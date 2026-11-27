console.log('--- script.js: โหลดระบบเริ่มต้น ---'); 

const localServerUrl = window.location.origin; 

// Global Caches
let itemDataCache = null; 
let isFetchingItems = false; 
let globalEmojiMap = new Map(); 
let avatarItemsCache = new Map(); 
let playerAvatarCache = new Map(); 
let clanMembersDetailedMap = new Map(); 
let questDetailsCache = new Map(); 
let clanVotesCache = {}; 
let clanMembersCache = {}; 
let allQuestsCache = []; 

// Optimization Cache
let currentClanDataCache = {
    info: null,
    membersRaw: null,
    ledger: null,
    history: null,
    announcements: null,
    blockedMembers: null,
    availableQuests: null
};
let bgTickCounter = 0;

// New Roles Caches
let rolesCache = new Map();
let advancedRolesMappingCache = {};
let randomRolesMappingCache = {};
let rankedRandomExcludedRolesCache = [];

// Polling & State
let clanPollingInterval = null;
let currentViewingClanId = null;
let isCurrentViewMyClan = false;
let isFirstRender = true; 
let currentParticipatingCount = 0; 
let questCooldownInterval = null;
let inlineQfeeTimerInterval = null;

let currentClanLedger = []; 

// 🌟 ตัวแปรเก็บ Request ID เพื่อป้องกัน API วิ่งชนกัน (Race Condition) 🌟
let currentClanRequestId = 0; 
let currentPlayerRequestId = 0;

// Inject Lottie Player Script
const lottieScript = document.createElement('script');
lottieScript.src = "https://cdnjs.cloudflare.com/ajax/libs/lottie-web/5.12.2/lottie.min.js";
document.head.appendChild(lottieScript);

// ตัวแปรเก็บเวลาขยับเมาส์ล่าสุด
let lastUserActivityTime = Date.now();
['mousemove', 'keydown', 'touchstart', 'scroll'].forEach(evt => {
    window.addEventListener(evt, () => lastUserActivityTime = Date.now());
});

// FIXED ICONS
const EMBEDDED_ICONS = {
    GOLD: "https://static.wikia.nocookie.net/werewolf-online/images/6/6d/Coin.png/revision/latest/scale-to-width-down/20?cb=20190630074706",
    ROSE: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTdApY9XQWX18BrmYNYj1ifzw1lrcOrzizAgQ&s",
    GEM: "https://static.wikia.nocookie.net/werewolf-online/images/3/37/400_gems.png/revision/latest?cb=20200518070137",
    UNKNOWN: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iI0JEQkRCQyI+PHBhdGggZD0iTTEyIDJDNi40OCAyIDIgNi40OCAyIDEyczQuNDggMTAgMTAgMTAgMTAtNC40OCAxMC0xMFMxNy41MiAyIDEyIDJ6bTEgMTdoLTJ2LTZoMnY2em0wLThoLTJWN2gydjJ6Ii8+PC9zdmc+"
};

// **********************************************
// 2. CUSTOM UI HELPERS
// **********************************************

function showCustomConfirm(title, message, isDangerous = false) {
    return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `
            <div class="modal-content">
                <h3 style="display:flex; align-items:center; gap:8px;">${isDangerous ? '⚠️' : ''} ${title}</h3>
                <p style="margin-top: 10px;">${message}</p>
                <div class="custom-modal-buttons">
                    <button class="btn-modal btn-cancel">${"ยกเลิก"}</button>
                    <button class="btn-modal action-confirm ${isDangerous ? 'btn-danger' : 'btn-confirm'}">${"ยืนยัน"}</button>
                </div>
            </div>
        `;
        
        const close = (val) => {
            overlay.remove();
            resolve(val);
        };

        overlay.querySelector('.btn-cancel').onclick = () => close(false);
        overlay.querySelector('.action-confirm').onclick = () => close(true);
        overlay.onclick = (e) => { if(e.target === overlay) close(false); };
        
        document.body.appendChild(overlay);
    });
}

function showCustomInfoModal(title, contentHtml, isLarge = false) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const style = isLarge ? 'min-width: 80%; max-width: 900px;' : '';
    
    overlay.innerHTML = `
        <div class="modal-content" style="text-align:left; ${style}">
            <h3 style="text-align:center;">${title}</h3>
            <div>${contentHtml}</div>
            <div class="custom-modal-buttons">
                <button class="btn-modal btn-confirm">${"ปิด"}</button>
            </div>
        </div>
    `;
    overlay.querySelector('.btn-confirm').onclick = () => overlay.remove();
    overlay.onclick = (e) => { if(e.target === overlay) overlay.remove(); };
    document.body.appendChild(overlay);
}

function showCustomPrompt(title, message, defaultValue = '') {
    return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        overlay.innerHTML = `
            <div class="modal-content">
                <h3>${title}</h3>
                <p style="margin-top: 10px;">${message}</p>
                <input type="text" id="custom-prompt-input" value="${defaultValue.replace(/"/g, '&quot;')}" style="width: 80%; padding: 10px; margin: 10px 0; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 1rem;">
                <div class="custom-modal-buttons">
                    <button class="btn-modal btn-cancel">${"ยกเลิก"}</button>
                    <button class="btn-modal btn-confirm">${"บันทึก"}</button>
                </div>
            </div>
        `;
        
        const input = overlay.querySelector('#custom-prompt-input');
        
        const close = (val) => {
            overlay.remove();
            resolve(val);
        };

        overlay.querySelector('.btn-cancel').onclick = () => close(null);
        overlay.querySelector('.btn-confirm').onclick = () => close(input.value.trim());
        
        input.addEventListener('keyup', (e) => {
            if (e.key === 'Enter') close(input.value.trim());
        });

        overlay.onclick = (e) => { if(e.target === overlay) close(null); };
        
        document.body.appendChild(overlay);
        setTimeout(() => input.focus(), 100);
    });
}

function showSchedulePrompt(title, message) {
    return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        
        const now = new Date();
        const localNow = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
        const nowStr = localNow.toISOString().slice(0, 16);
        
        let reset = new Date();
        const day = reset.getDay();
        const diff = (8 - day) % 7; 
        const isTodayReset = (day === 1 && reset.getHours() < 7);
        reset.setDate(reset.getDate() + (isTodayReset ? 0 : diff));
        reset.setHours(7, 0, 0, 0);
        if (reset < new Date()) {
            reset.setDate(reset.getDate() + 7);
        }
        const localReset = new Date(reset.getTime() - reset.getTimezoneOffset() * 60000);
        const maxStr = localReset.toISOString().slice(0, 16);
        
        const labelStr = 'ตั้งเวลาระบุวันที่ (ไม่เกินวันจันทร์ 07:00 น.):';

        const consentLabel = 'ฉันยอมรับให้ระบบบันทึก API Key ชั่วคราว เพื่อใช้รันคำสั่งอัตโนมัติ';

        const errorMsg = '⚠️ กรุณากดยอมรับเงื่อนไขการบันทึก API Key ก่อนยืนยัน';

        overlay.innerHTML = `
            <div class="modal-content">
                <h3 style="display:flex; align-items:center; justify-content:center; gap:8px;"><span class="material-icons" style="color:var(--primary-color);">schedule</span> ${title}</h3>
                <p style="margin-top: 10px; text-align:center;">${message}</p>
                <div style="margin: 20px 0; text-align: left; background: #f8fafc; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0;">
                    <label style="font-size:0.9rem; color:#475569; display:block; margin-bottom:8px; font-weight:bold;">
                        ${labelStr}
                    </label>
                    <input type="datetime-local" id="schedule-time-input" min="${nowStr}" max="${maxStr}" style="width: 100%; padding: 10px; border: 1px solid #cbd5e1; border-radius: 8px; font-family: inherit; font-size:1rem; cursor:pointer;">
                    <div style="font-size:0.75rem; color:#94a3b8; margin-top:5px;">* ปล่อยว่างไว้หากต้องการให้ซื้อทันทีที่แคลนว่าง</div>
                    
                    <div style="margin-top: 15px; display: flex; align-items: flex-start; gap: 10px; background: #fffbeb; border: 1px solid #fde68a; padding: 12px; border-radius: 8px; transition: all 0.2s;" id="consent-box-wrapper">
                        <input type="checkbox" id="consent-save-api" style="margin-top: 3px; width: 18px; height: 18px; cursor: pointer; flex-shrink: 0; accent-color: #d97706;">
                        <label for="consent-save-api" style="font-size: 0.85rem; color: #b45309; cursor: pointer; line-height: 1.4; font-weight: bold;">
                            ${consentLabel}
                        </label>
                    </div>
                    <div id="consent-error" style="color: #ef4444; font-size: 0.85rem; margin-top: 10px; display: none; text-align: center; font-weight: bold; transition: 0.2s;">
                        ${errorMsg}
                    </div>
                </div>
                <div class="custom-modal-buttons">
                    <button class="btn-modal btn-cancel">${"ยกเลิก"}</button>
                    <button class="btn-modal btn-confirm">${"ยืนยัน"}</button>
                </div>
            </div>
        `;
        
        const close = (val) => { overlay.remove(); resolve(val); };
        overlay.querySelector('.btn-cancel').onclick = () => close(null);
        
        overlay.querySelector('.btn-confirm').onclick = () => {
            const isConsent = overlay.querySelector('#consent-save-api').checked;
            if (!isConsent) {
                const errEl = overlay.querySelector('#consent-error');
                const boxWrapper = overlay.querySelector('#consent-box-wrapper');
                errEl.style.display = 'block';
                boxWrapper.style.borderColor = '#ef4444';
                boxWrapper.style.backgroundColor = '#fef2f2';
                
                errEl.style.transform = 'translateX(-5px)';
                setTimeout(() => errEl.style.transform = 'translateX(5px)', 50);
                setTimeout(() => errEl.style.transform = 'translateX(-5px)', 100);
                setTimeout(() => errEl.style.transform = 'translateX(0)', 150);
                return;
            }
            
            const timeVal = overlay.querySelector('#schedule-time-input').value;
            close(timeVal ? new Date(timeVal).getTime() : 0); 
        };

        overlay.querySelector('#consent-save-api').onchange = (e) => {
            if (e.target.checked) {
                overlay.querySelector('#consent-error').style.display = 'none';
                overlay.querySelector('#consent-box-wrapper').style.borderColor = '#fde68a';
                overlay.querySelector('#consent-box-wrapper').style.backgroundColor = '#fffbeb';
            }
        };

        overlay.onclick = (e) => { if(e.target === overlay) close(null); };
        
        document.body.appendChild(overlay);
    });
}

function showApiConsentModal() {
    return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay';
        
        const title = "🛡️ ข้อตกลงการใช้งาน API Key";
        const desc = "ระบบจำเป็นต้องใช้ API Key เพื่อเชื่อมต่อและอ่านข้อมูลจากเกม Wolvesville ของคุณมาแสดงผลบนเว็บไซต์";
        const cbLabel = "ข้าพเจ้ายอมรับให้เว็บไซต์อ่านข้อมูล และรับทราบว่าเว็บไซต์จะไม่แอบดูหรือนำ API ไปใช้งานอื่นโดยเด็ดขาด";
        const errMsg = "⚠️ กรุณากดยอมรับเงื่อนไขก่อนบันทึก API Key";

        overlay.innerHTML = `
            <div class="modal-content">
                <h3 style="display:flex; align-items:center; justify-content:center; gap:8px;">${title}</h3>
                <p style="margin-top: 10px; text-align:center;">${desc}</p>
                <div style="margin: 20px 0; text-align: left; background: #f8fafc; padding: 15px; border-radius: 8px; border: 1px solid #e2e8f0;">
                    <div style="display: flex; align-items: flex-start; gap: 10px; background: #fffbeb; border: 1px solid #fde68a; padding: 12px; border-radius: 8px; transition: all 0.2s;" id="api-consent-box-wrapper">
                        <input type="checkbox" id="api-consent-checkbox" style="margin-top: 3px; width: 18px; height: 18px; cursor: pointer; flex-shrink: 0; accent-color: #d97706;">
                        <label for="api-consent-checkbox" style="font-size: 0.85rem; color: #b45309; cursor: pointer; line-height: 1.4; font-weight: bold;">
                            ${cbLabel}
                        </label>
                    </div>
                    <div id="api-consent-error" style="color: #ef4444; font-size: 0.85rem; margin-top: 10px; display: none; text-align: center; font-weight: bold; transition: 0.2s;">
                        ${errMsg}
                    </div>
                </div>
                <div class="custom-modal-buttons">
                    <button class="btn-modal btn-cancel">${"ยกเลิก"}</button>
                    <button class="btn-modal btn-confirm">${"ยืนยัน"}</button>
                </div>
            </div>
        `;
        
        const close = (val) => { overlay.remove(); resolve(val); };
        overlay.querySelector('.btn-cancel').onclick = () => close(false);
        
        overlay.querySelector('.btn-confirm').onclick = () => {
            const isConsent = overlay.querySelector('#api-consent-checkbox').checked;
            if (!isConsent) {
                const errEl = overlay.querySelector('#api-consent-error');
                const boxWrapper = overlay.querySelector('#api-consent-box-wrapper');
                errEl.style.display = 'block';
                boxWrapper.style.borderColor = '#ef4444';
                boxWrapper.style.backgroundColor = '#fef2f2';
                
                errEl.style.transform = 'translateX(-5px)';
                setTimeout(() => errEl.style.transform = 'translateX(5px)', 50);
                setTimeout(() => errEl.style.transform = 'translateX(-5px)', 100);
                setTimeout(() => errEl.style.transform = 'translateX(0)', 150);
                return;
            }
            close(true); 
        };

        overlay.querySelector('#api-consent-checkbox').onchange = (e) => {
            if (e.target.checked) {
                overlay.querySelector('#api-consent-error').style.display = 'none';
                overlay.querySelector('#api-consent-box-wrapper').style.borderColor = '#fde68a';
                overlay.querySelector('#api-consent-box-wrapper').style.backgroundColor = '#fffbeb';
            }
        };

        overlay.onclick = (e) => { if(e.target === overlay) close(false); };
        
        document.body.appendChild(overlay);
    });
}

function showCustomAlert(title, message) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.zIndex = '9999';

    overlay.innerHTML = `
        <div class="modal-content">
            <h3 style="margin-bottom: 10px;">${title}</h3>
            <p>${message}</p>
            <div class="custom-modal-buttons">
                <button class="btn-modal btn-confirm">${"ตกลง"}</button>
            </div>
        </div>
    `;
    overlay.querySelector('.btn-confirm').onclick = () => overlay.remove();
    overlay.onclick = (e) => { if(e.target === overlay) overlay.remove(); };
    document.body.appendChild(overlay);
}

// **********************************************
// 3. DOM REFERENCES
// **********************************************
const appContainer = document.querySelector('.app-container');
const hamburgerBtn = document.querySelector('.hamburger-btn');
const navLinks = document.querySelectorAll('.nav-link');
const pages = document.querySelectorAll('.page-content');

// Stats Elements
const apiStatusDot = document.getElementById('api-status-dot');
const apiStatusText = document.getElementById('api-status-text');
const availableItems = document.getElementById('available-items'); 
const requestsTodayOnly = document.getElementById('requests-today-only'); 

const requestsFullToday = document.getElementById('requests-full-today');
const requestsFullThisMonth = document.getElementById('requests-full-this-month');
const requestsFullThisYear = document.getElementById('requests-full-this-year');
const requestsFullLifetime = document.getElementById('requests-full-lifetime'); 
const visitorsFullToday = document.getElementById('visitors-full-today');
const visitorsFullThisMonth = document.getElementById('visitors-full-this-month');
const visitorsFullThisYear = document.getElementById('visitors-full-this-year');
const visitorsFullLifetime = document.getElementById('visitors-full-lifetime'); 

// Feature Elements
const usernameInput = document.getElementById('username-input');
const searchPlayerBtn = document.getElementById('search-player-btn');
const playerProfileContainer = document.getElementById('player-profile-container');

const apiKeyInput = document.getElementById('api-key-input');
const saveApiKeyBtn = document.getElementById('save-api-key-btn');
const apiKeyStatus = document.getElementById('api-key-status');

const clanNameInput = document.getElementById('clan-name-input');
const searchClanBtn = document.getElementById('search-clan-btn');
const myClanBtn = document.getElementById('my-clan-btn');
const clanContentContainer = document.getElementById('clan-content-container');

// **********************************************
// 4. GLOBAL FUNCTIONS
// **********************************************

async function fetchDonateUsername() {
    const userId = '51cf1a2b-ca4c-4e64-a87b-7ffc0303a1d6';
    const usernameEl = document.getElementById('donate-ingame-username');
    if (!usernameEl) return;

    try {
        // ใช้ fetchData ที่ระบบมีอยู่แล้วดึงข้อมูลจาก API
        const data = await fetchData(`/players/${userId}`);
        
        // ตรวจสอบว่ามีข้อมูลและไม่มี Error
        if (data && !data.error && data.username) {
            usernameEl.innerText = data.username;
        } else {
            // สำรองชื่อไว้เผื่อ API ดึงไม่ได้หรือจำกัด Rate Limit
            usernameEl.innerText = 'Moo_Ping'; 
        }
    } catch (e) {
        console.error('Error fetching donate username:', e);
        usernameEl.innerText = 'Moo_Ping';
    }
}

window.goToPlayerSearch = (username) => {
    const input = document.getElementById('username-input');
    if(input) {
        input.value = username;
        const playerTab = document.querySelector('.nav-link[data-page="player-search"]');
        if (playerTab) {
            playerTab.click();
        }
        
        if (typeof window.searchAndDisplayPlayer === 'function') {
            window.searchAndDisplayPlayer();
        } else {
            try {
                searchAndDisplayPlayer();
            } catch (e) {
                console.error('Error in search:', e);
            }
        }
    }
};

window.goToClanSearch = (clanId) => {
    const input = document.getElementById('clan-name-input');
    if(input) {
        input.value = clanId;
        const clanTab = document.querySelector('.nav-link[data-page="clan-manager"]');
        if (clanTab) {
            clanTab.click();
        }
        
        if (typeof window.searchClan === 'function') {
            window.searchClan();
        } else {
            try {
                searchClan();
            } catch (e) {
                console.error('Error in clan search:', e);
            }
        }
    }
};

window.openInactivityMonitor = (clanId) => {
    if (!clanMembersDetailedMap || clanMembersDetailedMap.size === 0) return showCustomAlert("แจ้งเตือน", 'กรุณาโหลดข้อมูลสมาชิกแคลนก่อน');

    const now = new Date();
    const threeDaysInMs = 3 * 24 * 60 * 60 * 1000;
    let inactiveList = [];

    clanMembersDetailedMap.forEach((m) => {
        let diffDays = 0;
        let diffMs = 0;
        if (m.lastOnline) {
            const lastOnline = new Date(m.lastOnline);
            diffMs = now - lastOnline;
            diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
        } else {
            diffDays = 999; // Unknown
            diffMs = Infinity;
        }
        
        if (diffMs > threeDaysInMs) {
            inactiveList.push({
                ...m,
                diffDays: diffDays
            });
        }
    });

    inactiveList.sort((a, b) => b.diffDays - a.diffDays);

    let contentHtml = `
        <p style="color:#64748b; margin-bottom:15px; font-size:0.9rem;">${"รายชื่อสมาชิกที่ออฟไลน์เกิน 3 วัน"}</p>
        <div style="max-height:400px; overflow-y:auto; border:1px solid #e2e8f0; border-radius:8px;" class="clan-scroll-area">
    `;

    if (inactiveList.length === 0) {
        contentHtml += `<div style="padding:20px; text-align:center; color:#16a34a;">✅ สมาชิกทุกคนขยันขันแข็งดีมาก!</div>`;
    } else {
        inactiveList.forEach(p => {
            const statusColor = p.diffDays >= 7 ? '#ef4444' : (p.diffDays >= 3 ? '#f59e0b' : '#64748b');
            const daysText = p.diffDays === 999 ? 'ไม่ทราบ' : `${p.diffDays} วัน`;
            contentHtml += `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:12px; border-bottom:1px solid #f1f5f9; background:white;">
                    <div>
                        <strong style="color:#1e293b; cursor:pointer; text-decoration:underline;" onclick="document.querySelectorAll('.modal-overlay').forEach(el => el.remove()); window.goToPlayerSearch('${escapeJsString(p.username)}')">${p.username}</strong>
                        <div style="font-size:0.75rem; color:${statusColor};">
                            <span class="material-icons" style="font-size:12px; vertical-align:middle;">schedule</span> ${"ไม่ออนไลน์มาแล้ว"} ${daysText} 
                        </div>
                    </div>
                    <button onclick="document.querySelectorAll('.modal-overlay').forEach(el => el.remove()); window.kickMemberFromList('${clanId}', '${p.playerId}', '${escapeJsString(p.username)}')" style="background:#fee2e2; color:#dc2626; border:1px solid #fecaca; padding:4px 8px; border-radius:6px; cursor:pointer; font-size:0.75rem; font-weight:bold; display:flex; align-items:center; gap:4px; transition: 0.2s;" onmouseover="this.style.background='#fecaca'" onmouseout="this.style.background='#fee2e2'">
                        <span class="material-icons" style="font-size:14px;">person_remove</span> ${'เตะออก'}
                    </button>
                </div>
            `;
        });
    }

    contentHtml += `</div>`;
    showCustomInfoModal("ตรวจสอบคนออฟไลน์", contentHtml);
};

window.openQuestFeeSettings = (clanId) => {
    let targetGoldGrind = parseInt(localStorage.getItem(`wolvesville_qfee_gold_grind_${clanId}`)) || 0;
    let targetGemsGrind = parseInt(localStorage.getItem(`wolvesville_qfee_gems_grind_${clanId}`)) || 0;

    let targetGoldLeech = parseInt(localStorage.getItem(`wolvesville_qfee_gold_leech_${clanId}`)) || 0;
    let targetGemsLeech = parseInt(localStorage.getItem(`wolvesville_qfee_gems_leech_${clanId}`)) || 0;

    let durationDays = parseFloat(localStorage.getItem(`wolvesville_qfee_duration_${clanId}`)) || 0;

    let contentHtml = `
        <div style="margin-bottom:15px;">
            <div style="display:flex; gap:10px; margin-bottom:10px; flex-wrap:wrap;">
                <div style="flex:1; min-width:200px; background:rgba(59, 130, 246, 0.1); padding:12px; border-radius:10px; border:1px solid rgba(59, 130, 246, 0.32);">
                    <h4 style="margin:0 0 10px 0; color:var(--info); display:flex; align-items:center; gap:5px;"><span class="material-icons" style="font-size:18px;">bolt</span> เป้าหมาย: สายปั่น</h4>
                    <div style="display:flex; flex-direction:column; gap:8px;">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <label style="font-size:0.8rem; color:var(--text-secondary); font-weight:bold;">ทอง:</label>
                            <input type="number" id="qfee-target-gold-grind" value="${targetGoldGrind}" style="width:90px; padding:6px 8px; background:var(--bg-surface); color:var(--text-main); border:1px solid var(--border); border-radius:6px;">
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <label style="font-size:0.8rem; color:var(--text-secondary); font-weight:bold;">เพชร:</label>
                            <input type="number" id="qfee-target-gems-grind" value="${targetGemsGrind}" style="width:90px; padding:6px 8px; background:var(--bg-surface); color:var(--text-main); border:1px solid var(--border); border-radius:6px;">
                        </div>
                    </div>
                </div>
                <div style="flex:1; min-width:200px; background:rgba(245, 158, 11, 0.1); padding:12px; border-radius:10px; border:1px solid rgba(245, 158, 11, 0.32);">
                    <h4 style="margin:0 0 10px 0; color:var(--warning); display:flex; align-items:center; gap:5px;"><span class="material-icons" style="font-size:18px;">monetization_on</span> เป้าหมาย: สายเกาะ</h4>
                    <div style="display:flex; flex-direction:column; gap:8px;">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <label style="font-size:0.8rem; color:var(--text-secondary); font-weight:bold;">ทอง:</label>
                            <input type="number" id="qfee-target-gold-leech" value="${targetGoldLeech}" style="width:90px; padding:6px 8px; background:var(--bg-surface); color:var(--text-main); border:1px solid var(--border); border-radius:6px;">
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <label style="font-size:0.8rem; color:var(--text-secondary); font-weight:bold;">เพชร:</label>
                            <input type="number" id="qfee-target-gems-leech" value="${targetGemsLeech}" style="width:90px; padding:6px 8px; background:var(--bg-surface); color:var(--text-main); border:1px solid var(--border); border-radius:6px;">
                        </div>
                    </div>
                </div>
            </div>
            <div style="background:var(--bg-subtle); padding:12px; border-radius:10px; border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
                <label style="font-size:0.82rem; color:var(--text-secondary); font-weight:bold;"><span class="material-icons" style="font-size:15px; vertical-align:middle;">schedule</span> ระยะเวลารอบ (วัน)</label>
                <input type="number" id="qfee-duration-set" value="${durationDays}" step="0.5" min="0" placeholder="0=ไม่จำกัด" style="width:100px; padding:6px 8px; background:var(--bg-surface); color:var(--text-main); border:1px solid var(--border); border-radius:6px; font-family:inherit;">
            </div>
            <div style="font-size:0.75rem; color:var(--danger); margin-top:8px; text-align:center;">* ใส่เวลาเป็นวัน (เช่น 1.5, 2, 0=ไม่จำกัด)</div>
        </div>
        <button id="qfee-save-settings-btn" style="width:100%; background:var(--primary-color); color:white; border:none; padding:10px 15px; border-radius:8px; cursor:pointer; font-weight:bold;">บันทึกการตั้งค่า</button>
    `;

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
        <div class="modal-content" style="text-align:left; min-width: 80%; max-width: 500px;">
            <h3 style="text-align:center; display:flex; align-items:center; justify-content:center; gap:8px;">
                <span class="material-icons" style="color:var(--primary-color);">settings</span> ตั้งค่าเงื่อนไขสายปั่น / สายเกาะ
            </h3>
            ${contentHtml}
            <div class="custom-modal-buttons">
                <button class="btn-modal btn-confirm">${"ปิด"}</button>
            </div>
        </div>
    `;

    overlay.querySelector('.btn-confirm').onclick = () => overlay.remove();
    overlay.onclick = (e) => { if(e.target === overlay) overlay.remove(); };
    overlay.querySelector('#qfee-save-settings-btn').onclick = () => {
        targetGoldGrind = parseInt(overlay.querySelector('#qfee-target-gold-grind').value) || 0;
        targetGemsGrind = parseInt(overlay.querySelector('#qfee-target-gems-grind').value) || 0;

        targetGoldLeech = parseInt(overlay.querySelector('#qfee-target-gold-leech').value) || 0;
        targetGemsLeech = parseInt(overlay.querySelector('#qfee-target-gems-leech').value) || 0;

        durationDays = parseFloat(overlay.querySelector('#qfee-duration-set').value) || 0;
        
        localStorage.setItem(`wolvesville_qfee_gold_grind_${clanId}`, targetGoldGrind);
        localStorage.setItem(`wolvesville_qfee_gems_grind_${clanId}`, targetGemsGrind);

        localStorage.setItem(`wolvesville_qfee_gold_leech_${clanId}`, targetGoldLeech);
        localStorage.setItem(`wolvesville_qfee_gems_leech_${clanId}`, targetGemsLeech);

        localStorage.setItem(`wolvesville_qfee_duration_${clanId}`, durationDays);
        
        overlay.remove();
        window.fetchClanData(clanId, true, true); // reload data
    };
    document.body.appendChild(overlay);
};

// 🌟 ฟังก์ชันใหม่สำหรับตั้งค่า XP แยกต่างหาก 🌟
window.openQuestXpSettings = (clanId) => {
    let targetXpGrind = parseInt(localStorage.getItem(`wolvesville_qfee_xp_grind_${clanId}`)) || 0;
    let targetXpLeech = parseInt(localStorage.getItem(`wolvesville_qfee_xp_leech_${clanId}`)) || 0;

    let contentHtml = `
        <div style="margin-bottom:15px;">
            <div style="background:rgba(59, 130, 246, 0.1); padding:12px; border-radius:10px; border:1px solid rgba(59, 130, 246, 0.32); margin-bottom:10px;">
                <h4 style="margin:0 0 10px 0; color:var(--info); display:flex; align-items:center; gap:5px;"><span class="material-icons" style="font-size:18px;">bolt</span> เป้าหมาย XP: สายปั่น</h4>
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <label style="font-size:0.82rem; color:var(--text-secondary); font-weight:bold;">XP ที่ต้องทำ (ต่อเควส):</label>
                    <input type="number" id="qxp-target-grind" value="${targetXpGrind}" style="width:110px; padding:6px 8px; background:var(--bg-surface); color:var(--text-main); border:1px solid var(--border); border-radius:6px; font-family:inherit;">
                </div>
            </div>
            <div style="background:rgba(245, 158, 11, 0.1); padding:12px; border-radius:10px; border:1px solid rgba(245, 158, 11, 0.32);">
                <h4 style="margin:0 0 10px 0; color:var(--warning); display:flex; align-items:center; gap:5px;"><span class="material-icons" style="font-size:18px;">monetization_on</span> เป้าหมาย XP: สายเกาะ</h4>
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <label style="font-size:0.82rem; color:var(--text-secondary); font-weight:bold;">XP ที่ต้องทำ (ต่อเควส):</label>
                    <input type="number" id="qxp-target-leech" value="${targetXpLeech}" style="width:110px; padding:6px 8px; background:var(--bg-surface); color:var(--text-main); border:1px solid var(--border); border-radius:6px; font-family:inherit;">
                </div>
            </div>
        </div>
        <button id="qxp-save-settings-btn" style="width:100%; background:var(--accent); color:white; border:none; padding:10px 15px; border-radius:8px; cursor:pointer; font-weight:bold;">บันทึกเป้าหมาย XP</button>
    `;

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
        <div class="modal-content" style="text-align:left; min-width: 80%; max-width: 400px;">
            <h3 style="text-align:center; display:flex; align-items:center; justify-content:center; gap:8px; color:var(--text-main);">
                <span class="material-icons" style="color:var(--accent);">stars</span> ตั้งค่าเป้าหมาย XP เควส
            </h3>
            ${contentHtml}
            <div class="custom-modal-buttons">
                <button class="btn-modal btn-confirm">${"ปิด"}</button>
            </div>
        </div>
    `;

    overlay.querySelector('.btn-confirm').onclick = () => overlay.remove();
    overlay.onclick = (e) => { if(e.target === overlay) overlay.remove(); };
    overlay.querySelector('#qxp-save-settings-btn').onclick = () => {
        targetXpGrind = parseInt(overlay.querySelector('#qxp-target-grind').value) || 0;
        targetXpLeech = parseInt(overlay.querySelector('#qxp-target-leech').value) || 0;
        
        localStorage.setItem(`wolvesville_qfee_xp_grind_${clanId}`, targetXpGrind);
        localStorage.setItem(`wolvesville_qfee_xp_leech_${clanId}`, targetXpLeech);
        
        overlay.remove();
        window.fetchClanData(clanId, true, true); // reload data
    };
    document.body.appendChild(overlay);
};

window.resetQuestFeeRound = (clanId) => {
    showCustomConfirm("แจ้งเตือน", 'ต้องการเริ่มรอบนับยอดใหม่หรือไม่?<br><br><span style="font-size:0.85rem; color:#64748b;">ระบบจะรีเซ็ตยอดทอง/เพชรเป็น 0 และเริ่มนับใหม่จากรายการบริจาค (Ledger) ตั้งแต่เวลานี้เป็นต้นไป พร้อมเริ่มจับเวลาใหม่</span>', true).then(confirmed => {
        if (confirmed) {
            localStorage.setItem(`wolvesville_qfee_reset_${clanId}`, Date.now().toString());
            window.fetchClanData(clanId, true, true);
        }
    });
};

window.openMonthlyFeeSettings = (clanId) => {
    let targetGold = parseInt(localStorage.getItem(`wolvesville_mfee_gold_${clanId}`)) || 0;
    let targetGems = parseInt(localStorage.getItem(`wolvesville_mfee_gems_${clanId}`)) || 0;

    let contentHtml = `
        <div style="margin-bottom:15px; background:var(--bg-subtle); padding:15px; border-radius:10px; border:1px solid var(--border);">
            <div style="display:flex; gap:10px; align-items:center; flex-wrap:wrap;">
                <div style="flex:1; min-width:80px;">
                    <label style="font-size:0.78rem; color:var(--text-secondary); font-weight:bold; display:block; margin-bottom:4px;">เป้าหมาย ทอง (ต่อเดือน)</label>
                    <input type="number" id="mfee-target-gold" value="${targetGold}" style="width:100%; padding:8px; background:var(--bg-surface); color:var(--text-main); border:1px solid var(--border); border-radius:6px; font-family:inherit;">
                </div>
                <div style="flex:1; min-width:80px;">
                    <label style="font-size:0.78rem; color:var(--text-secondary); font-weight:bold; display:block; margin-bottom:4px;">เป้าหมาย เพชร (ต่อเดือน)</label>
                    <input type="number" id="mfee-target-gems" value="${targetGems}" style="width:100%; padding:8px; background:var(--bg-surface); color:var(--text-main); border:1px solid var(--border); border-radius:6px; font-family:inherit;">
                </div>
            </div>
            <div style="font-size:0.75rem; color:var(--danger); margin-top:8px;">* ระบบจะเช็คจากยอดบริจาคสะสม "เดือนนี้" ของผู้เล่นโดยอัตโนมัติ (ไม่ต้องกดรีเซ็ต)</div>
        </div>
        <button id="mfee-save-settings-btn" style="width:100%; background:var(--success); color:white; border:none; padding:10px 15px; border-radius:8px; cursor:pointer; font-weight:bold;">บันทึกการตั้งค่า</button>
    `;

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
        <div class="modal-content" style="text-align:left; min-width: 80%; max-width: 400px;">
            <h3 style="text-align:center; display:flex; align-items:center; justify-content:center; gap:8px; color:var(--text-main);">
                <span class="material-icons" style="color:var(--success);">account_balance</span> ตั้งค่าค่าบำรุง / ค่าเข้า
            </h3>
            ${contentHtml}
            <div class="custom-modal-buttons">
                <button class="btn-modal btn-confirm">${"ปิด"}</button>
            </div>
        </div>
    `;

    overlay.querySelector('.btn-confirm').onclick = () => overlay.remove();
    overlay.onclick = (e) => { if(e.target === overlay) overlay.remove(); };
    overlay.querySelector('#mfee-save-settings-btn').onclick = () => {
        targetGold = parseInt(overlay.querySelector('#mfee-target-gold').value) || 0;
        targetGems = parseInt(overlay.querySelector('#mfee-target-gems').value) || 0;
        
        localStorage.setItem(`wolvesville_mfee_gold_${clanId}`, targetGold);
        localStorage.setItem(`wolvesville_mfee_gems_${clanId}`, targetGems);
        
        overlay.remove();
        window.fetchClanData(clanId, true, true);
    };
    document.body.appendChild(overlay);
};

window.cancelScheduledQuest = async (clanId, index) => {
    let scheduled = JSON.parse(localStorage.getItem(`wolvesville_scheduled_${clanId}`) || '[]');
    const questToCancel = scheduled[index];
    if (!questToCancel) return;

    const confirmed = await showCustomConfirm(
        "แจ้งเตือน", 
        `ต้องการยกเลิกคิวซื้อเควส <strong>${questToCancel.questTitle}</strong> ใช่หรือไม่?`, 
        true
    );
    if (!confirmed) return;

    try {
        // ✅ ยิงผ่าน /api/wolvesville
        const res = await fetch(`${localServerUrl}/api/wolvesville`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                endpoint: '/api/cancel-schedule',
                method: 'POST',
                clanId: clanId, 
                questId: questToCancel.questId 
            })
        });

        const text = await res.text();
        console.log('[cancel-schedule] status:', res.status, 'response:', text);

        if (res.ok) {
            // ลบออกจาก localStorage
            scheduled.splice(index, 1);
            localStorage.setItem(`wolvesville_scheduled_${clanId}`, JSON.stringify(scheduled));
            
            showCustomAlert("สำเร็จ", '✅ ยกเลิกคิวสำเร็จ ระบบจะไม่ซื้อเควสนี้แล้ว');
            window.fetchClanData(clanId, true, true);
        } else {
            try {
                const err = JSON.parse(text);
                showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + (err.error || 'เกิดข้อผิดพลาดในการยกเลิก'));
            } catch {
                showCustomAlert("เกิดข้อผิดพลาด", `❌ ${res.status}: ${text}`);
            }
        }
    } catch (e) {
        showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + e.message);
    }
};

window.toggleMemberClassType = (clanId, playerId, currentType) => {
    const newType = currentType === 'GRIND' ? 'LEECH' : 'GRIND';
    localStorage.setItem(`wolvesville_member_type_${clanId}_${playerId}`, newType);
    window.fetchClanData(clanId, true, true);
};

// --- ฟังก์ชันกลางสำหรับคำนวณสถานะผู้เล่น ---
function getPlayerStatusData(playerData) {
    let isOnline = false;
    if (playerData.lastOnline) {
        const lastOnlineDate = new Date(playerData.lastOnline);
        const diffMinutes = (Date.now() - lastOnlineDate.getTime()) / (1000 * 60);
        isOnline = diffMinutes <= 5; // ตัดจบที่ 5 นาที
    }

    const rawStatus = (playerData.playerStatus || playerData.status || 'OFFLINE').toUpperCase();

    if (isOnline) {
        if (rawStatus === 'PLAY') {
            return { text: "กำลังเล่นเกม", color: '#1e40af', cssClass: 'play', icon: 'sports_esports' };
        } else if (rawStatus === 'DO_NOT_DISTURB' || rawStatus === 'DND') {
            return { text: "ห้ามรบกวน", color: '#ef4444', cssClass: 'dnd', icon: 'do_not_disturb_on' };
        } else {
            return { text: "ออนไลน์", color: 'var(--success)', cssClass: 'online', icon: 'fiber_manual_record' };
        }
    } else {
        return { text: "ออฟไลน์", color: '#cbd5e1', cssClass: 'offline', icon: 'cloud_off' };
    }
}

// --- ฟังก์ชันแปลงค่าสีและ Gradient โปรไฟล์ให้เป็น CSS ---
function getProfileColorStyle(data) {
    if (!data) return 'var(--primary-color)'; // Default Fallback
    
    if (data.profileIconColorMode === 'GRADIENT') {
        const primary = data.profileIconGradientPrimary || '#1c94ff';
        const accent = data.profileIconGradientAccent || '#e982ff';
        const direction = data.profileIconGradientDirection || 'DIAGONAL';
        
        if (direction === 'RADIAL') {
            return `radial-gradient(circle, ${primary}, ${accent})`;
        } else {
            let cssDir = '135deg'; // DIAGONAL
            if (direction === 'VERTICAL') cssDir = 'to bottom';
            else if (direction === 'HORIZONTAL') cssDir = 'to right';
            return `linear-gradient(${cssDir}, ${primary}, ${accent})`;
        }
    }
    
    // แบบ SOLID หรืออื่นๆ ให้คืนค่าเป็นสีเดียว
    return data.profileIconColor || 'var(--primary-color)';
}

window.fetchMemberDetails = async (clanId, playerId, canEdit) => {
    showCustomInfoModal('Loading...', `<div style="text-align:center; padding:30px;"><span class="material-icons loading-spinner" style="font-size:50px; color:#cbd5e1;">sync</span><div style="margin-top:15px; font-size:1.1rem; color:#64748b;">${"กำลังโหลดข้อมูลบทบาท..."}</div></div>`);
    
    try {
        const playerDetail = await fetchData(`/players/${playerId}`);
        document.querySelectorAll('.modal-overlay').forEach(el => el.remove());
        
        if (playerDetail && !playerDetail.error) {
            const clanData = clanMembersDetailedMap.get(playerId) || {};
            const combinedData = { ...clanData, ...playerDetail, username: clanData.username || playerDetail.username };
            
            showMemberModal(combinedData);
        } else {
            showCustomAlert("แจ้งเตือน", '❌ ' + "เกิดข้อผิดพลาด");
        }
    } catch (e) {
        document.querySelectorAll('.modal-overlay').forEach(el => el.remove());
        showCustomAlert("แจ้งเตือน", '❌ ' + e.message);
    }
};

function escapeJsString(str) {
    return (str || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

async function fetchAndCacheEmojis() {
    if (globalEmojiMap.size > 0) return; 
    const res = await fetchData('/items/emojis', false, false);
    if (!res.error && Array.isArray(res)) {
        res.forEach(emoji => {
            globalEmojiMap.set(emoji.id, {
                preview: emoji.urlPreview,
                anim: emoji.urlAnimation 
            }); 
        });
    }
}

async function fetchAndCacheAvatarItems() {
    if (avatarItemsCache.size > 0) return;
    const res = await fetchData('/items/avatarItems', false, false);
    if (!res.error && Array.isArray(res)) {
        res.forEach(item => {
            avatarItemsCache.set(item.id, item);
        });
    }
}

async function fetchAndCacheRoles() {
    if (rolesCache.size > 0) return;
    const res = await fetchData('/roles', false, false);
    if (!res.error && res.roles) {
        res.roles.forEach(r => rolesCache.set(r.id, r));
        advancedRolesMappingCache = res.advancedRolesMapping || {};
        randomRolesMappingCache = res.randomRolesMapping || {};
        rankedRandomExcludedRolesCache = res.rankedRandomExcludedRoles || [];
    }
}

function showMemberModal(data) {
    let avatarUrl = 'https://via.placeholder.com/150';
    if(data.equippedAvatar?.url) avatarUrl = data.equippedAvatar.url;
    else if(data.profileIconId) avatarUrl = `https://cdn-avatars.wolvesville.com/${data.profileIconId}`;

    const creationDate = formatDateThai(data.creationTime);
    const lastOnline = formatDateThai(data.lastOnline);
    
    const don = data.donated || {};
    const xpDur = data.xpDurations || {};
    
    // ดึงสถานะจากฟังก์ชันกลาง
    const statusData = getPlayerStatusData(data);
    
    // ดึงสไตล์สีโปรไฟล์
    const bgStyle = getProfileColorStyle(data);
    
    const joinMsg = data.joinMessage ? `<div class="gg-mmodal-join">"${data.joinMessage}"</div>` : '';

    const fmt = (n) => (n || 0).toLocaleString();
    const safeUsername = escapeJsString(data.username);

    let realProfileHtml = '';
    if (data.profileImageUrl) {
        realProfileHtml = `<img src="${data.profileImageUrl}" referrerpolicy="no-referrer" class="gg-mmodal-photo" onclick="window.openImageViewer && window.openImageViewer('${data.profileImageUrl}')">`;
    }

    const levelBadgeHtml = (typeof data.level === 'number' && data.level > 0)
        ? `<span class="gg-mmodal-badge gg-mmodal-lvl">เลเวล ${data.level}</span>`
        : `<span class="gg-mmodal-badge">ซ่อนเลเวล</span>`;

    const content = `
        <div class="gg-mmodal-head">
            <div class="gg-mmodal-avatars">
                ${realProfileHtml}
                <img src="${avatarUrl}" referrerpolicy="no-referrer" class="gg-mmodal-ava" style="background: ${bgStyle};">
            </div>
            <h2 class="gg-mmodal-name"
                onclick="document.querySelectorAll('.modal-overlay').forEach(el => el.remove()); window.goToPlayerSearch('${safeUsername}')"
                title="คลิกเพื่อดูโปรไฟล์เต็ม">
                ${data.username}
            </h2>
            <div class="gg-mmodal-flair">${data.flair ? `"${data.flair}"` : '-'}</div>
            <div class="gg-mmodal-badges">
                <span class="status-badge ${statusData.cssClass}">${statusData.text}</span>
                ${levelBadgeHtml}
                ${data.isCoLeader ? `<span class="gg-mmodal-badge gg-mmodal-coleader">รองหัวหน้า</span>` : ''}
            </div>
            ${joinMsg}
        </div>

        <div class="gg-mmodal-dates">
             <div class="gg-mmodal-box">
                <span class="gg-mmodal-lbl">เข้าร่วมเมื่อ</span>
                <strong>${creationDate.split(' ')[0]}</strong>
             </div>
             <div class="gg-mmodal-box">
                <span class="gg-mmodal-lbl">ออนไลน์ล่าสุด</span>
                <strong>${lastOnline}</strong>
             </div>
        </div>

        <h4 class="gg-mmodal-sec">💰 สถิติการบริจาค</h4>
        <div class="gg-mmodal-don-grid">
            <div class="gg-mmodal-don-hd">ระยะเวลา</div>
            <div class="gg-mmodal-don-hd" style="color:var(--gold);">ทอง</div>
            <div class="gg-mmodal-don-hd" style="color:var(--gem);">เพชร</div>
            
            <div class="gg-mmodal-lbl">สัปดาห์นี้</div>
            <div style="color:var(--gold);">${fmt(don.gold?.week)}</div>
            <div style="color:var(--gem);">${fmt(don.gems?.week)}</div>

            <div class="gg-mmodal-lbl">เดือนนี้</div>
            <div style="color:var(--gold);">${fmt(don.gold?.month)}</div>
            <div style="color:var(--gem);">${fmt(don.gems?.month)}</div>

            <div class="gg-mmodal-lbl">ตลอดกาล</div>
            <div style="color:var(--gold); font-weight:800;">${fmt(don.gold?.allTime)}</div>
            <div style="color:var(--gem); font-weight:800;">${fmt(don.gems?.allTime)}</div>
        </div>

        <h4 class="gg-mmodal-sec">⚔️ กิจกรรมภายในแคลน</h4>
        <div class="gg-mmodal-act-box">
             <div class="gg-mmodal-act-grid">
                 <div class="gg-mmodal-act-cell">
                    <span class="gg-mmodal-act-lbl">XP สัปดาห์นี้</span>
                    <strong>${fmt(xpDur.week)}</strong>
                 </div>
                 <div class="gg-mmodal-act-cell">
                    <span class="gg-mmodal-act-lbl">XP เดือนนี้</span>
                    <strong>${fmt(xpDur.month)}</strong>
                 </div>
                 
                 <div class="gg-mmodal-act-total">
                    <span class="gg-mmodal-act-lbl">✨ XP รวมทั้งหมด</span>
                    <strong>${fmt(data.xp)}</strong>
                 </div>

                 <div class="gg-mmodal-act-cell">
                    <span class="gg-mmodal-act-lbl">ทำเควสทอง</span>
                    <strong>${fmt(data.goldQuests)} ครั้ง</strong>
                 </div>
                 <div class="gg-mmodal-act-cell">
                    <span class="gg-mmodal-act-lbl">ทำเควสเพชร</span>
                    <strong>${fmt(data.gemQuests)} ครั้ง</strong>
                 </div>
             </div>
        </div>

        <div class="gg-mmodal-id">
            <span class="gg-id-pill" onclick="navigator.clipboard?.writeText('${data.playerId || data.id}')" title="คลิกเพื่อคัดลอก Player ID">ID: ${data.playerId || data.id}</span>
        </div>
    `;
    
    showCustomInfoModal(data.username || 'Member Details', content);
}

window.showQuestModal = (questId, showVotes = false) => {
    const quest = questDetailsCache.get(questId);
    if (!quest) return showCustomAlert("แจ้งเตือน", '❌ ' + "เกิดข้อผิดพลาด");

    const title = quest.title || 'Clan Quest';
    const imageUrl = quest.promoImageUrl || 'https://via.placeholder.com/200';
    
    let rewardsHtml = '<p class="gg-muted" style="font-style:italic;">ไม่มีข้อมูลของรางวัล</p>';
    if (quest.rewards && quest.rewards.length > 0) {
        const rewardsList = quest.rewards.map((r, idx) => {
            let imgUrl = EMBEDDED_ICONS.UNKNOWN;
            let label = r.type.replace(/_/g, ' ');
            let subLabel = `×${r.amount}`;
            let fallback = `this.onerror=null;this.src='${EMBEDDED_ICONS.UNKNOWN}';`;

            if (r.type === 'AVATAR_ITEM') {
                const itemId = r.avatarItemId;
                imgUrl = `https://cdn.wolvesville.com/avatarItems/png/256x/${itemId}.png`; 
                const cachedItem = avatarItemsCache.get(itemId);
                if (cachedItem && cachedItem.imageUrl) imgUrl = cachedItem.imageUrl; 
                label = 'Avatar Item';
                if (r.amount <= 1) subLabel = '';
            } else if (r.type === 'GOLD') { imgUrl = EMBEDDED_ICONS.GOLD; label = "ทอง"; }
            else if (r.type === 'GEM' || r.type === 'GEMS') { imgUrl = EMBEDDED_ICONS.GEM; label = "เพชร"; }
            else if (r.type === 'ROSE' || r.type === 'ROSES' || r.type === 'ROSE_PACKAGE') { imgUrl = EMBEDDED_ICONS.ROSE; }

            return `
                <div class="gg-qmodal-reward" title="${label}">
                    <span class="gg-qmodal-tier">${"ด่านที่"} ${idx+1}</span>
                    <img src="${imgUrl}" referrerpolicy="no-referrer" onerror="${fallback}" alt="${label}">
                    ${subLabel ? `<div class="gg-qmodal-amt">${subLabel}</div>` : ''}
                </div>
            `;
        }).join('');

        rewardsHtml = `<div class="gg-qmodal-grid">${rewardsList}</div>`;
    }

    let votesSectionHtml = '';
    if (showVotes) {
        let votesHtml = '<p class="gg-muted" style="font-size:0.85rem;">ยังไม่มีคนโหวตเควสนี้</p>';
        if (clanVotesCache && clanVotesCache.votes && clanVotesCache.votes[questId]) {
            const voterIds = clanVotesCache.votes[questId];
            if (voterIds.length > 0) {
                const voterNames = voterIds.map(vid => clanMembersCache[vid] || 'Unknown').join(', ');
                votesHtml = `<div class="gg-qmodal-votes">${voterNames}</div>`;
            }
        }
        votesSectionHtml = `
            <h4 class="gg-qmodal-heading gg-qmodal-sep"><span class="material-icons">how_to_vote</span> Votes (${(clanVotesCache?.votes?.[questId] || []).length})</h4>
            ${votesHtml}
        `;
    }

    const content = `
        <img src="${imageUrl}" referrerpolicy="no-referrer" class="gg-qmodal-banner" onclick="window.openImageViewer && window.openImageViewer('${imageUrl}')">
        <h4 class="gg-qmodal-heading"><span class="material-icons">card_giftcard</span> รางวัลที่จะได้รับ</h4>
        ${rewardsHtml}
        ${votesSectionHtml}
    `;
    showCustomInfoModal(title, content);
};

window.sendClanAnnouncement = async (clanId) => {
    const input = document.getElementById('clan-announcement-input');
    if (!input) return;
    const msg = input.value.trim();
    if (!msg) return;

    try {
        input.disabled = true;
        const res = await sendPayload(`/clans/${clanId}/announcements`, 'POST', { message: msg });
        input.disabled = false;
        
        if (res.error) {
            let errorMsg = res.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ";
            if(res.status === 429) errorMsg = "ดึงข้อมูลถี่เกินไป ระบบจำกัดการใช้งานชั่วคราว กรุณารอสักครู่";
            showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + errorMsg);
        } else {
            input.value = ''; 
            showCustomAlert("สำเร็จ", '✅ ' + "สำเร็จ");
            fetchClanData(clanId, true, true); 
        }
    } catch (e) {
        showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + e.message);
        if(input) input.disabled = false;
    }
};

window.tagPlayerInChat = (username) => {
    const input = document.getElementById('clan-chat-input');
    if (input) {
        // ถ้ามีข้อความอยู่แล้ว ให้เว้นวรรคก่อน แล้วใส่ @ชื่อ
        input.value += (input.value.length > 0 && !input.value.endsWith(' ') ? ' ' : '') + '@' + username + ' ';
        input.focus(); // โฟกัสที่ช่องแชทให้พร้อมพิมพ์ต่อทันที
    }
};

window.sendClanChatMessage = async (clanId) => {
    const input = document.getElementById('clan-chat-input');
    if (!input) return;
    const msg = input.value.trim();
    if (!msg) return;

    try {
        input.disabled = true;
        const res = await sendPayload(`/clans/${clanId}/chat`, 'POST', { message: msg });
        input.disabled = false;
        
        if (res.error) {
            let errorMsg = res.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ";
            if(res.status === 429) errorMsg = "ดึงข้อมูลถี่เกินไป ระบบจำกัดการใช้งานชั่วคราว กรุณารอสักครู่";
            showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + errorMsg);
        } else {
            input.value = ''; 
            input.focus();
            fetchClanData(clanId, true, true);
        }
    } catch (e) {
        showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + e.message);
        if(input) input.disabled = false;
    }
};

window.blockMemberFromList = async (clanId, playerId, username) => {
    const confirmed = await showCustomConfirm(
        "แจ้งเตือน",
        `ต้องการบล็อคผู้เล่น <span style="color:#ef4444; font-weight:bold;">${username}</span> หรือไม่?`,
        true 
    );
    if (!confirmed) return;

    try {
        const res = await sendPayload(`/clans/${clanId}/members/${playerId}/block`, 'POST', {});
        if (res.error) showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + (res.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ"));
        else {
            showCustomAlert("สำเร็จ", `✅ บล็อคผู้เล่น ${username} สำเร็จ`);
            fetchClanData(clanId, true, true); 
        }
    } catch (e) {
        showCustomAlert("ระบบขัดข้อง", '❌ ' + e.message);
    }
};

window.unblockMember = async (clanId, playerId) => {
    try {
        const res = await sendPayload(`/clans/${clanId}/members/${playerId}/unblock`, 'POST', {});
        if (res.error) showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + (res.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ"));
        else fetchClanData(clanId, true, true); 
    } catch (e) {
        showCustomAlert("ระบบขัดข้อง", '❌ ' + e.message);
    }
};

window.manualAddToBlocklist = async (clanId) => {
    const playerId = document.getElementById('manual-block-input').value.trim();
    if (!playerId) return showCustomAlert("แจ้งเตือน", 'กรุณาระบุ ID ผู้เล่น');
    if (!isUUID(playerId)) return showCustomAlert("แจ้งเตือน", 'รูปแบบ UUID ไม่ถูกต้อง');

    try {
        const res = await sendPayload(`/clans/${clanId}/members/${playerId}/block`, 'POST', {});
        if (res.error) showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + (res.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ"));
        else {
            showCustomAlert("สำเร็จ", `✅ บล็อค ID ${playerId} สำเร็จ`);
            document.getElementById('manual-block-input').value = '';
            fetchClanData(clanId, true, true);
        }
    } catch (e) {
        showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + e.message);
    }
};

window.kickMemberFromList = async (clanId, playerId, username) => {
    const confirmed = await showCustomConfirm(
        "แจ้งเตือน",
        `ต้องการเตะผู้เล่น <span style="color:#ef4444; font-weight:bold;">${username}</span> ออกจากแคลนหรือไม่?`,
        true 
    );
    if (!confirmed) return;

    try {
        const res = await sendPayload(`/clans/${clanId}/members/${playerId}/kick`, 'POST', {});
        if (res.error) {
             let errMsg = res.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ";
             if (res.status === 403) errMsg = 'Forbidden (ไม่มีสิทธิ์)';
             showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + errMsg);
        } else {
            showCustomAlert("สำเร็จ", `✅ เตะ ${username} ออกจากแคลนสำเร็จ`);
            fetchClanData(clanId, true, true);
        }
    } catch (e) {
        showCustomAlert("ระบบขัดข้อง", '❌ ' + e.message);
    }
};

window.toggleQuestFromList = async (clanId, playerId, currentStatus, btnElement) => {
    const newStatus = !currentStatus;
    const originalIcon = btnElement.innerText;
    const originalClass = btnElement.className;
    
    btnElement.innerText = 'sync';
    btnElement.className = 'material-icons quest-inline-icon loading';
    btnElement.style.pointerEvents = 'none'; 
    
    const res = await sendPayload(`/clans/${clanId}/members/${playerId}/participateInQuests`, 'PUT', { participateInQuests: newStatus });
    
    if (res.error) {
        btnElement.innerText = originalIcon;
        btnElement.className = originalClass;
        btnElement.style.pointerEvents = 'auto';
        showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + (res.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ"));
    } else {
        btnElement.innerText = newStatus ? 'check_circle' : 'cancel';
        btnElement.className = `material-icons quest-inline-icon clickable ${newStatus ? 'on' : 'off'}`;
        btnElement.style.pointerEvents = 'auto';
        btnElement.setAttribute('onclick', `event.stopPropagation(); window.toggleQuestFromList('${clanId}', '${playerId}', ${newStatus}, this)`);

        const change = newStatus ? 1 : -1;
        currentParticipatingCount += change;
        if(currentParticipatingCount < 0) currentParticipatingCount = 0;
        updatePricesClientSide();
        window.fetchClanData(clanId, true, true);
    }
};

function animateValue(obj, start, end, duration) {
    if (start === end) return;
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        obj.innerHTML = Math.floor(progress * (end - start) + start).toLocaleString();
        if (progress < 1) window.requestAnimationFrame(step);
    };
    window.requestAnimationFrame(step);
}

function updatePricesClientSide() {
    const n = currentParticipatingCount;
    const actionCost = 300 + (30 * n);
    document.querySelectorAll('.dynamic-action-price').forEach(el => {
        const currentVal = parseInt(el.innerText.replace(/,/g, '')) || 0;
        animateValue(el, currentVal, actionCost, 500);
    });
    document.querySelectorAll('.dynamic-buy-price').forEach(el => {
        const isGem = el.dataset.currency === 'gem';
        const cost = isGem ? (350 + 135 * n) : (2000 + 400 * n);
        const currentVal = parseInt(el.innerText.replace(/,/g, '')) || 0;
        animateValue(el, currentVal, cost, 500);
    });
}

window.editFlairFromList = async (clanId, playerId, currentFlair) => {
    const newFlair = await showCustomPrompt("แจ้งเตือน", 'ตั้งค่าฉายา:', currentFlair);
    if (newFlair === null) return; 

    try {
        const res = await sendPayload(`/clans/${clanId}/members/${playerId}/flair`, 'PUT', { flair: newFlair });
        if (res.error) showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + (res.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ"));
        else {
            showCustomAlert("สำเร็จ", '✅ ' + "สำเร็จ");
            fetchClanData(clanId, true, true);
        }
    } catch (e) {
        showCustomAlert("ระบบขัดข้อง", '❌ ' + e.message);
    }
};

window.toggleAllQuestParticipation = async (clanId, isParticipating) => {
    const actionTh = isParticipating ? 'เปิด' : 'ปิด';
    const confirmed = await showCustomConfirm(
        "แจ้งเตือน", 
        `ยืนยันการ <strong>${actionTh}</strong> เควสแคลนให้กับสมาชิกทุกคน?`, 
        !isParticipating 
    );
    if(!confirmed) return;

    try {
        const res = await sendPayload(`/clans/${clanId}/members/all/participateInQuests`, 'PUT', { participateInQuests: isParticipating });
        if (res.error) showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + (res.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ"));
        else {
            showCustomAlert("สำเร็จ", '✅ ' + "สำเร็จ");
            setTimeout(() => { fetchClanData(clanId, true, true); }, 1000); 
        }
    } catch (e) {
        showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + e.message);
    }
};

window.shuffleClanQuests = async (clanId) => {
    const confirmed = await showCustomConfirm(
        "สุ่มเควสใหม่",
        'ระบบจะหักเงินแคลน <strong>500 ทอง</strong><br>เพื่อทำการสุ่มเควสใหม่ ยืนยันหรือไม่?',
        false 
    );
    if (!confirmed) return;

    try {
        const res = await sendPayload(`/clans/${clanId}/quests/available/shuffle`, 'POST', {});
        if (res.error) showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + (res.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ"));
        else {
            showCustomAlert("สำเร็จ", '✅ ' + "สำเร็จ");
            fetchClanData(clanId, true, true); 
        }
    } catch (e) {
        showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + e.message);
    }
};

window.skipQuestWaitingTime = async (clanId) => {
    const confirmed = await showCustomConfirm("ข้ามเวลารอ", 'ยืนยันการใช้ทองข้ามเวลารอหรือไม่?', false);
    if (!confirmed) return;

    try {
        const res = await sendPayload(`/clans/${clanId}/quests/active/skipWaitingTime`, 'POST', {});
        if (res.error) showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + (res.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ"));
        else {
            showCustomAlert("สำเร็จ", '✅ ' + "สำเร็จ");
            fetchClanData(clanId, true, true);
        }
    } catch(e) {
        showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + e.message);
    }
};

window.claimQuestExtraTime = async (clanId) => {
    const confirmed = await showCustomConfirm("เพิ่มเวลา", 'ยืนยันการใช้ทองเพิ่มเวลาเควสหรือไม่?', false);
    if (!confirmed) return;

    try {
        const res = await sendPayload(`/clans/${clanId}/quests/active/claimTime`, 'POST', {});
        if (res.error) showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + (res.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ"));
        else {
            showCustomAlert("สำเร็จ", '✅ ' + "สำเร็จ");
            fetchClanData(clanId, true, true);
        }
    } catch(e) {
        showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + e.message);
    }
};

window.cancelActiveQuest = async (clanId) => {
    const confirmed = await showCustomConfirm("ยกเลิกเควส", 'ยืนยันการยกเลิกเควสที่กำลังทำอยู่หรือไม่?', true);
    if (!confirmed) return;

    try {
        const res = await sendPayload(`/clans/${clanId}/quests/active/cancel`, 'POST', {});
        if (res.error) showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + (res.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ"));
        else {
            showCustomAlert("สำเร็จ", '✅ ' + "สำเร็จ");
            fetchClanData(clanId, true, true);
        }
    } catch(e) {
        showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + e.message);
    }
};

window.claimClanQuest = async (clanId, questId, questTitle) => {
    const confirmed = await showCustomConfirm(
        "ซื้อเควส",
        `ยืนยันการซื้อเควส <strong>${questTitle}</strong> หรือไม่?`,
        false 
    );
    if (!confirmed) return;

    try {
        const res = await sendPayload(`/clans/${clanId}/quests/claim`, 'POST', { questId: questId });
        if (res.error) showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + (res.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ"));
        else {
            showCustomAlert("สำเร็จ", '✅ ' + "สำเร็จ");
            setTimeout(() => { fetchClanData(clanId, true, true); }, 3000);
        }
    } catch (e) {
        showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + e.message);
    }
};

// --- ฟังก์ชันส่งข้อมูลเพื่อตั้งเวลาซื้อเควสลงใน Database ---
window.scheduleQuest = async (clanId, questId, questTitle, questImageUrl) => {
    const msg = `${"ระบบจะทำการซื้อเควสนี้ให้อัตโนมัติทันทีที่แคลนว่างและมีเงินเพียงพอ<br><br><span style='color:#b91c1c; font-size:0.85rem; padding:10px; background:#fef2f2; border-radius:8px; display:inline-block; border:1px solid #fecaca; line-height: 1.5; text-align: left;'>⚠️ <b>ข้อชี้แจง:</b> เพื่อให้ระบบทำงานแทนคุณได้ตอนคุณปิดเว็บ API Key ของคุณจะถูกบันทึกไว้ในเซิร์ฟเวอร์ชั่วคราว<br>🛡️ <i>เราขอให้คำมั่นสัญญาว่าจะไม่มีการแอบดู หรือนำ API ของคุณไปใช้ทำอย่างอื่นโดยเด็ดขาดครับ</i></span><br><br>ยืนยันเข้าคิวสำหรับเควส:"} <br><strong style="color:var(--primary-color);">${questTitle}</strong>`;
    const targetTimeMs = await showSchedulePrompt("🤖 คิวซื้อเควสอัตโนมัติ", msg);
    if (targetTimeMs === null) return;

    const apiKey = localStorage.getItem('wolvesville_api_key');
    if (!apiKey) return showCustomAlert("แจ้งเตือน", "กรุณาใส่ API Key ในเมนู 'ตั้งค่า' ก่อนใช้งานครับ");

    // ✅ ดึงชื่อแคลน (จาก cache ก่อน ถ้าไม่มีค่อยยิง API)
    let clanName = 'Unknown Clan';
    let clanTag = '';

    if (currentClanDataCache?.info?.id === clanId) {
        clanName = currentClanDataCache.info.name || clanName;
        clanTag = currentClanDataCache.info.tag || '';
    } else {
        try {
            const info = await fetchData(`/clans/${clanId}/info`, false, false);
            if (info && !info.error) {
                clanName = info.name || clanName;
                clanTag = info.tag || '';
            }
        } catch (e) {
            console.warn('[scheduleQuest] cannot fetch clan info:', e);
        }
    }

    try {
        const res = await fetch(`${localServerUrl}/api/wolvesville`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                endpoint: '/api/schedule-quest',
                method: 'POST',
                clanId: clanId,
                clanName: clanName,          // ✅ ส่งชื่อแคลน
                clanTag: clanTag,            // ✅ ส่ง tag แคลน
                questId: questId, 
                questTitle: questTitle,
                questImageUrl: questImageUrl, // ✅ ส่งรูปเควส
                apiKey: apiKey,
                targetTime: targetTimeMs 
            })
        });

        const text = await res.text();
        console.log('[schedule-quest] status:', res.status, 'response:', text);

        if (res.ok) {
            const data = JSON.parse(text);
            const timeStr = targetTimeMs > 0 
                ? new Date(targetTimeMs).toLocaleString('th-TH') 
                : ('ทันทีที่แคลนว่าง');

            let scheduled = JSON.parse(localStorage.getItem(`wolvesville_scheduled_${clanId}`) || '[]');
            scheduled.push({
                questId: questId,
                questTitle: questTitle,
                questImageUrl: questImageUrl || 'https://via.placeholder.com/40',
                targetTime: targetTimeMs,
                scheduledAt: Date.now()
            });
            localStorage.setItem(`wolvesville_scheduled_${clanId}`, JSON.stringify(scheduled));

            showCustomAlert(
                "สำเร็จ", 
                `✅ ${"✅ บันทึกการตั้งเวลาสำเร็จ (ระบบจะรอเช็คและซื้อให้อัตโนมัติ)"}<br><br>` +
                `<span style="font-size:0.9rem; color:#64748b;">ระบบจะดำเนินการเมื่อ: <strong style="color:var(--primary-color);">${timeStr}</strong></span><br>` +
                `<span style="font-size:0.75rem; color:#94a3b8;">คิวทั้งหมดในระบบ: ${data.total_in_queue || '-'} รายการ</span>`
            );
            window.fetchClanData(clanId, true, true);
        } else {
            try {
                const err = JSON.parse(text);
                showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + (err.error || err.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ"));
            } catch {
                showCustomAlert("เกิดข้อผิดพลาด", `❌ Server Error ${res.status}: ${text}`);
            }
        }
    } catch (e) {
        showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + e.message);
    }
};

window.reloadActiveQuest = async (clanId, canEdit) => {
    const btn = document.getElementById('reload-quest-btn');
    if (btn) {
        btn.innerHTML = `<span class="material-icons loading-spinner" style="font-size:16px;">refresh</span>...`;
        btn.disabled = true;
    }
    // บังคับโหลดใหม่เต็มๆ 1 รอบ
    await window.fetchClanData(clanId, canEdit, false);
    if (btn) {
        btn.innerHTML = `<span class="material-icons" style="font-size:16px;">refresh</span> ${"โหลดข้อมูลใหม่"}`;
        btn.disabled = false;
    }
};

window.redeemApiHat = async () => {
    const confirmed = await showCustomConfirm(
        'Redeem API Hat',
        'ยืนยันการรับหมวก API สำหรับเจ้าของบอทหรือไม่?',
        false 
    );
    if (!confirmed) return;

    try {
        showCustomInfoModal('Loading...', `<div style="text-align:center; padding:30px;"><span class="material-icons loading-spinner" style="font-size:50px; color:#cbd5e1;">sync</span></div>`);
        const res = await sendPayload('/items/redeemApiHat', 'POST', {});
        document.querySelectorAll('.modal-overlay').forEach(el => el.remove());

        if (res.error) showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + (res.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ"));
        else showCustomAlert("สำเร็จ", '✅ ส่งไอเทมเข้ากระเป๋าในเกมของคุณเรียบร้อยแล้ว');
    } catch (e) {
        document.querySelectorAll('.modal-overlay').forEach(el => el.remove());
        showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + e.message);
    }
};

function isUUID(str) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
}

function formatMessage(msg) {
    return msg ? msg.replace(/\n/g, '<br>') : '-';
}

function linkify(text) {
    if (!text) return '';
    
    // 1. แปลง Discord Emojis แบบ Markdown: ![alt](url) หรือ [alt](url) ให้กลายเป็นแท็ก <img>
    text = text.replace(/!?\[([^\]]*)\]\((https:\/\/cdn\.discordapp\.com\/emojis\/[^\)]+)\)/g, '<img src="$2" alt="$1" title="$1" style="height: 1.5em; vertical-align: middle; display: inline-block; margin: 0 2px;">');
    
    // 2. แปลง Markdown Links ปกติ: [ข้อความ](url)
    text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\)]+)\)/g, '<a href="$2" target="_blank" style="color: var(--primary-color); text-decoration: underline;">$1</a>');
    
    // 3. แปลงข้อความตัวหนา: **ข้อความ**
    text = text.replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');
    
    // 4. แปลงข้อความขีดฆ่า: ~~ข้อความ~~
    text = text.replace(/~~([\s\S]+?)~~/g, '<del style="color: #94a3b8;">$1</del>');
    
    // 5. แปลง URL ทั่วไปให้กดคลิกได้ (โดยป้องกันไม่ให้ไปซ้ำซ้อนกับ URL ที่อยู่ในแท็ก <img> หรือ <a> ด้านบน)
    const urlRegex = /(?<!href="|src=")(https?:\/\/[^\s<]+)/g;
    text = text.replace(urlRegex, '<a href="$1" target="_blank" style="color: var(--primary-color); text-decoration: underline;">$1</a>');

    return text;
}

function formatDateThai(dateString) {
    if (!dateString) return '-';
    const loc = 'th-TH';
    return new Date(dateString).toLocaleString(loc, {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit'
    });
}

function getQuestResetTimeDisplay() {
    const now = new Date();
    let reset = new Date();
    const day = now.getDay();
    const diff = (day < 1) ? 1 : (1 + 7 - day) % 7; 
    const isTodayReset = diff === 0 && now.getHours() < 7;
    reset.setDate(now.getDate() + (isTodayReset ? 0 : diff)); 
    reset.setHours(7, 0, 0, 0); 
    if (reset < now) {
        reset.setDate(reset.getDate() + (diff === 0 ? 7 : 0));
        if (reset < now) reset.setDate(reset.getDate() + 7);
    }

    const timeDiff = reset - now;
    const d = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
    const h = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const m = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));

    const txt = `เควสจะรีเซ็ตในอีก ${d} วัน ${h} ชม. ${m} นาที`;
    return `<span id="quest-reset-timer" style="font-size:0.85rem; color:#64748b; font-weight:normal; display:flex; align-items:center; gap:4px; margin-top:4px;"><span class="material-icons" style="font-size:16px;">update</span> ${txt}</span>`;
}

function sendIncrementSignal(type) {
    if (type === 'visitors') return;
    
    fetch(`${localServerUrl}/api/wolvesville`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
            endpoint: '/api/stats/increment',
            method: 'POST',
            type: type 
        })
    }).catch(e => console.log('Stats error', e));
}

// **********************************************
// 6. API HANDLER
// **********************************************
async function fetchData(endpoint, isStatusCheck = false, isRequest = true) {
    const key = localStorage.getItem('wolvesville_api_key');
    if (!key) return { error: true, message: "กรุณาใส่ API Key ในเมนู 'ตั้งค่า' ก่อนใช้งานครับ" };

    const locale = 'th';
    let finalEndpoint = endpoint;
    if (locale === 'th' && !finalEndpoint.includes('locale=')) {
        finalEndpoint += (finalEndpoint.includes('?') ? '&' : '?') + 'locale=th';
    }

    try {
        const timestamp = new Date().getTime();
        const url = `${localServerUrl}/api/wolvesville?endpoint=${encodeURIComponent(finalEndpoint)}&apiKey=${encodeURIComponent(key)}&_t=${timestamp}`;
        const res = await fetch(url);
        
        if (res.ok) {
            if (isRequest) sendIncrementSignal('requests');
            return await res.json();
        } else {
            return { error: true, status: res.status };
        }
    } catch (e) {
        return { error: true, message: e.message };
    }
}

async function sendPayload(endpoint, method, payload) {
    const key = localStorage.getItem('wolvesville_api_key');
    if (!key) return { error: true, message: "กรุณาใส่ API Key ในเมนู 'ตั้งค่า' ก่อนใช้งานครับ" };

    const locale = 'th';
    let finalEndpoint = endpoint;
    if (locale === 'th' && !finalEndpoint.includes('locale=')) {
        finalEndpoint += (finalEndpoint.includes('?') ? '&' : '?') + 'locale=th';
    }

    const url = `${localServerUrl}/api/wolvesville`; 
    
    try {
        const res = await fetch(url, {
            method: 'POST', 
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                endpoint: finalEndpoint,
                apiKey: key,
                method: method,
                data: payload,
                body: payload,
                headers: { 'Content-Type': 'application/json' }
            })
        });
        
        if (res.ok) {
            sendIncrementSignal('requests');
            const text = await res.text();
            return text ? JSON.parse(text) : { success: true };
        } else {
            const txt = await res.text();
            return { error: true, status: res.status, message: txt };
        }
    } catch (e) {
        return { error: true, message: e.message };
    }
}

async function fetchTotalItemsCount(force = false) {
    if (!force && itemDataCache) return itemDataCache;

    if (isFetchingItems) return { count: '...', error: false };
    isFetchingItems = true;

    try {
        // วิ่งไปหา /items/total ที่เราเพิ่งเขียนดักไว้ใน api/index.js
        const res = await fetchData('/items/total', false, false);
        
        if (res && res.count !== undefined) {
             itemDataCache = { count: res.count, error: false };
        } else {
             itemDataCache = { count: '-', error: true };
        }
    } catch (e) {
        itemDataCache = { count: '-', error: true };
    }
    
    isFetchingItems = false;
    return itemDataCache;
}

// ประกาศตัวแปรเก็บกราฟไว้นอกฟังก์ชัน (ถ้ายังไม่มี)
let apiChartInstance = null;
let currentStatsRange = 'day';

async function fetchAndDisplayStatsOnly(range) {
    if (range) currentStatsRange = range;
    const rangeParam = currentStatsRange;

    try {
        const res = await fetch(
            `${localServerUrl}/api/wolvesville?endpoint=${encodeURIComponent('/api/stats/range')}&range=${rangeParam}`
        );
        const statsData = await res.json();

        if (statsData.error) return;

        const reqTodayEl = document.getElementById('requests-today-only');
        if (reqTodayEl) {
            const lastVal = statsData.data[statsData.data.length - 1] || 0;
            reqTodayEl.innerHTML = `<span style="font-size: 1rem; color: var(--primary-color); font-weight: bold;">
                <span class="material-icons" style="font-size: 16px; vertical-align: middle;">api</span> 
                ${lastVal.toLocaleString()} ครั้ง
            </span>`;
        }

        const ctxApi = document.getElementById('apiUsageChart');
        if (ctxApi) {
            ctxApi.style.display = 'block';

            const maintMsg = document.getElementById('api-maint-msg');
            if (maintMsg) maintMsg.remove();

            if (apiChartInstance) apiChartInstance.destroy();

            const labelMap = {
                minute: 'ปริมาณ Request (ครั้ง/นาที)',
                hour: 'ปริมาณ Request (ครั้ง/ชั่วโมง)',
                day: 'ปริมาณ Request (ครั้ง/วัน)',
                month: 'ปริมาณ Request (ครั้ง/วัน)',
                year: 'ปริมาณ Request (ครั้ง/เดือน)',
                all: 'ปริมาณ Request (ครั้ง/ปี)'
            };

            const isDarkChart = document.documentElement.getAttribute('data-theme') === 'dark';
            const chartGridColor = isDarkChart ? 'rgba(148, 163, 184, 0.14)' : '#f1f5f9';
            const chartTickColor = isDarkChart ? '#94a3b8' : '#64748b';

            apiChartInstance = new Chart(ctxApi, {
                type: 'line',
                data: {
                    labels: statsData.labels,
                    datasets: [{
                        label: labelMap[rangeParam] || 'Requests',
                        data: statsData.data,
                        borderColor: '#6366f1',
                        backgroundColor: 'rgba(99, 102, 241, 0.18)',
                        borderWidth: 2,
                        fill: true,
                        tension: 0.4,
                        pointBackgroundColor: '#4f46e5',
                        pointBorderColor: '#fff',
                        pointBorderWidth: 2,
                        pointRadius: rangeParam === 'minute' ? 0 : 4,
                        pointHoverRadius: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            backgroundColor: 'rgba(15, 23, 42, 0.92)',
                            titleFont: { size: 13, family: 'Kanit' },
                            bodyFont: { size: 14, family: 'Kanit', weight: 'bold' },
                            padding: 10,
                            displayColors: false
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            grid: { color: chartGridColor, borderDash: [5, 5] },
                            ticks: { font: { family: 'Kanit' }, color: chartTickColor }
                        },
                        x: {
                            grid: { display: false },
                            ticks: {
                                font: { family: 'Kanit' },
                                color: chartTickColor,
                                maxRotation: rangeParam === 'minute' ? 0 : 45,
                                autoSkip: true,
                                maxTicksLimit: rangeParam === 'minute' ? 6 : 12
                            }
                        }
                    },
                    interaction: { intersect: false, mode: 'index' }
                }
            });
        }
    } catch (e) {
        console.error('Error fetching and rendering chart:', e);
    }
}

function renderGlobalAnnouncements(data) {
    let container = document.getElementById('global-announcements-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'global-announcements-container';
        container.style.marginTop = '32px';
        const dashboardPage = document.getElementById('dashboard');
        if (dashboardPage) dashboardPage.appendChild(container);
        else return;
    }

    const buildList = (title, icon, items, color) => {
        if (!items || items.length === 0) return '';
        let html = `
            <div class="v2-news-col">
                <div class="v2-news-col-head" style="--news-accent:${color};">
                    <span class="v2-news-icon"><span class="material-icons">${icon}</span></span>
                    <h3>${title}</h3>
                    <span class="v2-news-count">${items.length}</span>
                </div>
                <div class="v2-news-list clan-scroll-area">
        `;
        
        items.forEach(item => {
            let imgHtml = '';
            if (item.attachments && item.attachments.length > 0) {
                const att = item.attachments[0];
                imgHtml = `<img src="${att.url}" referrerpolicy="no-referrer" class="v2-news-img" onclick="window.openImageViewer && window.openImageViewer('${att.url}')" loading="lazy">`;
            }
            
            html += `
                <div class="v2-news-item" style="--news-accent:${color};">
                    <div class="v2-news-meta">
                        <strong class="v2-news-author">@${item.author?.username || 'System'}</strong>
                        <span class="v2-news-time">${formatDateThai(item.timestamp)}</span>
                    </div>
                    <div class="v2-news-body">${linkify(item.content)}</div>
                    ${imgHtml}
                </div>
            `;
        });
        
        html += `</div></div>`;
        return html;
    };

    const annHtml = buildList('ประกาศ', 'campaign', data.announcements, '#6366f1');
    const changeHtml = buildList('อัปเดตระบบ', 'update', data.changelogs, '#f59e0b');
    const eventsHtml = buildList('กิจกรรม Discord', 'event', data.discordEvents, '#a855f7');

    container.innerHTML = `
        <div class="v2-section-head" style="margin-top: 28px; margin-bottom: 16px;">
            <h2 style="display:flex; align-items:center; gap:8px; font-size:1.25rem;">
                <span class="material-icons" style="color: var(--primary-color);">newspaper</span>
                ข่าวสารและอัปเดตเซิร์ฟเวอร์
            </h2>
        </div>
        <div class="v2-news-grid">
            ${annHtml || ''}
            ${changeHtml || ''}
            ${eventsHtml || ''}
        </div>
    `;
}

// **********************************************
// 7. DASHBOARD & PLAYER LOGIC
// **********************************************

async function fetchAndDisplayData() {
    await fetchAndDisplayStatsOnly();
    if(availableItems) availableItems.textContent = '...';
    
    // สร้างจุดสถานะสีเหลืองสำหรับตอนโหลด
    const loadingDot = `<span style="display:inline-block; width:12px; height:12px; border-radius:50%; background-color:#f59e0b; margin-right:8px; vertical-align:middle; box-shadow: 0 1px 3px rgba(245,158,11,0.3);"></span>`;
    if(apiStatusText) apiStatusText.innerHTML = loadingDot + "กำลังตรวจสอบ..." + '<span class="material-icons loading-spinner icon-no-bg" style="font-size:18px; vertical-align:middle; margin-left:8px; color:#64748b;">sync</span>';
    if(apiStatusDot) apiStatusDot.style.display = 'none';

    const check = await fetchData('/announcements', true, false);
    
    // ปุ่มรีเฟรชข้อมูล
    const refreshBtnHtml = `<span class="material-icons refresh-btn" style="cursor:pointer; vertical-align:middle; color:var(--primary-color); transition: transform 0.2s;" onmouseover="this.style.transform='rotate(180deg)'" onmouseout="this.style.transform='none'" onclick="fetchAndDisplayData()" title="${'รีเช็คสถานะการเชื่อมต่อ'}">refresh</span>`;

    if (!check.error) {
        // 🟢 จุดสีเขียวมรกต สำหรับสถานะ 200 ปกติ
        const successDot = `<span style="display:inline-block; width:12px; height:12px; border-radius:50%; background-color:#10b981; margin-right:8px; vertical-align:middle; box-shadow: 0 1px 3px rgba(16,185,129,0.3);"></span>`;
        if(apiStatusText) {
            apiStatusText.innerHTML = successDot + ('ออนไลน์ (HTTP 200)') + refreshBtnHtml;
        }
        
        const items = await fetchTotalItemsCount();
        if(availableItems) {
             availableItems.innerHTML = items.error ? 'Error' : items.count.toLocaleString();
        }
        renderGlobalAnnouncements(check);
        fetchAndCacheRoles();
    } else {
        // กำหนดสีของจุดตามรหัส Error
        let dotColor = '#D32F2F'; // สีแดง (Unknown)
        let statusMessage = 'เชื่อมต่อไม่ได้';

        if (check.status === 401) {
            dotColor = '#f59e0b'; // สีส้ม
            statusMessage = 'API Key ไม่ถูกต้อง';
        } else if (check.status === 429) {
            dotColor = '#a855f7'; // สีม่วง
            statusMessage = 'เรียกข้อมูลถี่เกินไป';
        } else if (check.status >= 500) {
            dotColor = '#991b1b'; // สีแดงเข้ม
            statusMessage = 'เซิร์ฟเวอร์มีปัญหา';
        } else if (check.status === 403) {
            dotColor = '#ef4444'; // สีแดง
            statusMessage = 'ไม่มีสิทธิ์เข้าถึง';
        } else if (check.status === 404) {
            dotColor = '#64748b'; // สีเทา
            statusMessage = 'ไม่พบข้อมูล';
        }

        const errorDot = `<span style="display:inline-block; width:12px; height:12px; border-radius:50%; background-color:${dotColor}; margin-right:8px; vertical-align:middle; box-shadow: 0 1px 3px rgba(0,0,0,0.2);"></span>`;
        
        const errStr = check.status ? `HTTP ${check.status}` : 'Unknown Error';
        if(apiStatusText) {
            apiStatusText.innerHTML = errorDot + `${statusMessage} (${errStr})` + refreshBtnHtml;
        }
        if(availableItems) availableItems.textContent = '-';
    }
}

async function searchAndDisplayPlayer() {
    window.searchAndDisplayPlayer = searchAndDisplayPlayer;
    const input = usernameInput.value.trim();
    if (!input) return;
    if (!localStorage.getItem('wolvesville_api_key')) {
        return showCustomAlert("แจ้งเตือน", "กรุณาใส่ API Key ในเมนู 'ตั้งค่า' ก่อนใช้งานครับ");
    }

    currentPlayerRequestId++;
    const reqId = currentPlayerRequestId;

    const isEn = false;

    playerProfileContainer.innerHTML = `
        <div style="text-align:center; padding:60px 20px; background:white; border-radius:var(--radius-lg); border:1px solid #e2e8f0; box-shadow:var(--shadow-sm); margin-top:20px; animation: fadeIn 0.3s ease-out;">
            <span class="material-icons loading-spinner" style="font-size:60px; color:var(--primary-color);">autorenew</span>
            <h3 style="color:#1e293b; margin:top:20px; font-size:1.3rem;">${isEn ? 'Searching...' : 'กำลังค้นหาข้อมูล...'}</h3>
            <p style="color:#64748b; font-size:0.95rem; margin-top:5px;">${isEn ? 'Fetching data for' : 'กำลังดึงข้อมูลของ'} <strong style="color:var(--primary-color);">${escapeJsString(input)}</strong></p>
        </div>
    `;

    let id = input;
    if (!isUUID(input)) {
        const search = await fetchData(`/players/search?username=${encodeURIComponent(input)}`);
        if (reqId !== currentPlayerRequestId) return;

        if (search && !search.error && search.length) id = search[0].id;
        else if (search && search.id) id = search.id;
        else {
            playerProfileContainer.innerHTML = `
                <div class="empty-state" style="border-color: #fecaca; background: #fef2f2; margin-top:20px;">
                    <span class="material-icons" style="color: #ef4444; font-size: 60px;">person_off</span>
                    <h3 style="color: #991b1b; margin:10px 0; font-size:1.3rem;">${isEn ? 'Player Not Found' : 'ไม่พบผู้เล่น'}</h3>
                    <p style="color: #ef4444; font-size:0.95rem;">${isEn ? 'Could not find username' : 'ไม่พบข้อมูลของชื่อ'} <strong>${escapeJsString(input)}</strong></p>
                </div>
            `;
            return;
        }
    }

    const data = await fetchData(`/players/${id}`);
    if (reqId !== currentPlayerRequestId) return;

    if (data && !data.error) {
        await fetchAndCacheRoles();
        if (data.clanId) {
            const clan = await fetchData(`/clans/${data.clanId}/info`);
            if (reqId !== currentPlayerRequestId) return;
            if (!clan.error) {
                data.clanName = clan.name;
                data.clanTag = clan.tag;
            }
        }
        if (reqId !== currentPlayerRequestId) return;
        renderPlayerProfile(data);
    } else {
        playerProfileContainer.innerHTML = `
            <div class="empty-state" style="border-color: #fecaca; background: #fef2f2; margin-top:20px;">
                <span class="material-icons" style="color: #ef4444; font-size: 60px;">error_outline</span>
                <h3 style="color: #991b1b; margin:10px 0; font-size:1.3rem;">${isEn ? 'Fetch Failed' : 'ดึงข้อมูลล้มเหลว'}</h3>
                <p style="color: #ef4444; font-size:0.95rem;">${data.message || "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ"}</p>
            </div>
        `;
    }
    fetchAndDisplayStatsOnly();
}

function renderPlayerProfile(data) {
    const stats = data.gameStats || {};
    const roles = data.roleCards || [];
    
    const total = (stats.totalWinCount||0) + (stats.totalLoseCount||0) + (stats.totalTieCount||0);
    const winRate = total > 0 ? ((stats.totalWinCount/total)*100).toFixed(1) : 0;
    const wrNum = parseFloat(winRate) || 0;
    const donutRadius = 38;
    const donutCirc = 2 * Math.PI * donutRadius;
    const donutOffset = donutCirc * (1 - Math.min(100, Math.max(0, wrNum)) / 100);
    
    const bestSkill = data.rankedSeasonMaxSkill || 0;
    const bestRank = data.rankedSeasonBestRank || 0;
    const playedSeasons = data.rankedSeasonPlayedCount || 0;
    const currentSkill = data.rankedSeasonSkill; 

    const hasRankedData = bestSkill > 0 || bestRank > 0 || playedSeasons > 0;
    
    let rankContentHtml = `<div style="padding:26px 10px; text-align:center;" class="gg-muted">${"ไม่มีข้อมูลโหมดจัดอันดับ"}</div>`;

    if (hasRankedData) {
        rankContentHtml = `
            ${currentSkill > 0 ? `<div class="stat-row"><span class="stat-label">คะแนนซีซั่นปัจจุบัน</span><span class="stat-val" style="color:var(--primary-color); font-size:1.05rem;">${currentSkill.toLocaleString()} SP</span></div>` : ''}
            <div class="stat-row"><span class="stat-label">คะแนนสูงสุดรวม</span><span class="stat-val">${bestSkill > 0 ? bestSkill.toLocaleString() : '-'}</span></div>
            <div class="stat-row"><span class="stat-label">อันดับจบซีซั่นสูงสุด</span><span class="stat-val">${bestRank > 0 ? '#' + bestRank.toLocaleString() : '-'}</span></div>
            <div class="stat-row"><span class="stat-label">ซีซั่นที่เข้าร่วม</span><span class="stat-val">${playedSeasons > 0 ? playedSeasons.toLocaleString() : '-'}</span></div>
        `;
    }

    const calcWR = (w, l) => { const t = (w||0)+(l||0); return t > 0 ? ((w/t)*100).toFixed(0) : 0; };
    const vilWR = calcWR(stats.villageWinCount, stats.villageLoseCount);
    const wolfWR = calcWR(stats.werewolfWinCount, stats.werewolfLoseCount);
    const voteWR = calcWR(stats.votingWinCount, stats.votingLoseCount);

    const statusData = getPlayerStatusData(data);
    const statusBadge = `<span class="status-badge ${statusData.cssClass}"><span class="material-icons">${statusData.icon}</span> ${statusData.text}</span>`;
    const bgStyle = getProfileColorStyle(data);

    let clanHtml = '';
    if (data.clanName) clanHtml = `<button type="button" class="gg-clan-chip" onclick="window.goToClanSearch('${data.clanId}')" title="คลิกเพื่อดูแคลนนี้"><span class="material-icons" style="font-size:15px;">shield</span>[${data.clanTag||'CLAN'}] ${data.clanName}</button>`;
    else if (data.clanId) clanHtml = `<button type="button" class="gg-clan-chip" onclick="window.goToClanSearch('${data.clanId}')" title="คลิกเพื่อดูแคลนนี้"><span class="material-icons" style="font-size:15px;">shield</span>Clan ID</button>`;

    const achievements = stats.achievements || [];
    const topRoles = achievements
        .sort((a, b) => b.level - a.level || b.points - a.points)
        .slice(0, 3)
        .map(a => {
            const rData = rolesCache.get(a.roleId) || {};
            const rName = rData.name || a.roleId.replace(/-/g,' ').toUpperCase();
            return `
                <div class="achievement-tag">
                    <strong>${rName}</strong>
                    <span class="achievement-lvl">Lv.${a.level}</span>
                </div>
            `;
        }).join('');

    const cardsHtml = roles.map(c => {
        const roleData = rolesCache.get(c.roleId1) || {};
        const roleName = roleData.name || c.roleId1.replace(/-/g,' ').toUpperCase();
        
        let roleIconHtml = `<span class="material-icons" style="color:rgba(255,255,255,0.85);">style</span>`;
        if (roleData.image && roleData.image.url) {
            roleIconHtml = `<img src="${roleData.image.url}" referrerpolicy="no-referrer" style="width: 44px; height: 44px; object-fit: contain; filter: drop-shadow(0px 3px 5px rgba(0,0,0,0.45));">`;
        }

        const advancedList = (c.roleIdsAdvanced || [])
            .map(id => {
                const advData = rolesCache.get(id) || {};
                const advName = advData.name || id.replace(/-/g, ' ');
                return `<span class="v2-chip">${advName}</span>`;
            })
            .join('');

        return `
        <div class="game-card">
            <div class="card-top rarity-${c.rarity}">
                ${roleIconHtml}
            </div>
            <div class="card-body">
                <div class="card-title">${roleName}</div>
                <div class="card-subtitle">${c.rarity}</div>
                ${advancedList ? `<div style="margin-bottom:8px; display:flex; flex-wrap:wrap; justify-content:center; gap:4px;">${advancedList}</div>` : ''}
                <ul class="ability-list">${[c.abilityId1,c.abilityId2,c.abilityId3,c.abilityId4].filter(x=>x).map(a=>`<li class="ability-item">${a.replace(/-/g,' ')}</li>`).join('')}</ul>
            </div>
        </div>
    `}).join('');

    playerProfileContainer.innerHTML = `
        <div class="gg-player-hero">
            <div class="gg-player-banner-bar" style="background: ${bgStyle};"></div>
            <div class="gg-player-hero-body">
                <div class="gg-avatar-frame">
                    <img src="${data.equippedAvatar?.url || (data.profileIconId ? `https://cdn-avatars.wolvesville.com/${data.profileIconId}` : 'https://via.placeholder.com/150')}" class="gg-avatar-img" style="background: ${bgStyle};">
                    <div class="gg-lvl-pill">LV.${data.level}</div>
                </div>

                <div class="gg-player-identity">
                    <div class="gg-player-title-row">
                        <h3 class="gg-player-username">${data.username}</h3>
                        ${clanHtml}
                    </div>
                    <div class="gg-player-badges">
                        ${statusBadge}
                        <span class="gg-rose-chip"><span class="material-icons">favorite</span> รับ ${data.receivedRosesCount?.toLocaleString() || 0}</span>
                        <span class="gg-rose-chip"><span class="material-icons">volunteer_activism</span> ส่ง ${data.sentRosesCount?.toLocaleString() || 0}</span>
                    </div>
                    <div class="gg-player-bio">"${formatMessage(data.personalMessage)}"</div>
                    <div class="gg-player-meta-line">
                        <span class="gg-id-pill" onclick="navigator.clipboard?.writeText('${data.id}')" title="คลิกเพื่อคัดลอก Player ID">ID: ${data.id}</span>
                        <span>เข้าร่วม: ${formatDateThai(data.creationTime)}</span>
                        <span>ออนไลน์ล่าสุด: ${formatDateThai(data.lastOnline)}</span>
                    </div>
                </div>

                ${data.profileImageUrl ? `
                <div class="gg-player-photo">
                    <img src="${data.profileImageUrl}" onclick="window.openImageViewer && window.openImageViewer('${data.profileImageUrl}')" referrerpolicy="no-referrer" alt="Profile Photo">
                </div>
                ` : ''}
            </div>
        </div>

        <div class="gg-tracker-grid">
            <div class="gg-tracker-card">
                <h4><span class="material-icons">donut_large</span> ภาพรวมการเล่น</h4>
                <div class="gg-wr-flex">
                    <div class="gg-donut-wrap">
                        <svg viewBox="0 0 96 96">
                            <circle cx="48" cy="48" r="${donutRadius}" fill="none" stroke="var(--bg-subtle)" stroke-width="9"></circle>
                            <circle cx="48" cy="48" r="${donutRadius}" fill="none" stroke="var(--success)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${donutCirc}" stroke-dashoffset="${donutOffset}"></circle>
                        </svg>
                        <div class="gg-donut-center">
                            <span class="gg-donut-pct">${winRate}%</span>
                            <span class="gg-donut-sub">WIN RATE</span>
                        </div>
                    </div>
                    <div class="gg-wlt-list">
                        <div class="gg-wlt-row"><span>ทั้งหมด</span><strong>${total.toLocaleString()} เกม</strong></div>
                        <div class="gg-wlt-row"><span>ชนะ / แพ้</span><strong><span style="color:var(--success)">${(stats.totalWinCount||0).toLocaleString()}W</span> / <span style="color:var(--danger)">${(stats.totalLoseCount||0).toLocaleString()}L</span></strong></div>
                        <div class="gg-wlt-row"><span>เวลาเล่นรวม</span><strong>${((stats.totalPlayTimeInMinutes||0)/60).toFixed(1)} ชม.</strong></div>
                    </div>
                </div>
                ${topRoles ? `<div class="gg-top-roles">${topRoles}</div>` : ''}
            </div>

            <div class="gg-tracker-card">
                <h4><span class="material-icons">emoji_events</span> สถิติ Ranked</h4>
                ${rankContentHtml}
            </div>

            <div class="gg-tracker-card">
                <h4><span class="material-icons">military_tech</span> อัตราชนะแยกตามทีม</h4>
                <div class="progress-container">
                    <div class="progress-label"><span>ทีมชาวบ้าน (Village)</span><span>${vilWR}%</span></div>
                    <div class="progress-track"><div class="progress-fill fill-win" style="width:${vilWR}%"></div></div>
                </div>
                <div class="progress-container">
                    <div class="progress-label"><span>ทีมหมาป่า (Werewolf)</span><span>${wolfWR}%</span></div>
                    <div class="progress-track"><div class="progress-fill fill-wolf" style="width:${wolfWR}%"></div></div>
                </div>
                <div class="progress-container">
                    <div class="progress-label"><span>ทีมโหวต / เดี่ยว</span><span>${voteWR}%</span></div>
                    <div class="progress-track"><div class="progress-fill fill-solo" style="width:${voteWR}%"></div></div>
                </div>
            </div>
        </div>

        ${roles.length ? `<h3 class="gg-sub-heading"><span class="material-icons">style</span> การ์ดบทบาท (${roles.length})</h3><div class="role-cards-wrapper">${cardsHtml}</div>` : ''}
    `;
}

// **********************************************
// 8. CLAN MANAGER LOGIC
// **********************************************

async function fetchMyClan() {
    if (!localStorage.getItem('wolvesville_api_key')) return showCustomAlert("แจ้งเตือน", "กรุณาใส่ API Key ในเมนู 'ตั้งค่า' ก่อนใช้งานครับ");
    stopClanPolling();
    
    currentClanRequestId++;
    const reqId = currentClanRequestId;
    
    clanContentContainer.innerHTML = `
        <div class="loading-container">
            <div style="font-size:36px; margin-bottom:10px;">🛡️</div>
            <h3 style="color:#1e293b; margin:0;">${"กำลังดึงข้อมูลแคลนของคุณ..."}</h3>
            <div class="loading-bar-track"><div class="loading-bar-fill" style="width: 5%;"></div></div>
        </div>
    `;
    
    const authRes = await fetchData('/clans/authorized');
    if (reqId !== currentClanRequestId) return;

    if (authRes.error || !authRes.length) {
        clanContentContainer.innerHTML = `<div style="text-align:center; color:red; padding:30px;">${"❌ บัญชีนี้ยังไม่ได้เข้าร่วมแคลนใดๆ"}</div>`;
        return;
    }
    
    const myClanId = authRes[0].id;
    await fetchClanData(myClanId, true, false, reqId);
    if (reqId !== currentClanRequestId) return; 
    startClanPolling(myClanId, true);
}

async function searchClan() {
    stopClanPolling();
    const inputVal = clanNameInput.value.trim();
    if (!inputVal) return;
    
    currentClanRequestId++;
    const reqId = currentClanRequestId;
    
    clanContentContainer.innerHTML = `
        <div class="loading-container">
            <div style="font-size:36px; margin-bottom:10px;">🔍</div>
            <h3 style="color:#1e293b; margin:0;">${"กำลังค้นหาแคลน..."}</h3>
            <div class="loading-bar-track"><div class="loading-bar-fill" style="width: 10%;"></div></div>
        </div>
    `;
    
    let targetClanId = null;

    if (isUUID(inputVal)) {
        const infoRes = await fetchData(`/clans/${inputVal}/info`);
        if (reqId !== currentClanRequestId) return;
        if (!infoRes.error && infoRes.id) {
            targetClanId = infoRes.id;
        }
    } else {
        const searchRes = await fetchData(`/clans/search?name=${encodeURIComponent(inputVal)}`);
        if (reqId !== currentClanRequestId) return;
        if (!searchRes.error && searchRes.length > 0) {
            targetClanId = searchRes[0].id;
        }
    }
    
    if (!targetClanId) {
        clanContentContainer.innerHTML = `
            <div class="empty-state" style="border-color: #fecaca; background: #fef2f2; margin-top:20px;">
                <span class="material-icons" style="color: #ef4444; font-size: 60px;">group_off</span>
                <h3 style="color: #991b1b; margin:10px 0; font-size:1.3rem;">${"❌ ไม่พบแคลนที่คุณค้นหา"}</h3>
                <p style="color: #ef4444; font-size:0.95rem;">${'ไม่พบข้อมูลของแคลน'} <strong>${escapeJsString(inputVal)}</strong></p>
            </div>
        `;
        return;
    }
    
    await fetchClanData(targetClanId, false, false, reqId);
}

function startClanPolling(clanId, isMyClan) {
    if (clanPollingInterval) clearInterval(clanPollingInterval);
    currentViewingClanId = clanId;
    isCurrentViewMyClan = isMyClan;
    isFirstRender = true;
    bgTickCounter = 0;
    console.log("[อัปเดตอัตโนมัติ] โหมด Real-time ทำงานแล้ว");
    
    clanPollingInterval = setInterval(() => {
        if (document.visibilityState === 'visible') {
            // เช็คว่าปล่อยจอนิ่ง (Idle) เกิน 3 นาที (180,000 ms) หรือไม่
            const isIdle = (Date.now() - lastUserActivityTime) > 180000;
            
            // ถ้า Idle ให้ข้ามการยิง API ไปเลย ยกเว้นครบทุกๆ 20 รอบ (60 วินาที) ค่อยดึงทีนึง
            if (isIdle && bgTickCounter % 20 !== 0) {
                bgTickCounter++;
                return; 
            }

            currentClanRequestId++;
            fetchClanData(clanId, isMyClan, true, currentClanRequestId); 
        }
    }, 3000); 
}

function stopClanPolling() {
    if (clanPollingInterval) {
        clearInterval(clanPollingInterval);
        clanPollingInterval = null;
    }
    if (inlineQfeeTimerInterval) {
        clearInterval(inlineQfeeTimerInterval);
        inlineQfeeTimerInterval = null;
    }
    currentViewingClanId = null;
    isFirstRender = true;
    bgTickCounter = 0;
}

// 🌟 ปรับปรุงระบบ Fetch แบบ Real-time Optimization & Tiered Polling
async function fetchClanData(clanId, isMyClan = false, isBackground = false, reqId = null) {
    const totalSteps = isMyClan ? 14 : 9; 
    let currentStep = 0;

    if (reqId === null) {
        currentClanRequestId++;
        reqId = currentClanRequestId;
    }

    const progressLabels = {
        load_init: "กำลังเตรียมระบบ...",
        load_info: "กำลังดึงข้อมูลพื้นฐาน...",
        load_members: "กำลังดึงรายชื่อสมาชิก...",
        load_quests: "กำลังดึงข้อมูลเควสปัจจุบัน...",
        load_chat: "กำลังดึงประวัติแชท...",
        load_logs: "กำลังดึงบันทึกกิจกรรม...",
        load_ledger: "กำลังดึงบัญชีแคลน...",
        load_history: "กำลังดึงประวัติเควสย้อนหลัง...",
        load_ann: "กำลังดึงประกาศแคลน...",
        load_blocklist: "กำลังตรวจสอบแบล็คลิสต์...",
        load_blocked_p: "กำลังประมวลผลคนถูกบล็อค...",
        load_avail_q: "กำลังตรวจสอบเควสที่ซื้อได้...",
        load_votes: "กำลังดึงข้อมูลการโหวต...",
        load_avatars: "กำลังโหลดรูปโปรไฟล์",
        load_dash: "กำลังสร้างหน้าแดชบอร์ด..."
    };

    const updateProgress = (textKey, extraText = '') => {
        if (reqId !== currentClanRequestId) return; 
        if(!isBackground) {
            currentStep++;
            const percent = Math.min(100, Math.round((currentStep / totalSteps) * 100));
            const loadingMsg = (progressLabels[textKey] || textKey) + extraText;
            clanContentContainer.innerHTML = `
                <div class="loading-container">
                    <div style="font-size:36px; margin-bottom:10px; animation: bounce 1s infinite;">🛡️</div>
                    <h3 style="color:#1e293b; margin:0; margin-bottom: 10px;">${"กำลังโหลดข้อมูลแคลน..."}</h3>
                    <div style="color:var(--primary-color); font-weight:500; font-size:0.95rem; margin-bottom: 5px;">${loadingMsg}</div>
                    <div class="loading-bar-track"><div class="loading-bar-fill" style="width: ${percent}%;"></div></div>
                    <div style="color:#64748b; font-size:0.8rem;">${percent}%</div>
                </div>
            `;
        }
    };

    if (reqId !== currentClanRequestId) return;
    
    let info, membersRaw, quests, chat, logs, ledger, history, announcements, blockedMembers, availableQuests, votesData;
    
    if (!isBackground) {
        isFirstRender = true;
        bgTickCounter = 0;
        updateProgress('load_init');
        await Promise.all([fetchAndCacheEmojis(), fetchAndCacheAvatarItems()]);
        if (reqId !== currentClanRequestId) return; 

        // -- FULL FETCH LOOP (ดึงข้อมูลทั้งหมดตอนโหลดครั้งแรก) --
        updateProgress('load_info');
        info = await fetchData(`/clans/${clanId}/info`);
        if (reqId !== currentClanRequestId) return; 
        if (info.error) {
            clanContentContainer.innerHTML = `<div style="text-align:center; color:red; padding:30px;">Error: ${info.message}</div>`;
            return;
        }

        updateProgress('load_members');
        membersRaw = await fetchData(`/clans/${clanId}/members/detailed`);
        if (reqId !== currentClanRequestId) return;
        if (membersRaw.error) membersRaw = await fetchData(`/clans/${clanId}/members`);
        if (reqId !== currentClanRequestId) return;
        
        updateProgress('load_quests');
        quests = await fetchData(`/clans/${clanId}/quests/active`);
        if (reqId !== currentClanRequestId) return;

        updateProgress('load_chat');
        chat = await fetchData(`/clans/${clanId}/chat`);
        if (reqId !== currentClanRequestId) return;

        updateProgress('load_logs');
        logs = await fetchData(`/clans/${clanId}/logs`);
        if (reqId !== currentClanRequestId) return;

        updateProgress('load_ledger');
        ledger = await fetchData(`/clans/${clanId}/ledger`);
        if (reqId !== currentClanRequestId) return;

        updateProgress('load_history');
        history = await fetchData(`/clans/${clanId}/quests/history`);
        if (reqId !== currentClanRequestId) return;

        updateProgress('load_ann');
        announcements = await fetchData(`/clans/${clanId}/announcements`);
        if (reqId !== currentClanRequestId) return;

        blockedMembers = { error: true };
        availableQuests = { error: true };
        votesData = { error: true }; 

        if (isMyClan) {
            updateProgress('load_blocklist');
            const blocklistRes = await fetchData(`/clans/${clanId}/blocklist`);
            if (reqId !== currentClanRequestId) return;

            if (!blocklistRes.error && Array.isArray(blocklistRes)) {
                const extractId = (item) => typeof item === 'string' ? item : (item.playerId || item.id || item.targetPlayerId);
                const playersData = [];
                updateProgress('load_blocked_p');
                for (const item of blocklistRes.slice(0, 50)) {
                    if (reqId !== currentClanRequestId) return; 
                    const pid = extractId(item);
                    if (pid) playersData.push(await fetchData(`/players/${pid}`));
                    else playersData.push({ error: true });
                }
                if (reqId !== currentClanRequestId) return;

                blockedMembers = playersData.map((p, idx) => {
                    const originalId = extractId(blocklistRes[idx]) || 'Unknown';
                    if (p.error) return { id: originalId, username: 'Unknown', error: true };
                    return p;
                });
            } else {
                 blockedMembers = blocklistRes;
            }

            updateProgress('load_avail_q');
            availableQuests = await fetchData(`/clans/${clanId}/quests/available`);
            if (reqId !== currentClanRequestId) return;
            if (Array.isArray(availableQuests)) availableQuests.forEach(q => questDetailsCache.set(q.id, q));

            updateProgress('load_votes');
            votesData = await fetchData(`/clans/${clanId}/quests/votes`);
            if (reqId !== currentClanRequestId) return;
            clanVotesCache = votesData;
        }
        
        // Save to cache for Background Polling
        currentClanDataCache = {
            info: info,
            membersRaw: membersRaw,
            quests: quests, 
            chat: chat,     
            logs: logs,     
            ledger: ledger,
            history: history,
            announcements: announcements,
            blockedMembers: blockedMembers,
            availableQuests: availableQuests,
            votesData: votesData 
        };

    } else {
        // -- LIGHT FETCH LOOP (Tiered Polling Optimization) --
        bgTickCounter++;
        
        // แบ่งรอบความถี่การยิง API (Tick ละ 3 วินาที)
        const isFastTick = (bgTickCounter % 2 === 0);  // แชท, ทองแคลน: ดึงทุก 6 วินาที
        const isMedTick = (bgTickCounter % 5 === 0);   // เควสปัจจุบัน, Logs: ดึงทุก 15 วินาที
        const isSlowTick = (bgTickCounter % 10 === 0); // รายชื่อ, Ledger, ร้านเควส, โหวต: ดึงทุก 30 วินาที

        const fetchPromises = [];
        let pChatIdx = -1, pInfoIdx = -1, pQuestIdx = -1, pLogIdx = -1;
        let pLedgerIdx = -1, pMembersIdx = -1, pAvailIdx = -1, pVotesIdx = -1;

        if (isFastTick || isMedTick || isSlowTick) {
            if (isFastTick) {
                pChatIdx = fetchPromises.length; fetchPromises.push(fetchData(`/clans/${clanId}/chat`));
                pInfoIdx = fetchPromises.length; fetchPromises.push(fetchData(`/clans/${clanId}/info`));
            }
            if (isMedTick) {
                pQuestIdx = fetchPromises.length; fetchPromises.push(fetchData(`/clans/${clanId}/quests/active`));
                pLogIdx = fetchPromises.length; fetchPromises.push(fetchData(`/clans/${clanId}/logs`));
            }
            if (isSlowTick) {
                pLedgerIdx = fetchPromises.length; fetchPromises.push(fetchData(`/clans/${clanId}/ledger`));
                pMembersIdx = fetchPromises.length; fetchPromises.push(fetchData(`/clans/${clanId}/members`)); 
                if (isMyClan) {
                    pAvailIdx = fetchPromises.length; fetchPromises.push(fetchData(`/clans/${clanId}/quests/available`)); 
                    pVotesIdx = fetchPromises.length; fetchPromises.push(fetchData(`/clans/${clanId}/quests/votes`)); 
                }
            }
        }

        const res = fetchPromises.length > 0 ? await Promise.all(fetchPromises) : [];
        if (reqId !== currentClanRequestId) return;
        
        // โหลดข้อมูลจากที่ดึงมาใหม่ หรือถ้าไม่ได้ดึงรอบนี้ ก็ดึงจาก Cache ของเดิม
        chat = pChatIdx !== -1 && !res[pChatIdx].error ? res[pChatIdx] : currentClanDataCache.chat;
        info = pInfoIdx !== -1 && !res[pInfoIdx].error ? res[pInfoIdx] : currentClanDataCache.info;
        quests = pQuestIdx !== -1 && !res[pQuestIdx].error ? res[pQuestIdx] : currentClanDataCache.quests;
        logs = pLogIdx !== -1 && !res[pLogIdx].error ? res[pLogIdx] : currentClanDataCache.logs;
        ledger = pLedgerIdx !== -1 && !res[pLedgerIdx].error ? res[pLedgerIdx] : currentClanDataCache.ledger;
        membersRaw = pMembersIdx !== -1 && !res[pMembersIdx].error ? res[pMembersIdx] : currentClanDataCache.membersRaw;
        
        if (isMyClan) {
            availableQuests = pAvailIdx !== -1 && !res[pAvailIdx].error ? res[pAvailIdx] : currentClanDataCache.availableQuests;
            votesData = pVotesIdx !== -1 && !res[pVotesIdx].error ? res[pVotesIdx] : currentClanDataCache.votesData;
            if(votesData && !votesData.error) clanVotesCache = votesData;
        } else {
            availableQuests = { error: true };
            votesData = { error: true };
        }

        // ส่วนที่นิ่งตลอดอยู่แล้ว
        history = currentClanDataCache.history;
        announcements = currentClanDataCache.announcements;
        blockedMembers = currentClanDataCache.blockedMembers;

        // อัปเดต Cache กลับไป
        currentClanDataCache = {
            info, membersRaw, quests, chat, logs, ledger, history, announcements, blockedMembers, availableQuests, votesData
        };
    }

    // -- Update Maps & Cache Data --
    if (!membersRaw.error && Array.isArray(membersRaw)) {
        clanMembersDetailedMap.clear();
        membersRaw.forEach(m => clanMembersDetailedMap.set(m.playerId, m));
    }
    currentClanLedger = Array.isArray(ledger) && !ledger.error ? ledger : []; 

    let members = membersRaw;
    if (!membersRaw.error && Array.isArray(membersRaw)) {
        if (!isBackground) updateProgress('load_avatars', ` (${membersRaw.length} คน)...`);
        const membersList = [];
        for (const m of membersRaw) {
            if (reqId !== currentClanRequestId) return; 
            if (playerAvatarCache.has(m.playerId)) membersList.push({ ...m, ...playerAvatarCache.get(m.playerId) });
            else {
                // Background จะไม่ไปไล่ดึงรูปทีละคนเพื่อไม่ให้ช้า ดึงแต่คนที่ยังไม่มี Cache
                if (!isBackground) {
                    const detail = await fetchData(`/players/${m.playerId}`);
                    if (!detail.error) {
                        playerAvatarCache.set(m.playerId, detail);
                        membersList.push({ ...m, ...detail });
                    } else membersList.push(m);
                } else {
                    membersList.push(m);
                }
            }
        }
        members = membersList;
    }
    if (reqId !== currentClanRequestId) return;

    if (Array.isArray(members)) members.forEach(m => clanMembersCache[m.playerId] = m.username);
    let participatingMemberCount = Array.isArray(members) ? members.filter(m => m.participateInClanQuests).length : 0;
    currentParticipatingCount = participatingMemberCount;

    if (!isBackground) updateProgress('load_dash');
    
    // เรียกใช้ setTimeout สั้นๆ เพื่อให้ Browser มีเวลา Render หน้าต่าง Loading
    setTimeout(() => {
        if (reqId !== currentClanRequestId) return; 
        // 🌟 FIX: ครอบด้วย try/catch เพื่อไม่ให้หน้าจอค้างที่ loading เงียบๆ
        // ถ้ามี error เกิดขึ้นระหว่าง render จะโชว์ข้อความ error ให้เห็นแทน
        try {
            renderClanDashboard(info, members, quests, chat, logs, ledger, history, announcements, blockedMembers, availableQuests, votesData, clanId, isMyClan, isBackground, participatingMemberCount);
        } catch (e) {
            console.error('renderClanDashboard error:', e);
            if (!isBackground) {
                clanContentContainer.innerHTML = `
                    <div style="text-align:center; color:#991b1b; background:#fef2f2; border:1px solid #fecaca; border-radius:12px; padding:30px; margin-top:20px;">
                        <span class="material-icons" style="font-size:50px; color:#ef4444;">error_outline</span>
                        <h3 style="margin:10px 0;">⚠️ เกิดข้อผิดพลาดในการแสดงผลหน้าแคลน</h3>
                        <p style="font-size:0.9rem; color:#b91c1c;">${e.message}</p>
                        <button onclick="window.fetchClanData('${clanId}', ${isMyClan}, false)" style="margin-top:15px; background:#ef4444; color:white; border:none; padding:8px 16px; border-radius:6px; cursor:pointer; font-weight:bold;">${"โหลดข้อมูลใหม่"}</button>
                    </div>
                `;
            }
        }
    }, 50); 
}

function renderClanDashboard(info, members, quests, chat, logs, ledger, history, announcements, blockedMembers, availableQuests, votesData, clanId, canEdit = false, isBackground = false, participatingMemberCount = 0) { 
    const memberMap = {};
    if (!members.error && Array.isArray(members)) members.forEach(m => memberMap[m.playerId] = m.username);

    let scheduled = JSON.parse(localStorage.getItem(`wolvesville_scheduled_${clanId}`) || '[]');
    let scheduledHtml = '';
if (scheduled.length > 0) {
    scheduledHtml = `
        <div style="background:#f8fafc; border: 1px dashed #cbd5e1; padding: 15px; border-radius: 8px; margin-bottom: 20px;">
            <h4 style="margin: 0 0 10px 0; color:#334155; display:flex; align-items:center; gap:5px;">
                <span class="material-icons" style="color:#8b5cf6;">schedule</span> เควสที่ตั้งเวลาไว้ (คิวอัตโนมัติ)
            </h4>
            ${scheduled.map((sq, idx) => {
                const timeStr = sq.targetTime > 0 
                    ? new Date(sq.targetTime).toLocaleString('th-TH') 
                    : ('ทันทีที่แคลนว่าง');
                const imgUrl = sq.questImageUrl || 'https://via.placeholder.com/40';
                return `
                    <div style="display:flex; justify-content:space-between; align-items:center; padding: 8px; background:white; border-radius:6px; border:1px solid #e2e8f0; margin-bottom:5px; gap:10px;">
                        <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                            <img src="${imgUrl}" style="width:40px; height:40px; border-radius:4px; object-fit:cover; flex-shrink:0;" referrerpolicy="no-referrer" onerror="this.src='https://via.placeholder.com/40'">
                            <div style="min-width:0;">
                                <strong style="color:var(--primary-color); display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${sq.questTitle}</strong>
                                <div style="font-size:0.75rem; color:#64748b;">ดำเนินการ: ${timeStr}</div>
                            </div>
                        </div>
                        <button onclick="window.cancelScheduledQuest('${clanId}', ${idx})" 
                                style="background:#fee2e2; color:#dc2626; border:1px solid #fecaca; padding:6px 12px; border-radius:6px; cursor:pointer; font-size:0.8rem; font-weight:bold; display:flex; align-items:center; gap:4px; white-space:nowrap; transition:0.2s; flex-shrink:0;"
                                onmouseover="this.style.background='#fecaca';"
                                onmouseout="this.style.background='#fee2e2';">
                            <span class="material-icons" style="font-size:16px;">delete_outline</span>
                            ยกเลิก
                        </button>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

    let questsHtml = `<div style="text-align:center; color:#ccc; padding:20px;">${"ตอนนี้ยังไม่มีเควสที่กำลังทำอยู่"}</div>`;
    let hasActiveQuest = false;
    
    if (!quests.error && (quests.quest || (quests.id && (quests.promoImageUrl || quests.rewards)))) {
        hasActiveQuest = true;
        const qData = quests.quest ? quests : { quest: quests, ...quests }; 
        const qInfo = qData.quest || qData; 

        const activeParticipants = members.filter(m => m.participateInClanQuests).length;
        const isGemQuest = qInfo.purchasableWithGems === true;
        const targetXp = isGemQuest ? (1125 + (175 * activeParticipants)) : (2000 + (500 * activeParticipants));

        const currentTierIndex = (qData.tier !== undefined ? qData.tier : (qInfo.tier || 0));
        const displayTier = currentTierIndex + 1;
        let totalXp = qData.xp !== undefined ? qData.xp : (qInfo.xp || 0);
        let currentXpInTier = totalXp - (currentTierIndex * targetXp);
        if (currentXpInTier < 0) currentXpInTier = 0;
        if (currentXpInTier > targetXp) currentXpInTier = targetXp;
        const actionCost = 300 + (30 * activeParticipants);

        let rewardsTrackHtml = '';
        if (qInfo.rewards && Array.isArray(qInfo.rewards)) {
            const totalSegments = Math.max(1, qInfo.rewards.length - 1);
            let relativeProgress = currentTierIndex + (currentXpInTier / targetXp);
            if (relativeProgress > totalSegments) relativeProgress = totalSegments;
            const trackWidthPercent = Math.min(100, (relativeProgress / totalSegments) * 100);

            rewardsTrackHtml = `
                <div class="battle-pass-hub">
                    <div style="position: relative; min-width: max-content; padding: 0 10px;">
                        <div class="xp-progress-wrapper" style="left: 50px; right: 50px;">
                            <div class="xp-progress-fill" style="width:${trackWidthPercent}%;"></div>
                        </div>
                        <div class="battle-pass-track">
            `;
            
            qInfo.rewards.forEach((r, idx) => {
                let imgUrl = 'https://via.placeholder.com/60?text=?';
                if(r.type === 'AVATAR_ITEM') {
                    const item = avatarItemsCache.get(r.avatarItemId);
                    if (item && item.imageUrl) imgUrl = item.imageUrl;
                    else imgUrl = `https://cdn.wolvesville.com/avatarItems/png/256x/${r.avatarItemId}.png`;
                }
                else if(r.type === 'GOLD') imgUrl = EMBEDDED_ICONS.GOLD;
                else if(r.type === 'GEM' || r.type === 'GEMS') imgUrl = EMBEDDED_ICONS.GEM;
                else if(r.type === 'ROSE' || r.type === 'ROSES' || r.type === 'ROSE_PACKAGE') imgUrl = EMBEDDED_ICONS.ROSE;
                
                let statusClass = '';
                if (idx < currentTierIndex) statusClass = 'completed-tier';
                else if (idx === currentTierIndex) statusClass = 'active-tier';

                rewardsTrackHtml += `
                    <div class="reward-step ${statusClass}">
                        <div class="reward-icon-box">
                            ${idx === currentTierIndex ? `<div class="xp-label-floating">${currentXpInTier.toLocaleString()} / ${targetXp.toLocaleString()} XP</div>` : ''}
                            <img src="${imgUrl}" referrerpolicy="no-referrer" onerror="this.src='${EMBEDDED_ICONS.UNKNOWN}'" style="background:#f1f5f9; border-radius:10px;">
                            ${r.amount > 1 ? `<span class="reward-badge">x${r.amount}</span>` : ''}
                        </div>
                        <div class="tier-label">${"ด่านที่"} ${idx + 1}</div>
                    </div>
                `;
            });
            rewardsTrackHtml += '</div></div></div>';
        }

        const nowMs = Date.now();
        const rawTierEnd = qData.tierEndTime || qInfo.tierEndTime;
        const tierEndMs = rawTierEnd ? new Date(rawTierEnd).getTime() : 0;
        
        const isTimeRemaining = tierEndMs > nowMs;
        const isTierFinished = qData.tierFinished || (currentXpInTier >= targetXp);

        let countdownHtml = '';
        let shouldShowSkip = false;
        let shouldShowAddTime = false;

        // 🌟 ดึงข้อความเก่ามาใส่แทนการ Hardcode เป็น --:--:-- เพื่อป้องกันการ Flash กระพริบ
        let currentTierTimerText = '--:--:--';
        if (isBackground) {
            const existingTierTimer = document.getElementById('tier-cooldown-timer');
            if (existingTierTimer) currentTierTimerText = existingTierTimer.innerText;
        }

        if (!isTierFinished) {
            shouldShowAddTime = true;
            shouldShowSkip = false;
            
            if (isTimeRemaining) {
                countdownHtml = `
                    <div style="background: #eff6ff; border: 1px dashed #3b82f6; padding: 10px; border-radius: 8px; margin-top: 20px; text-align: center; color: #1d4ed8; font-weight: bold; font-size: 0.95rem; display: flex; align-items: center; justify-content: center; gap: 8px; flex-wrap: wrap;">
                        <span class="material-icons" style="font-size: 20px;">timer</span>
                        ${'เวลาที่เหลือสำหรับด่านนี้:'} 
                        <span id="tier-cooldown-timer" data-time="${tierEndMs}" style="background: #3b82f6; color: white; padding: 2px 8px; border-radius: 6px; font-family: monospace; font-size: 1.1rem; letter-spacing: 1px;">${currentTierTimerText}</span>
                    </div>
                `;
            } else {
                countdownHtml = `
                    <div style="background: #fef2f2; border: 1px dashed #ef4444; padding: 10px; border-radius: 8px; margin-top: 20px; text-align: center; color: #b91c1c; font-weight: bold; font-size: 0.95rem; display: flex; align-items: center; justify-content: center; gap: 8px;">
                        <span class="material-icons" style="font-size: 20px;">error_outline</span>
                        ${'หมดเวลาทำเควสด่านนี้แล้ว กรุณาเพิ่มเวลาหรือยกเลิก'}
                    </div>
                `;
            }
        } else {
            shouldShowAddTime = false;
            
            if (isTimeRemaining) {
                shouldShowSkip = true; 
                countdownHtml = `
                    <div style="background: #fffbeb; border: 1px dashed #f59e0b; padding: 10px; border-radius: 8px; margin-top: 20px; text-align: center; color: #d97706; font-weight: bold; font-size: 0.95rem; display: flex; align-items: center; justify-content: center; gap: 8px; flex-wrap: wrap;">
                        <span class="material-icons" style="font-size: 20px;">hourglass_top</span>
                        ${'ด่านต่อไปจะเริ่มในอีก:'} 
                        <span id="tier-cooldown-timer" data-time="${tierEndMs}" style="background: #f59e0b; color: white; padding: 2px 8px; border-radius: 6px; font-family: monospace; font-size: 1.1rem; letter-spacing: 1px;">${currentTierTimerText}</span>
                    </div>
                `;
            } else {
                shouldShowSkip = false;
                countdownHtml = `
                    <div style="background: #f0fdf4; border: 1px dashed #22c55e; padding: 10px; border-radius: 8px; margin-top: 20px; text-align: center; color: #16a34a; font-weight: bold; font-size: 0.95rem; display: flex; align-items: center; justify-content: center; gap: 8px;">
                        <span class="material-icons" style="font-size: 20px;">check_circle</span>
                        ${'เคลียร์ด่านนี้สำเร็จ กำลังเตรียมด่านต่อไป...'}
                    </div>
                `;
            }
        }

        let actionsHtml = '';
        if (canEdit) {
            actionsHtml = `
                <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:15px; flex-wrap:wrap;">
                    ${shouldShowAddTime ? `
                    <button onclick="window.claimQuestExtraTime('${clanId}')" style="background:#3b82f6; color:white; border:none; padding:8px 12px; border-radius:8px; cursor:pointer; font-weight:bold; font-size:0.85rem; display:flex; align-items:center; gap:5px;">
                        <span class="material-icons" style="font-size:18px;">alarm_add</span> ${"เพิ่มเวลา"} (<span class="dynamic-action-price">${actionCost}</span>)
                    </button>
                    ` : ''}
                    ${shouldShowSkip ? `
                    <button onclick="window.skipQuestWaitingTime('${clanId}')" style="background:#8b5cf6; color:white; border:none; padding:8px 12px; border-radius:8px; cursor:pointer; font-weight:bold; font-size:0.85rem; display:flex; align-items:center; gap:5px; box-shadow: 0 2px 4px rgba(139, 92, 246, 0.3);">
                        <span class="material-icons" style="font-size:18px;">fast_forward</span> ${"ข้ามเวลารอ"} (<span class="dynamic-action-price">${actionCost}</span>)
                    </button>
                    ` : ''}
                    <button onclick="window.cancelActiveQuest('${clanId}')" style="background:#ef4444; color:white; border:none; padding:8px 12px; border-radius:8px; cursor:pointer; font-weight:bold; font-size:0.85rem; display:flex; align-items:center; gap:5px;">
                        <span class="material-icons" style="font-size:18px;">cancel</span> ${"ยกเลิกเควส"}
                    </button>
                </div>
            `;
        }

        let participantsHtml = '';
        if (qData.participants && Array.isArray(qData.participants) && qData.participants.length > 0) {
            const sortedParts = [...qData.participants].sort((a, b) => b.xp - a.xp);
            const listHtml = sortedParts.map((p, index) => {
                const medal = index === 0 ? '🥇' : (index === 1 ? '🥈' : (index === 2 ? '🥉' : `<span style="color:#64748b; font-weight:bold;">${index + 1}.</span>`));
                const safeUsername = escapeJsString(p.username || 'Unknown');
                return `
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 0; border-bottom:1px dashed #e2e8f0; font-size:0.9rem;">
                        <div>
                            <span style="display:inline-block; width:24px; text-align:center; font-size:1.1rem;">${medal}</span>
                            <strong style="cursor:pointer; color:var(--primary-color); margin-left:5px;" onclick="window.goToPlayerSearch('${safeUsername}')">${p.username || 'Unknown'}</strong>
                        </div>
                        <span style="color:#16a34a; font-weight:bold; background:#dcfce7; padding:2px 8px; border-radius:12px; font-size:0.8rem;">
                            ${(p.xp || 0).toLocaleString()} XP
                        </span>
                    </div>
                `;
            }).join('');
            
            participantsHtml = `
                <div style="margin-top:25px; border-top:1px dashed #e2e8f0; padding-top:15px;">
                    <h5 style="margin:0 0 10px 0; color:#475569; display:flex; align-items:center; font-size:1rem;">
                        <span class="material-icons" style="font-size:20px; margin-right:5px; color:#3b82f6;">leaderboard</span> ${"ผู้ที่มีส่วนร่วมสูงสุด"}
                    </h5>
                    <div style="max-height:200px; overflow-y:auto; padding-right:5px; border:1px solid #f1f5f9; border-radius:8px; padding:10px; background:#f8fafc;" class="clan-scroll-area">
                        ${listHtml}
                    </div>
                </div>
            `;
        }

        questsHtml = `
            <div class="active-quest-container">
                <div class="active-quest-banner" style="background-image: url('${qInfo.promoImageUrl || 'https://via.placeholder.com/800x300'}')">
                    <div class="active-quest-overlay">
                        <h2 class="active-quest-title-lg" style="color: white; text-shadow: 0 2px 4px rgba(0,0,0,0.8);">${qInfo.title || 'Quest'} (${"ด่านที่"} ${displayTier})</h2>
                        <div class="active-quest-meta-lg" style="display:flex; gap:15px; flex-wrap:wrap; align-items:center;">
                            <span><span class="material-icons" style="font-size:16px; vertical-align:text-bottom;">schedule</span> ${"สิ้นสุดเวลา"}: ${formatDateThai(qData.tierEndTime || qInfo.tierEndTime)}</span>
                            <span style="background:rgba(255,255,255,0.25); padding:2px 8px; border-radius:12px; font-weight:bold; font-size:0.85rem;"><span class="material-icons" style="font-size:16px; vertical-align:text-bottom; color:#fde047;">stars</span> ${'XP รวมของเควสนี้'}: ${totalXp.toLocaleString()}</span>
                        </div>
                    </div>
                </div>
                <div class="active-quest-body">
                    <h4 style="margin:0; color:#475569; font-size:0.9rem; display:flex; align-items:center;">
                        <span class="material-icons" style="font-size:18px; margin-right:5px; color:#f59e0b;">emoji_events</span> ${"ความคืบหน้าของเควส"}
                    </h4>
                    ${rewardsTrackHtml}
                    ${countdownHtml}
                    ${actionsHtml}
                    ${participantsHtml}
                </div>
            </div>
        `;
    } 

    let feeTrackerHtml = '';
    if (canEdit) {
        let targetGoldGrind = parseInt(localStorage.getItem(`wolvesville_qfee_gold_grind_${clanId}`)) || 0;
        let targetGemsGrind = parseInt(localStorage.getItem(`wolvesville_qfee_gems_grind_${clanId}`)) || 0;

        let targetGoldLeech = parseInt(localStorage.getItem(`wolvesville_qfee_gold_leech_${clanId}`)) || 0;
        let targetGemsLeech = parseInt(localStorage.getItem(`wolvesville_qfee_gems_leech_${clanId}`)) || 0;

        let durationDays = parseFloat(localStorage.getItem(`wolvesville_qfee_duration_${clanId}`)) || 0;
        let resetTime = parseInt(localStorage.getItem(`wolvesville_qfee_reset_${clanId}`)) || 0;

        // --- เพิ่มระบบดึงเวลาจากคิวเควสอัตโนมัติมาเป็นเวลาเริ่มต้น ---
        let isUsingScheduleTime = false;
        if (scheduled && scheduled.length > 0) {
            const sq = scheduled[0];
            if (sq.targetTime > 0) {
                resetTime = sq.targetTime;
                isUsingScheduleTime = true;
            } else if (sq.scheduledAt > 0) {
                resetTime = sq.scheduledAt;
                isUsingScheduleTime = true;
            }
        }

        const endTimeMs = durationDays > 0 && resetTime > 0 ? resetTime + (durationDays * 24 * 60 * 60 * 1000) : 0;
        const nowMsFee = Date.now();

        const donations = {};
        let participatingMembers = [];
        if (Array.isArray(members)) {
            participatingMembers = members.filter(m => m.participateInClanQuests);
            participatingMembers.forEach(m => {
                donations[m.playerId] = { gold: 0, gems: 0, xp: m.xpDurations?.week || 0 };
            });
        }

        if (Array.isArray(currentClanLedger)) {
            currentClanLedger.forEach(entry => {
                const entryTime = new Date(entry.creationTime || entry.date).getTime();
                if (entry.type === 'DONATE' && entryTime >= resetTime) {
                    if (endTimeMs === 0 || entryTime <= endTimeMs) {
                        if (donations[entry.playerId]) {
                            if (entry.gold) donations[entry.playerId].gold += entry.gold;
                            if (entry.gems) donations[entry.playerId].gems += entry.gems;
                        }
                    }
                }
            });
        }

        let paidCount = 0;
        let listHtml = '';
        
        participatingMembers.sort((a, b) => a.username.localeCompare(b.username)).forEach(p => {
            const don = donations[p.playerId];
            let memType = localStorage.getItem(`wolvesville_member_type_${clanId}_${p.playerId}`) || 'GRIND';
            
            let targetGold = memType === 'GRIND' ? targetGoldGrind : targetGoldLeech;
            let targetGems = memType === 'GRIND' ? targetGemsGrind : targetGemsLeech;

            const isGoldMet = targetGold === 0 || don.gold >= targetGold;
            const isGemsMet = targetGems === 0 || don.gems >= targetGems;
            
            const noFeeSet = targetGold === 0 && targetGems === 0;
            const isPaid = !noFeeSet && isGoldMet && isGemsMet;

            if (isPaid) paidCount++;

            const btnStyle = isPaid 
                ? `background:#dcfce7; color:#16a34a; border:1px solid #bbf7d0;` 
                : (noFeeSet ? `background:#f1f5f9; color:#64748b; border:1px solid #cbd5e1;` : `background:#fee2e2; color:#dc2626; border:1px solid #fecaca;`);
            
            const btnText = isPaid 
                ? `<span class="material-icons" style="font-size:14px; margin-right:4px;">check_circle</span> ผ่านเกณฑ์` 
                : (noFeeSet ? `<span class="material-icons" style="font-size:14px; margin-right:4px;">help_outline</span> ยังไม่ตั้งค่า` : `<span class="material-icons" style="font-size:14px; margin-right:4px;">cancel</span> ไม่ผ่าน`);
            
            let missingText = [];
            if (!noFeeSet) {
                if (!isGoldMet) missingText.push(`ขาด ${(targetGold - don.gold).toLocaleString()} ทอง`);
                if (!isGemsMet) missingText.push(`ขาด ${(targetGems - don.gems).toLocaleString()} เพชร`);
            }

            const toggleTypeBtnHtml = `
                <button onclick="window.toggleMemberClassType('${clanId}', '${p.playerId}', '${memType}')" 
                        style="background:${memType === 'GRIND' ? '#eff6ff' : '#fffbeb'}; color:${memType === 'GRIND' ? '#3b82f6' : '#d97706'}; border:1px solid ${memType === 'GRIND' ? '#bfdbfe' : '#fde68a'}; font-size:0.65rem; padding:2px 6px; border-radius:12px; cursor:pointer; font-weight:bold; margin-left:6px; display:inline-flex; align-items:center; gap:2px; vertical-align:middle; transition:0.2s;"
                        title="คลิกเพื่อสลับสถานะ ปั่น/เกาะ">
                    ${memType === 'GRIND' ? '<span class="material-icons" style="font-size:12px;">bolt</span> ปั่น' : '<span class="material-icons" style="font-size:12px;">monetization_on</span> เกาะ'}
                </button>
            `;

            listHtml += `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:10px; border-bottom:1px solid var(--border); background:var(--card-bg);">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <img src="${p.equippedAvatar?.url || (p.profileIconId ? `https://cdn-avatars.wolvesville.com/${p.profileIconId}` : 'https://via.placeholder.com/30')}" style="width:28px; height:28px; border-radius:6px; object-fit:contain; background:var(--bg-subtle);">
                        <div>
                            <div style="display:flex; align-items:center;">
                                <strong style="color:var(--text-main); font-size:0.9rem; cursor:pointer;" onclick="window.goToPlayerSearch('${escapeJsString(p.username)}')">${p.username}</strong>
                                ${toggleTypeBtnHtml}
                            </div>
                            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">
                                <strong style="color:var(--gold);">${don.gold.toLocaleString()} 💰</strong> | <strong style="color:var(--gem);">${don.gems.toLocaleString()} 💎</strong>
                            </div>
                            ${missingText.length > 0 ? `<div style="font-size:0.7rem; color:var(--danger);">${missingText.join(' / ')}</div>` : ''}
                        </div>
                    </div>
                    <div style="${btnStyle} padding:4px 8px; border-radius:6px; font-size:0.75rem; font-weight:bold; display:flex; align-items:center; min-width: max-content;">
                        ${btnText}
                    </div>
                </div>
            `;
        });

        let resetDateStr = resetTime > 0 ? formatDateThai(resetTime) : 'ยังไม่เคยรีเซ็ต';
        if (isUsingScheduleTime) {
            resetDateStr += ' <span style="font-size:0.75rem; color:#8b5cf6; font-weight:bold;">(อิงตามคิวอัตโนมัติ)</span>';
        }

        let timerHtml = '';
        if (resetTime > 0 && durationDays > 0) {
            if (nowMsFee < resetTime) {
                // กรณียังไม่ถึงเวลาเริ่มรอบ (อนาคต)
                let currentFeeTimerText = 'คำนวณ...';
                if (isBackground) {
                    const existingFeeTimer = document.getElementById('inline-qfee-timer');
                    if (existingFeeTimer) currentFeeTimerText = existingFeeTimer.innerText;
                }
                timerHtml = `<div style="font-size:0.75rem; color:#3b82f6; font-weight:bold;">เริ่มรอบใน <span id="inline-qfee-timer" data-time="${resetTime}" data-type="start">${currentFeeTimerText}</span></div>`;
            } else if (nowMsFee >= endTimeMs) {
                // กรณีหมดเวลา
                timerHtml = `<div style="font-size:0.75rem; color:#ef4444; font-weight:bold;">หมดเวลาแล้ว! (ยอดใหม่จะไม่นำมานับ)</div>`;
            } else {
                // กรณีกำลังนับเวลา
                let currentFeeTimerText = 'คำนวณ...';
                if (isBackground) {
                    const existingFeeTimer = document.getElementById('inline-qfee-timer');
                    if (existingFeeTimer) currentFeeTimerText = existingFeeTimer.innerText;
                }
                timerHtml = `<div style="font-size:0.75rem; color:#f59e0b; font-weight:bold;">หมดเวลาใน <span id="inline-qfee-timer" data-time="${endTimeMs}" data-type="end">${currentFeeTimerText}</span></div>`;
            }
        } else if (resetTime > 0 && nowMsFee < resetTime) {
            // กรณีมีเวลาเริ่ม แต่ไม่ได้ตั้งจำกัดระยะเวลาด่าน
            let currentFeeTimerText = 'คำนวณ...';
            if (isBackground) {
                const existingFeeTimer = document.getElementById('inline-qfee-timer');
                if (existingFeeTimer) currentFeeTimerText = existingFeeTimer.innerText;
            }
            timerHtml = `<div style="font-size:0.75rem; color:#3b82f6; font-weight:bold;">เริ่มรอบใน <span id="inline-qfee-timer" data-time="${resetTime}" data-type="start">${currentFeeTimerText}</span></div>`;
        }

        feeTrackerHtml = `
            <div style="background:white; padding:15px; border-radius:12px; border:1px solid #e2e8f0; margin-top:20px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:10px;">
                    <h4 style="margin:0; color:#334155; font-size:1.05rem; display:flex; align-items:center; gap:5px;"><span class="material-icons" style="color:var(--primary-color);">price_check</span> สถานะทำยอดแคลน (ปั่น / เกาะ)</h4>
                    <div style="display:flex; gap:8px;">
                        <button onclick="window.openQuestFeeSettings('${clanId}')" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; padding:4px 10px; border-radius:6px; cursor:pointer; font-size:0.8rem; font-weight:bold; display:flex; align-items:center; gap:4px;">
                            <span class="material-icons" style="font-size:16px;">settings</span> ตั้งค่า
                        </button>
                        <button onclick="window.resetQuestFeeRound('${clanId}')" style="background:#ef4444; color:white; border:none; padding:4px 10px; border-radius:6px; cursor:pointer; font-size:0.8rem; font-weight:bold; display:flex; align-items:center; gap:4px;">
                            <span class="material-icons" style="font-size:16px;">refresh</span> เริ่มรอบใหม่
                        </button>
                    </div>
                </div>
                <div style="display:flex; justify-content:space-between; font-size:0.8rem; color:#64748b; background:#f8fafc; padding:8px; border-radius:6px; margin-bottom:10px; align-items:center;">
                    <div>เริ่มรอบ: <strong>${resetDateStr}</strong></div>
                    ${timerHtml}
                    <div>ผ่านเกณฑ์: <strong style="color:#16a34a;">${paidCount}</strong> / <strong>${participatingMembers.length}</strong></div>
                </div>
                <div style="max-height:250px; overflow-y:auto; border:1px solid #e2e8f0; border-radius:8px;" class="clan-scroll-area">
                    ${listHtml || '<div style="padding:15px; text-align:center; color:#94a3b8;">ไม่มีสมาชิกที่เปิดเข้าร่วมเควส</div>'}
                </div>
            </div>
        `;
    }

    let xpTrackerHtml = '';
    if (canEdit && !history.error && Array.isArray(history) && history.length > 0) {
        let latestQuest = history[0];
        let targetXpGrind = parseInt(localStorage.getItem(`wolvesville_qfee_xp_grind_${clanId}`)) || 0;
        let targetXpLeech = parseInt(localStorage.getItem(`wolvesville_qfee_xp_leech_${clanId}`)) || 0;

        let questName = latestQuest.quest?.title || `Tier ${latestQuest.tier + 1}`;
        let passCount = 0;
        let listHtml = '';

        let participatingMembers = [];
        if (Array.isArray(members)) {
            participatingMembers = members.filter(m => m.participateInClanQuests);
        }

        participatingMembers.sort((a, b) => a.username.localeCompare(b.username)).forEach(p => {
            let memType = localStorage.getItem(`wolvesville_member_type_${clanId}_${p.playerId}`) || 'GRIND';
            let targetXp = memType === 'GRIND' ? targetXpGrind : targetXpLeech;

            // ค้นหา XP จากเควสล่าสุด
            let participantData = latestQuest.participants?.find(x => x.playerId === p.playerId);
            let earnedXp = participantData ? participantData.xp : 0;

            const noFeeSet = targetXp === 0;
            const isPaid = !noFeeSet && earnedXp >= targetXp;

            if (isPaid) passCount++;

            const btnStyle = isPaid 
                ? `background:#dcfce7; color:#16a34a; border:1px solid #bbf7d0;` 
                : (noFeeSet ? `background:#f1f5f9; color:#64748b; border:1px solid #cbd5e1;` : `background:#fee2e2; color:#dc2626; border:1px solid #fecaca;`);
            
            const btnText = isPaid 
                ? `<span class="material-icons" style="font-size:14px; margin-right:4px;">check_circle</span> ผ่าน` 
                : (noFeeSet ? `<span class="material-icons" style="font-size:14px; margin-right:4px;">help_outline</span> -` : `<span class="material-icons" style="font-size:14px; margin-right:4px;">cancel</span> ขาด ${(targetXp - earnedXp).toLocaleString()}`);

            const toggleTypeBtnHtml = `
                <button onclick="window.toggleMemberClassType('${clanId}', '${p.playerId}', '${memType}')" 
                        style="background:${memType === 'GRIND' ? '#eff6ff' : '#fffbeb'}; color:${memType === 'GRIND' ? '#3b82f6' : '#d97706'}; border:1px solid ${memType === 'GRIND' ? '#bfdbfe' : '#fde68a'}; font-size:0.65rem; padding:2px 6px; border-radius:12px; cursor:pointer; font-weight:bold; margin-left:6px; display:inline-flex; align-items:center; gap:2px; vertical-align:middle; transition:0.2s;"
                        title="คลิกเพื่อสลับสถานะ ปั่น/เกาะ">
                    ${memType === 'GRIND' ? '<span class="material-icons" style="font-size:12px;">bolt</span> ปั่น' : '<span class="material-icons" style="font-size:12px;">monetization_on</span> เกาะ'}
                </button>
            `;

            listHtml += `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:10px; border-bottom:1px solid var(--border); background:var(--card-bg);">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <img src="${p.equippedAvatar?.url || (p.profileIconId ? `https://cdn-avatars.wolvesville.com/${p.profileIconId}` : 'https://via.placeholder.com/30')}" style="width:28px; height:28px; border-radius:6px; object-fit:contain; background:var(--bg-subtle);">
                        <div>
                            <div style="display:flex; align-items:center;">
                                <strong style="color:var(--text-main); font-size:0.9rem; cursor:pointer;" onclick="window.goToPlayerSearch('${escapeJsString(p.username)}')">${p.username}</strong>
                                ${toggleTypeBtnHtml}
                            </div>
                            <div style="font-size:0.75rem; color:var(--success); margin-top:2px; font-weight:bold;">
                                ${earnedXp.toLocaleString()} XP
                            </div>
                        </div>
                    </div>
                    <div style="${btnStyle} padding:4px 8px; border-radius:6px; font-size:0.75rem; font-weight:bold; display:flex; align-items:center; min-width: max-content;">
                        ${btnText}
                    </div>
                </div>
            `;
        });

        xpTrackerHtml = `
            <div style="background:var(--card-bg); padding:16px; border-radius:14px; border:1px solid var(--border); margin-top:20px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:10px;">
                    <h4 style="margin:0; color:var(--text-main); font-size:1.05rem; display:flex; align-items:center; gap:6px;">
                        <span class="material-icons" style="color:var(--accent);">stars</span> สถานะยอด XP (เควสล่าสุด)
                    </h4>
                    <button onclick="window.openQuestXpSettings('${clanId}')" class="btn-secondary" style="padding:4px 10px; border-radius:6px; cursor:pointer; font-size:0.8rem; font-weight:bold; display:flex; align-items:center; gap:4px;">
                        <span class="material-icons" style="font-size:16px;">settings</span> ตั้งค่า XP
                    </button>
                </div>
                <div style="display:flex; justify-content:space-between; font-size:0.8rem; color:var(--text-muted); background:var(--bg-subtle); border:1px solid var(--border); padding:8px 12px; border-radius:8px; margin-bottom:10px; align-items:center;">
                    <div>เควส: <strong style="color:var(--primary-color);">${questName}</strong></div>
                    <div>ผ่านเกณฑ์: <strong style="color:var(--success);">${passCount}</strong> / <strong>${participatingMembers.length}</strong></div>
                </div>
                <div style="max-height:250px; overflow-y:auto; border:1px solid var(--border); border-radius:8px;" class="clan-scroll-area">
                    ${listHtml || '<div style="padding:15px; text-align:center; color:var(--text-muted);">ไม่มีสมาชิกที่เปิดเข้าร่วมเควส</div>'}
                </div>
            </div>
        `;
    }

    let monthlyFeeTrackerHtml = '';
    if (canEdit) {
        let targetMonthlyGold = parseInt(localStorage.getItem(`wolvesville_mfee_gold_${clanId}`)) || 0;
        let targetMonthlyGems = parseInt(localStorage.getItem(`wolvesville_mfee_gems_${clanId}`)) || 0;

        let paidMembersCount = 0;
        let monthlyFeeListHtml = '';
        
        const sortedAllMembers = [...members].sort((a, b) => a.username.localeCompare(b.username));
        
        sortedAllMembers.forEach(m => {
            const donMonthGold = m.donated?.gold?.month || 0;
            const donMonthGems = m.donated?.gems?.month || 0;

            const noFeeSet = targetMonthlyGold === 0 && targetMonthlyGems === 0;
            const isGoldMet = targetMonthlyGold === 0 || donMonthGold >= targetMonthlyGold;
            const isGemsMet = targetMonthlyGems === 0 || donMonthGems >= targetMonthlyGems;
            const isPaid = !noFeeSet && isGoldMet && isGemsMet;

            if (isPaid) paidMembersCount++;
            
            const btnStyle = isPaid 
                ? `background:#dcfce7; color:#16a34a; border:1px solid #bbf7d0;` 
                : (noFeeSet ? `background:#f1f5f9; color:#64748b; border:1px solid #cbd5e1;` : `background:#fee2e2; color:#dc2626; border:1px solid #fecaca;`);
                
            let missingText = [];
            if (!noFeeSet) {
                if (!isGoldMet) missingText.push(`ขาด ${(targetMonthlyGold - donMonthGold).toLocaleString()} ทอง`);
                if (!isGemsMet) missingText.push(`ขาด ${(targetMonthlyGems - donMonthGems).toLocaleString()} เพชร`);
            }

            const btnText = isPaid 
                ? `<span class="material-icons" style="font-size:14px; margin-right:4px;">check_circle</span> ผ่านเกณฑ์` 
                : (noFeeSet ? `<span class="material-icons" style="font-size:14px; margin-right:4px;">help_outline</span> ยังไม่ตั้งค่า` : `<span class="material-icons" style="font-size:14px; margin-right:4px;">cancel</span> ไม่ผ่าน`);
                
            monthlyFeeListHtml += `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:10px; border-bottom:1px solid var(--border); background:var(--card-bg);">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <img src="${m.equippedAvatar?.url || (m.profileIconId ? `https://cdn-avatars.wolvesville.com/${m.profileIconId}` : 'https://via.placeholder.com/30')}" style="width:28px; height:28px; border-radius:6px; object-fit:contain; background:var(--bg-subtle);">
                        <div>
                            <strong style="color:var(--text-main); font-size:0.9rem; cursor:pointer;" onclick="window.goToPlayerSearch('${escapeJsString(m.username)}')">${m.username}</strong>
                            <div style="font-size:0.75rem; color:var(--text-muted); margin-top:2px;">
                                <strong style="color:var(--gold);">${donMonthGold.toLocaleString()} 💰</strong> | <strong style="color:var(--gem);">${donMonthGems.toLocaleString()} 💎</strong>
                            </div>
                            ${missingText.length > 0 ? `<div style="font-size:0.7rem; color:var(--danger);">${missingText.join(' / ')}</div>` : ''}
                        </div>
                    </div>
                    <div style="${btnStyle} padding:4px 8px; border-radius:6px; font-size:0.75rem; font-weight:bold; display:flex; align-items:center; min-width: max-content;">
                        ${btnText}
                    </div>
                </div>
            `;
        });

        monthlyFeeTrackerHtml = `
            <div style="background:var(--card-bg); padding:16px; border-radius:14px; border:1px solid var(--border); margin-top:20px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:10px;">
                    <h4 style="margin:0; color:var(--text-main); font-size:1.05rem; display:flex; align-items:center; gap:6px;">
                        <span class="material-icons" style="color:var(--success);">account_balance</span> ค่าบำรุงแคลน / ค่าเข้า (รายเดือน)
                    </h4>
                    <button onclick="window.openMonthlyFeeSettings('${clanId}')" class="btn-secondary" style="padding:4px 10px; border-radius:6px; cursor:pointer; font-size:0.8rem; font-weight:bold; display:flex; align-items:center; gap:4px;">
                        <span class="material-icons" style="font-size:16px;">settings</span> ตั้งค่าเป้าหมาย
                    </button>
                </div>
                <div style="display:flex; justify-content:space-between; font-size:0.8rem; color:var(--text-muted); background:var(--bg-subtle); border:1px solid var(--border); padding:8px 12px; border-radius:8px; margin-bottom:10px; align-items:center;">
                    <div>ระบบอิงจาก <strong>ยอดบริจาครายเดือน</strong> (ออโต้รีเซ็ตทุกเดือน)</div>
                    <div>ผ่านเกณฑ์: <strong style="color:var(--success);">${paidMembersCount}</strong> / <strong>${sortedAllMembers.length}</strong></div>
                </div>
                <div style="max-height:250px; overflow-y:auto; border:1px solid var(--border); border-radius:8px;" class="clan-scroll-area">
                    ${monthlyFeeListHtml || '<div style="padding:15px; text-align:center; color:var(--text-muted);">ไม่มีข้อมูลสมาชิก</div>'}
                </div>
            </div>
        `;
    }

    let availableQuestsHtml = '';
    if (canEdit && !availableQuests.error && Array.isArray(availableQuests) && availableQuests.length > 0) {
        let shuffleVotesHtml = '';
        if (votesData && !votesData.error && votesData.shuffleVotes && Array.isArray(votesData.shuffleVotes) && votesData.shuffleVotes.length > 0) {
             const voterIds = votesData.shuffleVotes;
             const voterNames = voterIds.map(vid => memberMap[vid] || 'Unknown').join(', ');
             shuffleVotesHtml = `
                <div style="font-size:0.75rem; color:#64748b; margin-top:4px; text-align:right; background:#f1f5f9; padding:2px 8px; border-radius:4px; display:inline-block;">
                    <span style="font-weight:bold;">🗳️ ${"คนโหวตสุ่ม"} (${voterIds.length}):</span> ${voterNames}
                </div>
             `;
        }

        availableQuestsHtml = `
        <div style="margin:30px 0 15px 0; border-top:1px dashed #e2e8f0; padding-top:20px;">
            <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:15px;">
                <div>
                    <h3 style="margin:0; color:#334155; font-size:1.1rem; display:flex; align-items:center; gap:5px;">🛒 ${"เควสที่สามารถซื้อได้"}</h3>
                    ${getQuestResetTimeDisplay()}
                </div>
                <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:flex-end; gap:8px; flex:1; min-width:250px;">
                    <button onclick="window.viewAllQuests()" style="background:#3b82f6; color:white; border:none; padding:6px 12px; border-radius:8px; cursor:pointer; font-weight:bold; font-size:0.85rem; display:flex; align-items:center; justify-content:center; flex:1; min-width:max-content; box-shadow:0 2px 4px rgba(0,0,0,0.1);">
                        <span class="material-icons" style="font-size:18px; margin-right:5px;">menu_book</span> ${"สารานุกรมเควส"}
                    </button>
                    <button onclick="window.shuffleClanQuests('${clanId}')" style="background:#f59e0b; color:white; border:none; padding:6px 12px; border-radius:8px; cursor:pointer; font-weight:bold; font-size:0.85rem; display:flex; align-items:center; justify-content:center; flex:1; min-width:max-content; box-shadow:0 2px 4px rgba(0,0,0,0.1);">
                        <span class="material-icons" style="font-size:18px; margin-right:5px;">shuffle</span> ${"สุ่มเควสใหม่"} (500 💰)
                    </button>
                    ${shuffleVotesHtml ? `<div style="width: 100%; display: flex; justify-content: flex-end;">${shuffleVotesHtml}</div>` : ''}
                </div>
            </div>
        </div>
        <div class="quest-grid">
        `;
        
        availableQuestsHtml += availableQuests.map(q => {
            const isGem = q.purchasableWithGems;
            const currencyIcon = isGem ? 'diamond' : 'monetization_on';
            const currencyColor = isGem ? '#d8b4fe' : '#fcd34d';
            const buyCost = isGem ? 350 + (135 * participatingMemberCount) : 2000 + (400 * participatingMemberCount);
            // 🌟 FIX: เพิ่มบรรทัดนี้ที่ขาดไป — เดิม imgUrl ไม่เคยถูกประกาศในสโคปนี้
            // ทำให้เกิด ReferenceError: imgUrl is not defined ตอน build ปุ่ม "ตั้งเวลาซื้ออัตโนมัติ"
            // ซึ่งจะทำให้ renderClanDashboard ทั้งฟังก์ชัน throw error แล้วหน้าจอค้างที่ loading ตลอดไป
            const imgUrl = q.promoImageUrl || 'https://via.placeholder.com/40';

            let voteHtml = '';
            if (votesData && !votesData.error && votesData.votes && votesData.votes[q.id]) {
                const voteCount = votesData.votes[q.id].length;
                if (voteCount > 0) voteHtml = `<div class="quest-votes-badge"><span class="material-icons" style="font-size:14px;">how_to_vote</span> ${voteCount}</div>`;
            }

            const rewardCount = q.rewards ? q.rewards.length : 0;
            const safeTitle = (q.title || 'Quest').replace(/'/g, "\\'");
            
            let claimBtn = '';
            let autoBuyBtn = '';
            
            if (!hasActiveQuest) {
                claimBtn = `
                    <button onclick="event.stopPropagation(); window.claimClanQuest('${clanId}', '${q.id}', '${safeTitle}')" 
                            style="background:#22c55e; color:white; border:none; padding:6px 16px; border-radius:8px; cursor:pointer; font-weight:bold; font-size:0.9rem; display:flex; align-items:center; margin-top:10px; width:100%; justify-content:center;">
                        <span class="material-icons" style="font-size:18px; margin-right:4px;">shopping_cart</span> ${"ซื้อเควส"}
                    </button>
                `;
            }

            autoBuyBtn = `
                <button onclick="event.stopPropagation(); window.scheduleQuest('${clanId}', '${q.id}', '${safeTitle}', '${imgUrl}')" 
                        class="btn-secondary"
                        style="padding:6px 14px; border-radius:8px; cursor:pointer; font-weight:700; font-size:0.82rem; display:flex; align-items:center; margin-top:6px; width:100%; justify-content:center; gap:4px;">
                    <span class="material-icons" style="font-size:16px;">schedule</span> คิวซื้อเควสอัตโนมัติ
                </button>
            `;

            return `
                <div class="quest-card-large" onclick="window.showQuestModal('${q.id}', true)">
                    <img src="${q.promoImageUrl}" referrerpolicy="no-referrer" class="quest-card-large-img">
                    ${voteHtml}
                    <div class="quest-card-footer" style="flex-direction:column; align-items:stretch;">
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <div class="quest-price-tag" style="color: ${currencyColor}; border: 1px solid var(--border); background: var(--bg-subtle); padding: 4px 8px; border-radius: 8px; display: inline-flex; align-items: center; gap: 4px; font-weight: bold; font-size: 0.85rem;">
                                <span class="material-icons" style="font-size:16px;">${currencyIcon}</span>
                                <span class="dynamic-buy-price" data-currency="${isGem?'gem':'gold'}">${buyCost.toLocaleString()}</span>
                            </div>
                            <div style="font-size:0.8rem; font-weight:bold; color:var(--text-muted); background:var(--bg-subtle); border: 1px solid var(--border); padding:4px 8px; border-radius:6px;">
                                ${rewardCount} รางวัลที่จะได้รับ
                            </div>
                        </div>
                        ${claimBtn}
                        ${autoBuyBtn}
                    </div>
                </div>
            `;
        }).join('');
        availableQuestsHtml += '</div>';
    }

    let announceSectionHtml = '';
    let announceListContent = ''; 
    
    if (canEdit) {
        const formHtml = `
            <div class="gg-panel" style="margin-bottom:20px;">
                <div class="gg-panel-title" style="margin-bottom:12px;">
                    <span class="material-icons">campaign</span>
                    <h3>${"ประกาศข้อความถึงคนในแคลน"}</h3>
                </div>
                <div class="gg-inline-form">
                    <textarea id="clan-announcement-input" class="gg-input" rows="2" placeholder="${"พิมพ์ข้อความประกาศของคุณที่นี่..."}"></textarea>
                    <button onclick="window.sendClanAnnouncement('${clanId}')" class="gg-btn-primary" style="align-self:flex-end; height:42px;">${"โพสต์"}</button>
                </div>
            </div>
        `;

        if (!announcements.error && Array.isArray(announcements) && announcements.length > 0) {
             announceListContent = announcements.map(a => `
                <div class="gg-clan-ann-item">
                    <div class="gg-clan-ann-meta">
                        <strong>${a.author || a.playerUsername || "หัวหน้า"}</strong>
                        <span>${formatDateThai(a.timestamp || a.creationTime)}</span>
                    </div>
                    <div class="gg-clan-ann-body">${linkify(a.content || a.msg || a.message)}</div>
                </div>
            `).join('');
        } else {
            announceListContent = `<div class="gg-muted" style="text-align:center; padding:14px;">${"ยังไม่มีประกาศในแคลน"}</div>`;
        }

        announceSectionHtml = `
            ${formHtml}
            <div class="gg-panel" style="margin-bottom:20px;">
                <div class="gg-panel-title" style="margin-bottom:12px;">
                    <span class="material-icons">history_edu</span>
                    <h3>${"ประกาศล่าสุด"}</h3>
                </div>
                <div id="clan-announcements-container">${announceListContent}</div>
            </div>
        `;
    }

    let membersHtml = '<div style="text-align:center; padding:20px;">No Data</div>';
    if (!members.error && Array.isArray(members)) {
        membersHtml = members.map(m => {
            const statusData = getPlayerStatusData(m);
            const bgStyle = getProfileColorStyle(m);

            const avatar = m.equippedAvatar?.url || (m.profileIconId ? `https://cdn-avatars.wolvesville.com/${m.profileIconId}` : 'https://via.placeholder.com/40');
            let roleBadge = '';
            let cardClass = '';
            if (info.leaderId === m.playerId) { roleBadge = `<span class="role-badge leader">${"หัวหน้า"}</span>`; cardClass = 'leader'; }
            else if (m.isCoLeader) { roleBadge = `<span class="role-badge coleader">${"รองหัวหน้า"}</span>`; cardClass = 'coleader'; }

            const isQuest = m.participateInClanQuests;
            let questIconHtml = canEdit 
                ? `<span class="material-icons quest-inline-icon clickable ${isQuest ? 'on' : 'off'}" onclick="event.stopPropagation(); window.toggleQuestFromList('${clanId}', '${m.playerId}', ${isQuest}, this)">${isQuest ? 'check_circle' : 'cancel'}</span>`
                : `<span class="material-icons quest-inline-icon ${isQuest ? 'on' : 'off'}">${isQuest ? 'check_circle' : 'cancel'}</span>`;

            const safeFlair = escapeJsString(m.flair);
            const displayFlair = m.flair ? m.flair : '<span style="opacity:0.5; font-style:italic;">-</span>';
            let flairHtml = canEdit 
                ? `<span class="member-flair flair-editable" onclick="event.stopPropagation(); window.editFlairFromList('${clanId}', '${m.playerId}', '${safeFlair}')">${displayFlair} <span class="material-icons" style="font-size:12px; vertical-align:middle; opacity:0.5;">edit</span></span>`
                : (m.flair ? `<span class="member-flair">${m.flair}</span>` : '');

            let adminActionsHtml = (canEdit && m.playerId !== info.leaderId) ? `
                <span class="material-icons action-icon kick-icon" onclick="event.stopPropagation(); window.kickMemberFromList('${clanId}', '${m.playerId}', '${m.username}')">person_remove</span>
                <span class="material-icons action-icon block-icon" onclick="event.stopPropagation(); window.blockMemberFromList('${clanId}', '${m.playerId}', '${m.username}')">block</span>
            ` : '';

            const safeUsername = escapeJsString(m.username);

            return `
                <div class="member-card ${cardClass}" onclick="fetchMemberDetails('${clanId}', '${m.playerId}', ${canEdit})">
                    <div id="member-avatar-${m.playerId}" class="member-avatar" style="background: url('${avatar}') center/cover no-repeat, ${bgStyle};"></div>
                    <div class="member-details">
                        <div style="display:flex; align-items:center; flex-wrap:wrap; gap:5px;">
                            <span style="font-weight:bold; font-size:1rem; color:#1e293b; cursor:pointer;" onclick="event.stopPropagation(); window.goToPlayerSearch('${safeUsername}')">${m.username || 'Unknown'}</span> 
                            ${roleBadge} ${questIconHtml} ${adminActionsHtml}
                        </div>
                        <div class="member-meta">
                            <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:${statusData.color};"></span> ${statusData.text} ${flairHtml}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    let chatHtml = '<div style="padding:15px; color:#ccc;">-</div>';
    if (!chat.error && Array.isArray(chat)) {
        // ใช้ [...chat] เพื่อก็อปปี้ Array ก่อน reverse ป้องกันบัคแชทสลับไปมา
        chatHtml = [...chat].reverse().map(msg => {
            const isBot = !!msg.playerBotId;
            const username = isBot ? `[BOT] ${msg.playerBotOwnerUsername}` : (msg.player?.username || memberMap[msg.playerId] || 'Unknown');
            const botStyle = isBot ? 'background:#e0f2fe; color:#0369a1; padding:2px 6px; border-radius:4px;' : '';
            
            let content = '';
            if (msg.emojiId) {
                const emojiData = globalEmojiMap.get(msg.emojiId);
                const emojiUrl = emojiData?.preview || `https://cdn.wolvesville.com/emojis/previews/emoji_${msg.emojiId}.png`; 
                content = `<img src="${emojiUrl}" referrerpolicy="no-referrer" class="chat-emoji-img" alt="Emoji" loading="lazy">`;
            } else content = linkify(msg.msg || '');

            const safeUsername = escapeJsString(username);
            const nameStyle = isBot ? `color:var(--primary-color); ${botStyle}` : `color:var(--primary-color); ${botStyle}; cursor:pointer; text-decoration:underline;`;
            const clickAttr = isBot ? '' : `onclick="window.goToPlayerSearch('${safeUsername}')"`;

            // ปุ่ม Tag ผู้เล่น (@)
            const tagBtn = `<span class="material-icons" style="font-size:14px; cursor:pointer; color:#8b5cf6; margin-right:4px; vertical-align:middle; transition:0.2s;" onmouseover="this.style.color='#6d28d9'" onmouseout="this.style.color='#8b5cf6'" onclick="window.tagPlayerInChat('${isBot ? msg.playerBotOwnerUsername : safeUsername}')" title="แท็กผู้เล่นนี้">alternate_email</span>`;

            return `
            <div style="margin-bottom:8px; border-bottom:1px solid #f1f5f9; padding-bottom:5px; line-height:1.4;">
                ${tagBtn}<strong style="${nameStyle}" ${clickAttr}>${username}</strong>: 
                <span style="color:${msg.isSystem?'#64748b':'#334155'}; word-break:break-word;">${content}</span>
                <div style="font-size:0.7rem; color:#94a3b8; margin-top:4px;">${formatDateThai(msg.creationTime || msg.date)}</div>
            </div>
        `}).join('');
    }

    let logsHtml = '<div style="padding:15px; color:#ccc;">-</div>';
    if (!logs.error && Array.isArray(logs)) {
        logsHtml = logs.map(l => `
            <div style="margin-bottom:5px; font-size:0.85rem;">
                <span style="color:#64748b;">[${formatDateThai(l.creationTime)}]</span> 
                <strong>${l.playerUsername || 'System'}</strong>: ${l.action || l.type} 
                ${l.targetPlayerUsername ? `-> ${l.targetPlayerUsername}` : ''}
            </div>
        `).join('');
    }

    let ledgerHtml = '<div style="padding:15px; color:#ccc;">-</div>';
    if (!ledger.error && Array.isArray(ledger)) {
        ledgerHtml = '<div class="ledger-list">';
        ledgerHtml += ledger.slice(0, 50).map(l => `
            <div class="ledger-item">
                <div class="ledger-meta">
                    <strong>${l.playerUsername || 'System'}</strong>
                    <span class="ledger-time">${formatDateThai(l.creationTime)}</span>
                </div>
                <div class="ledger-amount ${l.gold > 0 || l.gems > 0 ? 'income' : 'expense'}">
                    ${l.gold ? `<span>${l.gold > 0 ? '+' : ''}${l.gold.toLocaleString()} ${"ทอง"}</span>` : ''}
                    ${l.gems ? `<span>${l.gems > 0 ? '+' : ''}${l.gems.toLocaleString()} ${"เพชร"}</span>` : ''}
                </div>
            </div>
        `).join('');
        ledgerHtml += '</div>';
    }

    let historyHtml = `<div style="padding:15px; color:#ccc; text-align:center;">ไม่มีประวัติการทำเควส</div>`;
    if (!history.error && Array.isArray(history) && history.length > 0) {
        historyHtml = '<div class="history-list">';
        historyHtml += history.map(h => {
             const questTitle = h.quest?.title || `Tier ${h.tier}`;
             const questImage = h.quest?.promoImageUrl || 'https://via.placeholder.com/40';
             
             // ดึงค่าใหม่ที่ต้องการ
             const totalXp = h.xp || 0;
             const xpPerReward = h.xpPerReward || 0;
             const startTime = h.tierStartTime ? formatDateThai(h.tierStartTime) : '-';
             const endTime = h.tierEndTime || h.endTime ? formatDateThai(h.tierEndTime || h.endTime) : '-';

             let participantsHtml = '';
             if (h.participants && Array.isArray(h.participants)) {
                 const sortedParts = [...h.participants].sort((a, b) => b.xp - a.xp);
                 participantsHtml = sortedParts.map((p, index) => {
                     const medal = index === 0 ? '🥇' : (index === 1 ? '🥈' : (index === 2 ? '🥉' : `<span style="color:#64748b; font-weight:bold;">${index + 1}.</span>`));
                     const safeUsername = escapeJsString(p.username || 'Unknown');
                     
                     return `
                         <div style="display:flex; justify-content:space-between; font-size:0.85rem; padding:4px 0; border-bottom:1px dashed #eee;">
                             <span><span style="display:inline-block; width:20px; text-align:center;">${medal}</span> <strong style="cursor:pointer; text-decoration:underline;" onclick="window.goToPlayerSearch('${safeUsername}')">${p.username || 'Unknown'}</strong></span>
                             <span style="color:var(--primary-color);">${p.xp.toLocaleString()} XP</span>
                         </div>
                      `;
                  }).join('');
             }

             return `
                <div class="history-item" style="border-left:4px solid var(--primary-color); display:block; background: var(--card-bg); border: 1px solid var(--border); padding: 12px; margin-bottom: 10px; border-radius: 12px;">
                    <div style="display:flex; align-items:flex-start;">
                        <img src="${questImage}" style="width:48px; height:48px; border-radius:8px; margin-right:12px; object-fit:cover; border: 1px solid var(--border);">
                        <div style="display:flex; flex-direction:column; flex:1;">
                            <div style="font-weight:bold; color:var(--text-main); font-size:1rem; margin-bottom:4px;">${questTitle}</div>
                            
                            <div style="display:flex; flex-wrap:wrap; gap:8px; font-size:0.75rem; color:var(--text-muted); margin-bottom:6px;">
                                <span style="background:var(--bg-subtle); padding:3px 8px; border-radius:6px; border:1px solid var(--border);">
                                    <strong style="color:var(--primary-color);">XP รวม:</strong> ${totalXp.toLocaleString()}
                                </span>
                                <span style="background:var(--bg-subtle); padding:3px 8px; border-radius:6px; border:1px solid var(--border);">
                                    <strong style="color:var(--warning);">XP / รางวัล:</strong> ${xpPerReward.toLocaleString()}
                                </span>
                            </div>
                            
                            <div style="font-size:0.75rem; color:var(--text-muted); background:var(--bg-subtle); border: 1px solid var(--border); padding:6px 10px; border-radius:8px;">
                                <div style="margin-bottom:2px;"><span class="material-icons" style="font-size:13px; vertical-align:middle; color:var(--success);">play_arrow</span> <strong style="color:var(--text-secondary);">เริ่ม:</strong> ${startTime}</div>
                                <div><span class="material-icons" style="font-size:13px; vertical-align:middle; color:var(--danger);">stop</span> <strong style="color:var(--text-secondary);">สิ้นสุด:</strong> ${endTime}</div>
                            </div>
                        </div>
                    </div>
                    <details style="margin-top:10px; border-top:1px dashed var(--border); padding-top:8px;">
                        <summary style="cursor:pointer; font-size:0.85rem; color:var(--primary-color); font-weight:600; margin-bottom:5px;">รายชื่อผู้เข้าร่วม (${h.participants?.length || 0})</summary>
                        <div style="max-height:200px; overflow-y:auto; padding-right:5px;" class="clan-scroll-area">
                            ${participantsHtml || `<div style="color:var(--text-muted); font-size:0.8rem; text-align:center;">ไม่มีข้อมูลผู้เข้าร่วม</div>`}
                        </div>
                    </details>
                </div>
             `;
        }).join('');
        historyHtml += '</div>';
    }

    // 🌟 ระบบ Update หน้าต่างเฉพาะส่วนที่เปลี่ยนแปลงเพื่อลดการกระตุก (Background Update)
    if (isBackground && isFirstRender === false) {
        const clanContent = document.getElementById('clan-content-container');
        
        // 1. ดักจับและจำสถานะ Scroll + กล่องที่ถูกกาง
        const scrollStates = [];
        const detailsStates = [];
        if (clanContent) {
            clanContent.querySelectorAll('.clan-scroll-area, .ledger-list, .history-list').forEach(el => scrollStates.push(el.scrollTop));
            clanContent.querySelectorAll('details').forEach(el => detailsStates.push(el.hasAttribute('open')));
        }

        // อัปเดตข้อมูลแคลนแบบ Real-time (ยอดเงิน/เพชร)
        const cWalletGold = document.getElementById('clan-wallet-gold');
        if (cWalletGold && info && info.gold !== undefined) cWalletGold.innerText = info.gold.toLocaleString();
        
        const cWalletGems = document.getElementById('clan-wallet-gems');
        if (cWalletGems && info && info.gems !== undefined) cWalletGems.innerText = info.gems.toLocaleString();

        // 🌟 ฟังก์ชันอัปเดตแบบ "ฉลาด" (เปรียบเทียบจากโค้ดดิบ ถ้าข้อมูลไม่เปลี่ยน จะไม่กระตุกหน้าจอเลย!)
        const updateIfChanged = (id, newHtml) => {
            const el = document.getElementById(id);
            if (el && el._rawHtml !== newHtml) {
                const isChat = (id === 'clan-chat-container');
                const isAtBottom = isChat ? (el.scrollHeight - el.scrollTop <= el.clientHeight + 100) : false;
                
                el.innerHTML = newHtml;
                el._rawHtml = newHtml; // อัปเดตความจำ
                
                if (isChat && isAtBottom) el.scrollTop = el.scrollHeight;
                return true;
            }
            return false;
        };

        // ตรวจสอบและอัปเดตแต่ละกล่อง
        updateIfChanged('clan-chat-container', chatHtml);
        updateIfChanged('clan-announcements-container', announceListContent);
        updateIfChanged('clan-members-list', membersHtml);
        updateIfChanged('clan-logs-list', logsHtml);
        updateIfChanged('scheduled-quests-wrapper', scheduledHtml);
        updateIfChanged('active-quest-wrapper', questsHtml);
        updateIfChanged('fee-tracker-wrapper', feeTrackerHtml);
        updateIfChanged('xp-tracker-wrapper', xpTrackerHtml);
        updateIfChanged('monthly-fee-wrapper', monthlyFeeTrackerHtml);
        updateIfChanged('available-quests-wrapper', availableQuestsHtml);
        updateIfChanged('clan-ledger-list', ledgerHtml);
        updateIfChanged('clan-history-list', historyHtml);

        const cTimer = document.getElementById('quest-reset-timer'); 
        if (cTimer) cTimer.outerHTML = getQuestResetTimeDisplay();

        // 2. คืนค่า Scroll และการกางกล่อง (เฉพาะกล่องที่มีการอัปเดตเท่านั้น)
        if (clanContent) {
            clanContent.querySelectorAll('details').forEach((el, i) => {
                if (detailsStates[i]) el.setAttribute('open', '');
            });
            requestAnimationFrame(() => {
                clanContent.querySelectorAll('.clan-scroll-area, .ledger-list, .history-list').forEach((el, i) => {
                    if (scrollStates[i] !== undefined) el.scrollTop = scrollStates[i];
                });
            });
        }

        return; 
    }

    // -- การโหลดครั้งแรกเต็มจอ (Full Render) --
    isFirstRender = false;
    
    const profileHeader = `
        <div class="gg-clan-hero">
            <div class="gg-clan-hero-bar"></div>
            <div class="gg-clan-hero-body">
                <div class="gg-clan-emblem">${info.tag || '🛡️'}</div>
                <div class="gg-clan-hero-info">
                    <div class="gg-clan-title-row">
                        <h2>[${info.tag || 'CLAN'}] ${info.name}</h2>
                        <div class="clan-wallet" style="margin:0;">
                            <span class="currency-badge gold"><span class="material-icons" style="font-size:16px;">monetization_on</span> <span id="clan-wallet-gold">${info.gold?.toLocaleString() || 0}</span></span>
                            <span class="currency-badge gems"><span class="material-icons" style="font-size:16px;">diamond</span> <span id="clan-wallet-gems">${info.gems?.toLocaleString() || 0}</span></span>
                        </div>
                    </div>
                    <div class="gg-clan-stats-strip">
                        <span class="v2-chip">🌐 ${info.language || '-'}</span>
                        <span class="v2-chip">👥 สมาชิก ${info.memberCount ?? 0}</span>
                        <span class="v2-chip">⚡ XP ${info.xp?.toLocaleString() || 0}</span>
                        <span class="v2-chip">🏆 ประวัติเควส ${info.questHistoryCount !== undefined ? info.questHistoryCount.toLocaleString() : 0}</span>
                        <span class="v2-chip">📅 ก่อตั้ง ${formatDateThai(info.creationTime)}</span>
                        <span class="gg-id-pill" onclick="navigator.clipboard?.writeText('${info.id}')" title="คลิกเพื่อคัดลอก Clan ID">ID: ${info.id}</span>
                    </div>
                    <div class="gg-clan-bio-box clan-bio">${linkify(info.description || '-')}</div>
                </div>
            </div>
        </div>
    `;

    const activeClanTab = window._activeClanTab || 'quests';
    const tabPaneCls = (name) => `gg-clan-pane${activeClanTab === name ? ' active' : ''}`;
    const tabBtnCls = (name) => `gg-tab${activeClanTab === name ? ' active' : ''}`;

    let mainContent = `
        <div class="gg-tabs gg-clan-tabs" id="clan-hub-tabs">
            <button type="button" class="${tabBtnCls('quests')}" data-ctab="quests" onclick="window.switchClanTab('quests')">
                <span class="material-icons">flag</span> เควส & คิวซื้อ
            </button>
            <button type="button" class="${tabBtnCls('members')}" data-ctab="members" onclick="window.switchClanTab('members')">
                <span class="material-icons">group</span> สมาชิก (${info.memberCount})
            </button>
            ${canEdit ? `
            <button type="button" class="${tabBtnCls('fees')}" data-ctab="fees" onclick="window.switchClanTab('fees')">
                <span class="material-icons">price_check</span> เช็กยอด & ค่าแคลน
            </button>
            ` : ''}
            <button type="button" class="${tabBtnCls('comms')}" data-ctab="comms" onclick="window.switchClanTab('comms')">
                <span class="material-icons">chat</span> แชท & ประกาศ
            </button>
            <button type="button" class="${tabBtnCls('records')}" data-ctab="records" onclick="window.switchClanTab('records')">
                <span class="material-icons">receipt_long</span> บัญชี & ประวัติ
            </button>
        </div>

        <!-- TAB 1: QUESTS -->
        <div class="${tabPaneCls('quests')}" data-cpane="quests">
            <div class="gg-panel">
                <div class="gg-panel-head">
                    <div class="gg-panel-title">
                        <span class="material-icons">flag</span>
                        <h3>เควสที่กำลังดำเนินการ & เควสที่ซื้อได้</h3>
                    </div>
                    <button id="reload-quest-btn" onclick="window.reloadActiveQuest('${clanId}', ${canEdit})" class="gg-btn-ghost">
                        <span class="material-icons">refresh</span> โหลดข้อมูลใหม่
                    </button>
                </div>
                <div id="clan-quests-container">
                    <div id="scheduled-quests-wrapper">${scheduledHtml}</div>
                    <div id="active-quest-wrapper">${questsHtml}</div>
                    <div id="available-quests-wrapper">${availableQuestsHtml}</div>
                </div>
            </div>
        </div>

        <!-- TAB 2: MEMBERS -->
        <div class="${tabPaneCls('members')}" data-cpane="members">
            <div class="gg-panel">
                <div class="gg-panel-head">
                    <div class="gg-panel-title">
                        <span class="material-icons">group</span>
                        <h3>สมาชิกทั้งหมด (${info.memberCount})</h3>
                    </div>
                    <div style="font-size:0.78rem; display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        ${canEdit ? `
                        <button onclick="window.openInactivityMonitor('${clanId}')" class="gg-btn-mini-danger">
                            <span class="material-icons" style="font-size:15px;">person_search</span> ตรวจสอบคนออฟไลน์
                        </button>
                        ` : ''}
                        <button onclick="window.toggleAllQuestParticipation('${clanId}', true)" class="gg-btn-mini-ok">เปิดทุกคน</button>
                        <button onclick="window.toggleAllQuestParticipation('${clanId}', false)" class="gg-btn-mini-danger">ปิดทุกคน</button>
                    </div>
                </div>
                <div id="clan-members-list" class="member-list">
                    ${membersHtml}
                </div>
            </div>
        </div>

        <!-- TAB 3: FEES & XP TRACKERS -->
        ${canEdit ? `
        <div class="${tabPaneCls('fees')}" data-cpane="fees">
            <div class="gg-clan-fee-grid">
                <div id="fee-tracker-wrapper">${feeTrackerHtml}</div>
                <div id="xp-tracker-wrapper">${xpTrackerHtml}</div>
                <div id="monthly-fee-wrapper">${monthlyFeeTrackerHtml}</div>
            </div>
        </div>
        ` : `<div id="fee-tracker-wrapper" style="display:none;"></div><div id="xp-tracker-wrapper" style="display:none;"></div><div id="monthly-fee-wrapper" style="display:none;"></div>`}

        <!-- TAB 4: CHAT & ANNOUNCEMENTS -->
        <div class="${tabPaneCls('comms')}" data-cpane="comms">
            <div class="stats-grid stats-grid-row2" style="align-items: start;">
                <div class="gg-panel">
                    <div class="gg-panel-title" style="margin-bottom:12px;"><span class="material-icons">chat</span> <h3>แชทแคลน</h3></div>
                    <div id="clan-chat-container" class="clan-scroll-area" style="max-height:420px;">${chatHtml}</div>
                    <div class="gg-inline-form" style="margin-top:12px; padding-top:12px; border-top:1px solid var(--border);">
                        <input type="text" id="clan-chat-input" class="gg-input" placeholder="พิมพ์ข้อความแชท..." onkeydown="if(event.key==='Enter') window.sendClanChatMessage('${clanId}')">
                        <button onclick="window.sendClanChatMessage('${clanId}')" class="gg-btn-primary"><span class="material-icons" style="font-size:18px;">send</span></button>
                    </div>
                </div>
                <div>
                    ${announceSectionHtml || `<div class="gg-panel"><div class="gg-panel-title" style="margin-bottom:12px;"><span class="material-icons">campaign</span> <h3>ประกาศแคลน</h3></div><div id="clan-announcements-container" class="gg-muted" style="text-align:center; padding:24px;">ยังไม่มีประกาศในแคลน</div></div>`}
                </div>
            </div>
        </div>

        <!-- TAB 5: LEDGER, HISTORY, LOGS & BLOCKLIST -->
        <div class="${tabPaneCls('records')}" data-cpane="records">
            <div class="stats-grid stats-grid-row2" style="align-items: start;">
                <div class="gg-panel">
                    <div class="gg-panel-title" style="margin-bottom:12px;"><span class="material-icons">account_balance_wallet</span> <h3>บัญชีรายรับ-รายจ่ายแคลน</h3></div>
                    <div id="clan-ledger-list" class="clan-scroll-area">${ledgerHtml}</div>
                </div>
                <div class="gg-panel">
                    <div class="gg-panel-title" style="margin-bottom:12px;"><span class="material-icons">history_toggle_off</span> <h3>ประวัติการทำเควส</h3></div>
                    <div id="clan-history-list" class="clan-scroll-area">${historyHtml}</div>
                </div>
            </div>

            <div class="gg-panel" style="margin-top:18px;">
                <div class="gg-panel-title" style="margin-bottom:12px;"><span class="material-icons">history</span> <h3>บันทึกกิจกรรมแคลน</h3></div>
                <div id="clan-logs-list" class="clan-scroll-area">${logsHtml}</div>
            </div>

            ${canEdit ? `
            <div class="gg-panel" style="margin-top:18px;">
                <div class="gg-panel-title" style="margin-bottom:12px;"><span class="material-icons" style="color:var(--danger);">block</span> <h3>จัดการแบล็คลิสต์ (บัญชีดำ)</h3></div>
                <div class="gg-inline-form" style="margin-bottom:14px;">
                    <input type="text" id="manual-block-input" class="gg-input" placeholder="ระบุ ID ผู้เล่น (UUID) ที่ต้องการบล็อค...">
                    <button onclick="window.manualAddToBlocklist('${clanId}')" class="gg-btn-danger">บล็อคผู้เล่น</button>
                </div>
                <div class="blocklist-grid">
                    ${blockedMembers.length > 0 && !blockedMembers.error 
                        ? blockedMembers.map(m => `
                            <div class="blocked-member-card">
                                <div class="blocked-member-info">
                                    <img src="${m.equippedAvatar?.url || (m.profileIconId ? `https://cdn-avatars.wolvesville.com/${m.profileIconId}` : 'https://via.placeholder.com/40')}" class="blocked-avatar" onerror="this.src='https://via.placeholder.com/40'">
                                    <span class="blocked-name" onclick="event.stopPropagation(); window.goToPlayerSearch('${escapeJsString(m.username)}')" title="Profile">${m.username || 'Unknown'}</span>
                                </div>
                                <button class="btn-unblock-icon" onclick="window.unblockMember('${clanId}', '${m.id}')" title="ปลดบล็อค"><span class="material-icons" style="font-size:18px;">lock_open</span></button>
                            </div>
                          `).join('') 
                        : `<div class="gg-muted" style="grid-column:1/-1; text-align:center; padding:20px;">ไม่มีรายชื่อผู้เล่นที่ถูกบล็อค</div>`}
                </div>
            </div>
            ` : ''}
        </div>
    `;

    clanContentContainer.innerHTML = profileHeader + mainContent;
    const finalChatContainer = document.getElementById('clan-chat-container');
    if (finalChatContainer) finalChatContainer.scrollTop = finalChatContainer.scrollHeight;

    window.switchClanTab = (tabName) => {
        window._activeClanTab = tabName;
        document.querySelectorAll('#clan-hub-tabs [data-ctab]').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-ctab') === tabName);
        });
        document.querySelectorAll('.gg-clan-pane[data-cpane]').forEach(p => {
            p.classList.toggle('active', p.getAttribute('data-cpane') === tabName);
        });
        if (tabName === 'comms') {
            const chatBox = document.getElementById('clan-chat-container');
            if (chatBox) chatBox.scrollTop = chatBox.scrollHeight;
        }
    };

    // 🌟 3. ฝังความจำ (Raw HTML) ให้ทุกกล่องตอนโหลดครั้งแรกสุด เพื่อให้ระบบจับสังเกตการเปลี่ยนแปลงได้!
    const setRawHtml = (id, htmlStr) => { const el = document.getElementById(id); if(el) el._rawHtml = htmlStr; };
    
    setRawHtml('clan-chat-container', chatHtml);
    setRawHtml('clan-announcements-container', announceListContent);
    setRawHtml('clan-members-list', membersHtml);
    setRawHtml('clan-logs-list', logsHtml);
    setRawHtml('scheduled-quests-wrapper', scheduledHtml);
    setRawHtml('active-quest-wrapper', questsHtml);
    setRawHtml('fee-tracker-wrapper', feeTrackerHtml);
    setRawHtml('xp-tracker-wrapper', xpTrackerHtml);
    setRawHtml('monthly-fee-wrapper', monthlyFeeTrackerHtml);
    setRawHtml('available-quests-wrapper', availableQuestsHtml);
    setRawHtml('clan-ledger-list', ledgerHtml);
    setRawHtml('clan-history-list', historyHtml);

    // --- เริ่มระบบจับเวลา (Cooldown Timer) ---
    if (questCooldownInterval) clearInterval(questCooldownInterval);
    questCooldownInterval = setInterval(() => {
        const timerEl = document.getElementById('tier-cooldown-timer');
        if (timerEl) {
            const targetTime = parseInt(timerEl.getAttribute('data-time'));
            const diff = targetTime - Date.now();
            if (diff <= 0) {
                timerEl.innerText = "00:00:00";
            } else {
                const h = Math.floor(diff / (1000 * 60 * 60));
                const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                const s = Math.floor((diff % (1000 * 60)) / 1000);
                timerEl.innerText = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
            }
        }
    }, 1000);

    // --- เริ่มระบบจับเวลา Fee Tracker ---
    if (inlineQfeeTimerInterval) clearInterval(inlineQfeeTimerInterval);
    inlineQfeeTimerInterval = setInterval(() => {
        const el = document.getElementById('inline-qfee-timer');
        if (!el) return;
        const targetMs = parseInt(el.getAttribute('data-time'));
        const type = el.getAttribute('data-type');
        const now = Date.now();
        
        if (now >= targetMs) {
            if (type === 'end') {
                el.parentElement.innerHTML = '<span style="color:#ef4444; font-weight:bold;">หมดเวลาแล้ว! (ยอดใหม่จะไม่นำมานับ)</span>';
            } else {
                el.parentElement.innerHTML = '<span style="color:#16a34a; font-weight:bold;">เริ่มรอบแล้ว! (รีเฟรชเพื่ออัปเดต)</span>';
            }
            clearInterval(inlineQfeeTimerInterval);
        } else {
            const diff = targetMs - now;
            const d = Math.floor(diff / (1000 * 60 * 60 * 24));
            const h = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const s = Math.floor((diff % (1000 * 60)) / 1000);
            let tStr = '';
            if(d>0) tStr += `${d} วัน `;
            if(h>0 || d>0) tStr += `${h} ชม. `;
            if(m>0 || h>0 || d>0) tStr += `${m} นาที `;
            tStr += `${s} วิ`;
            el.innerText = tStr;
        }
    }, 1000);
}

window.showRoleModal = (roleId) => {
    let role = rolesCache.get(roleId);

    // 🌟 ระบบพิเศษ: ดักจับบทบาท "สุ่ม" ชนิดใหม่ที่ยังไม่มีข้อมูลจาก API ของเกม 🌟
    if (!role) {
        if (roleId.startsWith('random-')) {
            const formattedName = roleId.replace(/-/g, ' ').toUpperCase();
            role = {
                id: roleId,
                name: formattedName,
                team: 'RANDOM',
                aura: 'UNKNOWN',
                description: `การ์ดนี้จะทำหน้าที่สุ่มบทบาทในหมวดหมู่ <strong>${formattedName}</strong><br><br><span style="font-size:0.85rem; color:#64748b;">(ปล. บทบาทสุ่มชนิดนี้ยังไม่มีคำอธิบายและรูปภาพแบบเต็มในฐานข้อมูล API ของเกมครับ)</span>`,
                image: { url: EMBEDDED_ICONS.UNKNOWN }
            };
        } else {
            return showCustomAlert("แจ้งเตือน", 'Role not found.');
        }
    }

    const imgUrl = role.image?.url || EMBEDDED_ICONS.UNKNOWN;
    const isEn = false;
    
    let advancedHtml = '';
    if (advancedRolesMappingCache[role.id] && advancedRolesMappingCache[role.id].length > 0) {
        const advRoles = advancedRolesMappingCache[role.id].map(id => {
            const r = rolesCache.get(id); return r ? r.name : id.replace(/-/g, ' ');
        }).join(', ');
        advancedHtml = `<div class="gg-rmodal-note"><strong>🌟 บทบาทขั้นสูง (อัปเกรด):</strong> ${advRoles}</div>`;
    }

    let randomHtml = '';
    if (randomRolesMappingCache[role.id] && randomRolesMappingCache[role.id].length > 0) {
         const subRoles = randomRolesMappingCache[role.id].map(id => {
            const r = rolesCache.get(id); return r ? r.name : id.replace(/-/g, ' ');
         }).join(', ');
         randomHtml = `<div class="gg-rmodal-note"><strong>🎲 สามารถสุ่มเกิดเป็น:</strong> ${subRoles}</div>`;
    }

    let isRankedExcluded = rankedRandomExcludedRolesCache.includes(role.id) ? 
        `<span class="gg-rmodal-pill gg-rmodal-danger">ไม่สุ่มในโหมดจัดอันดับ</span>` : '';

    let teamColor = '#64748b'; 
    if(role.team === 'VILLAGER') teamColor = '#3b82f6';
    else if(role.team === 'WEREWOLF') teamColor = '#ef4444';
    else if(role.team === 'SOLO') teamColor = '#f59e0b';
    else if(role.team === 'RANDOM') teamColor = '#a855f7';

    const content = `
        <div class="gg-rmodal-head">
            <div class="gg-rmodal-icon" style="--team-color:${teamColor};">
                <img src="${imgUrl}" referrerpolicy="no-referrer" alt="${role.name}" onerror="this.src='${EMBEDDED_ICONS.UNKNOWN}'">
            </div>
            <h2 class="gg-rmodal-title">${role.name}</h2>
            <div class="gg-rmodal-pills">
                <span class="gg-rmodal-pill" style="background:${teamColor}22; color:${teamColor}; border-color:${teamColor}55;">ฝ่าย: ${role.team}</span>
                <span class="gg-rmodal-pill">ออร่า: ${role.aura}</span>
                ${isRankedExcluded}
            </div>
        </div>
        <div class="gg-rmodal-desc">"${role.description}"</div>
        ${advancedHtml}
        ${randomHtml}
    `;
    showCustomInfoModal(role.name, content);
};

function getRoleTeamGroup(team) {
    if (!team) return 'SOLO';
    if (team === 'VILLAGER') return 'VILLAGER';
    if (team === 'WEREWOLF') return 'WEREWOLF';
    if (team === 'RANDOM' || team.startsWith('RANDOM_')) return 'RANDOM';
    return 'SOLO';
}

async function initRoleWiki() {
    const container = document.getElementById('role-wiki-container');
    
    if (rolesCache.size === 0) {
        container.innerHTML = `<div class="gg-loading"><span class="material-icons loading-spinner">sync</span><p>กำลังโหลดข้อมูลบทบาท...</p></div>`;
        await fetchAndCacheRoles();
    }
    if (rolesCache.size === 0) return container.innerHTML = `<div style="text-align:center; color:#ef4444; padding:20px;">Error Loading Roles</div>`;

    if (typeof window.filterRoleWiki === 'function') {
        window.filterRoleWiki();
    } else {
        renderRoleGrid(Array.from(rolesCache.values()));
    }
}

function renderRoleGrid(roles) {
    const container = document.getElementById('role-wiki-container');
    if (!roles || roles.length === 0) return container.innerHTML = `<div class="v2-card" style="text-align:center; padding:40px;"><div class="v2-muted">ไม่พบบทบาทที่ค้นหา</div></div>`;

    const html = roles.map(r => {
        const imgUrl = r.image?.url || EMBEDDED_ICONS.UNKNOWN;
        const group = getRoleTeamGroup(r.team);
        let teamColor = '#f59e0b';
        if (group === 'VILLAGER') teamColor = '#3b82f6';
        else if (group === 'WEREWOLF') teamColor = '#ef4444';
        else if (group === 'RANDOM') teamColor = '#a855f7';

        const teamText = r.team || group;

        return `
            <div class="v2-role-card" style="--team-color:${teamColor};" onclick="window.showRoleModal('${r.id}')">
                <div class="v2-role-bar"></div>
                <div class="v2-role-icon-wrap">
                    <img src="${imgUrl}" referrerpolicy="no-referrer" loading="lazy" alt="${r.name}" onerror="this.src='${EMBEDDED_ICONS.UNKNOWN}'">
                </div>
                <div class="v2-role-info">
                    <strong title="${r.name}">${r.name}</strong>
                    <span class="v2-role-team">${teamText}</span>
                </div>
            </div>
        `;
    }).join('');
    container.innerHTML = `<div class="v2-role-grid">${html}</div>`;
}

async function initQuestWiki() {
    const container = document.getElementById('quest-wiki-container');
    if (allQuestsCache.length > 0) return renderWikiGrid(allQuestsCache);

    container.innerHTML = `<div class="v2-loading-box" style="grid-column:1/-1;"><span class="material-icons loading-spinner">sync</span><div>${"กำลังโหลดข้อมูลเควส..."}</div></div>`;

    try {
        const [res, _] = await Promise.all([fetchData('/clans/quests/all'), fetchAndCacheAvatarItems()]);
        if (res.error) return container.innerHTML = `<div class="v2-card" style="text-align:center; color:#ef4444; grid-column:1/-1;">Error: ${res.message}</div>`;
        if (Array.isArray(res)) { allQuestsCache = res; renderWikiGrid(allQuestsCache); }
    } catch (e) { container.innerHTML = `<div class="v2-card" style="text-align:center; color:#ef4444; grid-column:1/-1;">Critical Error</div>`; }
}

window.viewAllQuests = async () => document.querySelector('.nav-link[data-page="quest-wiki"]')?.click();

function renderWikiGrid(quests) {
    const container = document.getElementById('quest-wiki-container');
    if (!quests || quests.length === 0) return container.innerHTML = `<div class="v2-card" style="text-align:center; grid-column:1/-1; padding:36px;"><div class="v2-muted">ไม่พบเควสในหมวดนี้</div></div>`;

    const html = quests.map(q => {
        const isGem = q.purchasableWithGems;
        const currencyIcon = isGem ? 'diamond' : 'monetization_on';
        const imgUrl = q.promoImageUrl || 'https://via.placeholder.com/300x150?text=No+Image';
        const rewardCount = q.rewards ? q.rewards.length : 0;

        return `
            <div class="v2-quest-card" onclick="window.showQuestModal('${q.id}', false)">
                <div class="v2-quest-media">
                    <img src="${imgUrl}" loading="lazy" alt="Clan Quest">
                    <span class="v2-quest-badge ${isGem ? 'is-gem' : 'is-gold'}">
                        <span class="material-icons">${currencyIcon}</span>
                        ${isGem ? 'เควสเพชร' : 'เควสทอง'}
                    </span>
                </div>
                <div class="v2-quest-foot">
                    <span class="v2-quest-rewards">
                        <span class="material-icons">card_giftcard</span>
                        ${rewardCount} ${"รางวัลที่จะได้รับ"}
                    </span>
                    <span class="v2-quest-cta">ดูของรางวัล →</span>
                </div>
                ${(() => { questDetailsCache.set(q.id, q); return ''; })()} 
            </div>
        `;
    }).join('');

    if (container) {
        container.innerHTML = html; 
    }
}

// Initialize on Load
document.addEventListener('DOMContentLoaded', () => {

    sendIncrementSignal('visitors');
    fetchAndDisplayData();
    fetchDonateUsername();

    const statsRangeSelect = document.getElementById('stats-range-select');
    if (statsRangeSelect) {
        statsRangeSelect.addEventListener('change', (e) => {
            fetchAndDisplayStatsOnly(e.target.value);
        });
    }

    const k = localStorage.getItem('wolvesville_api_key');
    if(k) { apiKeyInput.value = k; if(apiKeyStatus) apiKeyStatus.innerHTML = '✅ OK'; }

    navLinks.forEach(l => {
        l.addEventListener('click', (e) => {
            e.preventDefault();
            navLinks.forEach(n => n.classList.remove('active'));
            l.classList.add('active');
            const t = l.dataset.page;
            pages.forEach(p => {
                p.style.display = p.id === t ? 'block' : 'none';
                if(p.id === t) p.classList.add('active-page');
            });
            if(window.innerWidth<=768) {
                appContainer.classList.remove('sidebar-pushed');
                if(hamburgerBtn) hamburgerBtn.querySelector('.material-icons').textContent = 'menu';
            }
            if(t==='dashboard') fetchAndDisplayData();
            else if(t==='role-wiki') initRoleWiki(); 
            else if(t==='quest-wiki') initQuestWiki(); 
            else if(t==='game-modes') initGameModes(); // 🌟 เพิ่มบรรทัดนี้
            else if(t==='settings') {
                const cur = localStorage.getItem('wolvesville_api_key');
                if(cur) apiKeyInput.value = cur;
            }
        });
    });

    if(hamburgerBtn) {
        hamburgerBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            appContainer.classList.toggle('sidebar-pushed');
            hamburgerBtn.querySelector('.material-icons').textContent = appContainer.classList.contains('sidebar-pushed') ? 'menu_open' : 'menu';
        });
        document.addEventListener('click', (e) => {
            if(window.innerWidth<=768 && appContainer.classList.contains('sidebar-pushed') && !e.target.closest('.sidebar') && !e.target.closest('.hamburger-btn')) {
                appContainer.classList.remove('sidebar-pushed');
                hamburgerBtn.querySelector('.material-icons').textContent = 'menu';
            }
        });
    }

    if(saveApiKeyBtn) saveApiKeyBtn.addEventListener('click', async () => {
        const v = apiKeyInput.value.trim();
        if(v.length>10) { 
            const isConfirmed = await showApiConsentModal();
            if (isConfirmed) {
                localStorage.setItem('wolvesville_api_key',v); 
                showCustomAlert("สำเร็จ", '✅ ' + ('บันทึก API Key เรียบร้อยแล้ว')); 
                fetchAndDisplayData(); 
            }
        }
        else showCustomAlert("แจ้งเตือน", 'รูปแบบ API Key ไม่ถูกต้อง');
    });

    if(searchPlayerBtn) searchPlayerBtn.addEventListener('click', searchAndDisplayPlayer);
    if(usernameInput) usernameInput.addEventListener('keydown', (e) => { if(e.key==='Enter') searchAndDisplayPlayer(); });
    if(searchClanBtn) searchClanBtn.addEventListener('click', searchClan);
    if(myClanBtn) myClanBtn.addEventListener('click', fetchMyClan);
    if(clanNameInput) clanNameInput.addEventListener('keydown', (e) => { if(e.key==='Enter') searchClan(); });

    // --- ระบบฟีดแบค (ปุ่มลอย & ส่งเข้า Discord Webhook พร้อมรูปภาพ) ---
    const fabBtn = document.getElementById('floating-feedback-btn');
    const feedbackModal = document.getElementById('feedback-modal');
    const closeFeedbackBtn = document.getElementById('close-feedback-modal');
    const submitFeedbackBtn = document.getElementById('submit-feedback-btn');

    if (fabBtn && feedbackModal && closeFeedbackBtn) {
        fabBtn.addEventListener('click', () => { feedbackModal.style.display = 'flex'; });
        closeFeedbackBtn.addEventListener('click', () => { feedbackModal.style.display = 'none'; });
        feedbackModal.addEventListener('click', (e) => { if (e.target === feedbackModal) feedbackModal.style.display = 'none'; });
    }

    if (submitFeedbackBtn) {
        submitFeedbackBtn.addEventListener('click', async () => {
            const topic = document.getElementById('feedback-topic').value;
            const msg = document.getElementById('feedback-msg').value.trim();
            const imageInput = document.getElementById('feedback-image');

            if (!msg && imageInput.files.length === 0) {
                return showCustomAlert("แจ้งเตือน", 'กรุณาพิมพ์ข้อความ หรือแนบรูปภาพก่อนกดส่งครับ');
            }

            const originalText = submitFeedbackBtn.innerHTML;
            submitFeedbackBtn.innerHTML = '<span class="material-icons loading-spinner" style="font-size: 20px;">sync</span> ...';
            submitFeedbackBtn.disabled = true;

            try {
                // ⚠️ DISCORD WEBHOOK URL ⚠️
                const WEBHOOK_URL = 'https://discord.com/api/webhooks/1474347018989080702/rUWUi5RJ41LvhcezeInrYbg-7mqP1OuH0dFu6ROB_E8FzHSZaRBnb5p8ka-dydMuyxwk'; 

                let embedColor = 3447003; // สีน้ำเงิน
                let embedTitle = '📝 แจ้งเตือนทั่วไป (Other)';
                
                if (topic === 'bug') { 
                    embedColor = 16711680; // สีแดง
                    embedTitle = '🐛 รายงานปัญหา (Bug)'; 
                } else if (topic === 'suggestion') { 
                    embedColor = 16776960; // สีเหลือง
                    embedTitle = '💡 ข้อเสนอแนะ (Suggestion)'; 
                } 

                const formData = new FormData();
                const payload = {
                    username: "Web Feedback",
                    avatar_url: "https://cdn-icons-png.flaticon.com/512/3592/3592869.png",
                    // ⬇️ ตรงนี้คือส่วนที่ใช้แท็กคุณ
                    content: "🔔 **ก๊อกๆ มีฟีดแบคใหม่เข้ามาครับ!** <@757200592673308673>", 
                    embeds: [{
                        title: embedTitle,
                        color: embedColor,
                        fields: [
                            {
                                name: "💬 รายละเอียดข้อความ",
                                value: msg ? `>>> ${msg}` : "*ไม่มีข้อความ (แนบมาแค่รูปภาพ)*",
                                inline: false
                            }
                        ],
                        footer: {
                            text: "ส่งจากเว็บไซต์ Wolvesville API Dashboard",
                            icon_url: "https://cdn-icons-png.flaticon.com/512/3592/3592869.png"
                        },
                        timestamp: new Date().toISOString()
                    }]
                };

                if (imageInput.files.length > 0) {
                    const file = imageInput.files[0];
                    formData.append('file', file, file.name);
                    payload.embeds[0].image = { url: `attachment://${file.name}` };
                }

                formData.append('payload_json', JSON.stringify(payload));
                const response = await fetch(WEBHOOK_URL, { method: 'POST', body: formData });

                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                
                showCustomAlert("สำเร็จ", '✅ ส่งข้อความสำเร็จ ขอบคุณสำหรับข้อเสนอแนะครับ!');
                document.getElementById('feedback-msg').value = ''; 
                imageInput.value = '';
                feedbackModal.style.display = 'none';
                
            } catch (e) {
                console.error(e);
                showCustomAlert("เกิดข้อผิดพลาด", '❌ ' + e.message);
            } finally {
                submitFeedbackBtn.innerHTML = originalText;
                submitFeedbackBtn.disabled = false;
            }
        });
    }

// ==========================================
// GAME MODES & ROLE ROTATIONS SYSTEM
// ==========================================

// 🌟 สร้างตัวแปรเก็บแคช (Cache) ไว้บนสุดของหมวดนี้
let gameModesCache = null;

async function initGameModes() {
    const container = document.getElementById('game-modes-container');
    if (!container) return;

    // 🌟 เช็คก่อนเลยว่าเคยโหลดมาหรือยัง ถ้ามีแล้วก็ดึงของเก่ามาโชว์ทันที! (ไม่ต้องโหลดใหม่)
    if (gameModesCache) {
        return renderGameModes(gameModesCache, container);
    }

    // ตรวจสอบว่าดึงข้อมูลรูปและชื่อบทบาทมาหรือยัง (ถ้ายัง ให้ดึงก่อน)
    if (rolesCache.size === 0) {
        container.innerHTML = `<div style="text-align:center; padding:60px;"><span class="material-icons loading-spinner" style="font-size:50px; color:#cbd5e1;">sync</span><div style="margin-top:15px; font-size:1.1rem;">กำลังโหลดฐานข้อมูลบทบาท...</div></div>`;
        await fetchAndCacheRoles();
    }

    container.innerHTML = `<div style="text-align:center; padding:60px;"><span class="material-icons loading-spinner" style="font-size:50px; color:#cbd5e1;">sync</span><div style="margin-top:15px; font-size:1.1rem;">กำลังโหลดข้อมูลโหมดเกม...</div></div>`;

    try {
        // ยิง API ดึงข้อมูล Role Rotations
        const res = await fetchData('/roleRotations');
        if (res.error) {
            return container.innerHTML = `<div style="text-align:center; color:red; padding:30px;">❌ Error: ${res.message}</div>`;
        }
        
        if (Array.isArray(res)) {
            // 🌟 บันทึกข้อมูลที่เพิ่งโหลดมาเก็บไว้ในแคช!
            gameModesCache = res; 
            renderGameModes(res, container);
        }
    } catch (e) {
        container.innerHTML = `<div style="text-align:center; color:red; padding:30px;">❌ Error: ${e.message}</div>`;
    }
}

function renderGameModes(modes, container) {
    let html = '<div style="display:grid; gap:20px;">';
    
    modes.forEach(mode => {
        const modeName = mode.gameModeName || mode.gameMode.replace(/-/g, ' ').toUpperCase();
        
        let iconHtml = '<span class="material-icons" style="color:var(--primary-color);">videogame_asset</span>';
        if (mode.fontAwesomeIcon === 'flask') iconHtml = '<span class="material-icons" style="color:#a855f7;">science</span>';
        if (mode.fontAwesomeIcon === 'user-secret') iconHtml = '<span class="material-icons" style="color:#ef4444;">domino_mask</span>';

        let rotationsHtml = '';
        if (mode.roleRotations && Array.isArray(mode.roleRotations)) {
            mode.roleRotations.forEach((rot, idx) => {
                const prob = (rot.probability * 100).toFixed(0);
                let slotsHtml = '';

                if (rot.roleRotation && rot.roleRotation.roles) {
                    rot.roleRotation.roles.forEach(slot => {
                        let itemsHtml = '';
                        slot.forEach(opt => {
                            let rolesToRender = [];
                            if (opt.role) rolesToRender.push(opt.role);
                            else if (opt.roles) rolesToRender = opt.roles;

                            rolesToRender.forEach(rId => {
                                const rData = rolesCache.get(rId) || {};
                                const imgUrl = rData.image?.url || EMBEDDED_ICONS.UNKNOWN;
                                const rName = rData.name || rId.replace(/-/g, ' ').toUpperCase();
                                const pTxt = opt.probability < 1 ? `(${(opt.probability*100).toFixed(0)}%)` : '';

                                // 🌟 แสดงทุกใบเหมือนเดิม เพิ่ม onclick เรียก showRoleModal 🌟
                                itemsHtml += `<img src="${imgUrl}" title="${rName} ${pTxt} (คลิกเพื่อดูรายละเอียด)" class="slot-img" onclick="event.stopPropagation(); window.showRoleModal('${rId}')" onerror="this.src='${EMBEDDED_ICONS.UNKNOWN}'">`;
                            });
                        });
                        slotsHtml += `<div class="slot-box">${itemsHtml}</div>`;
                    });
                }

                rotationsHtml += `
                    <div class="rotation-card">
                        <div class="rotation-header">
                            <span class="material-icons" style="font-size:18px; color:#f59e0b;">casino</span> รูปแบบที่ ${idx+1} 
                            <span class="prob-badge">สุ่มเจอ ${prob}%</span>
                        </div>
                        <div class="rotation-slots">
                            ${slotsHtml}
                        </div>
                    </div>
                `;
            });
        }

        html += `
            <div class="game-mode-card">
                <div class="game-mode-header">
                    <h3 class="game-mode-title">
                        ${iconHtml} ${modeName}
                    </h3>
                    <span class="req-badge">
                        ขั้นต่ำ ${mode.minWinRequirement} Win
                    </span>
                </div>
                ${mode.description ? `<div class="game-mode-desc">${mode.description}</div>` : ''}
                ${rotationsHtml}
            </div>
        `;
    });
    
    html += '</div>';
    container.innerHTML = html;
}

    // --- ระบบขยายรูปภาพ (Image Viewer) ---
    const imageViewerModal = document.getElementById('image-viewer-modal');
    const imageViewerImg = document.getElementById('image-viewer-img');
    const closeImageViewerBtn = document.getElementById('close-image-viewer');

    document.querySelectorAll('.qr-code').forEach(img => {
        img.addEventListener('click', () => {
            if(imageViewerImg) imageViewerImg.src = img.src;
            if(imageViewerModal) imageViewerModal.style.display = 'flex';
        });
    });

    if (imageViewerModal && closeImageViewerBtn) {
        closeImageViewerBtn.addEventListener('click', () => {
            imageViewerModal.style.display = 'none';
        });
        imageViewerModal.addEventListener('click', (e) => {
            if (e.target === imageViewerModal) {
                imageViewerModal.style.display = 'none';
            }
        });
    }

    document.querySelector('.nav-link[data-page="dashboard"]')?.click();
});
