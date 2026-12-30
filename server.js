const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;

// Add extra domains here later if you want different names/taglines per domain
const DOMAIN_BRANDS = {
  'flogitfree.co.uk': {
    name: 'FlogItFree',
    tagline: "Britain's Free Marketplace — Flog It, Grab It, Zero Fees"
  }
};

function getBrand(req) {
  const host = String(req.hostname || '').toLowerCase().replace(/^www\./, '');
  return DOMAIN_BRANDS[host] || DOMAIN_BRANDS['flogitfree.co.uk'];
}

const uploadDir = path.join(__dirname, 'uploads');
const dataDir = path.join(__dirname, 'data');
const dataFile = path.join(dataDir, 'listings.json');

fs.mkdirSync(uploadDir, { recursive: true });
fs.mkdirSync(dataDir, { recursive: true });

app.use('/uploads', express.static(uploadDir));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Photo upload setup (max 5MB, images only)
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '');
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, unique + (ext || '.jpg'));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Please upload an image file (JPG, PNG, WebP, etc.).'));
    }
  }
});

function hashPin(pin) {
  return crypto.createHash('sha256').update(String(pin || '')).digest('hex');
}

function loadListings() {
  try {
    if (!fs.existsSync(dataFile)) return [];
    const raw = fs.readFileSync(dataFile, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((item) => ({
      ...item,
      type: item.type || (String(item.price || '').toLowerCase() === 'free' ? 'free' : 'sale'),
      condition: item.condition || 'Good Used',
      likes: Number(item.likes) || 0,
      views: Number(item.views) || 0,
      status: item.status || 'active',
      comments: Array.isArray(item.comments) ? item.comments : []
    }));
  } catch {
    return [];
  }
}

function saveListings(listings) {
  fs.writeFileSync(dataFile, JSON.stringify(listings, null, 2), 'utf8');
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function timeAgo(isoDate) {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return mins + 'm ago';
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return hrs + 'h ago';
  const days = Math.floor(hrs / 24);
  return days + 'd ago';
}

const CATEGORIES = [
  { name: 'Free Giveaways', icon: '🎁' },
  { name: 'Electronics', icon: '📱' },
  { name: 'Furniture', icon: '🛋️' },
  { name: 'Vehicles', icon: '🚗' },
  { name: 'Bikes & Sport', icon: '🚲' },
  { name: 'Fashion', icon: '👟' },
  { name: 'Kids & Baby', icon: '🧸' },
  { name: 'Property', icon: '🏠' },
  { name: 'Services', icon: '🛠️' },
  { name: 'Jobs', icon: '💼' },
  { name: 'For Sale', icon: '🏷️' }
];

const CATEGORY_NAMES = CATEGORIES.map((c) => c.name);
const CONDITIONS = ['Brand New', 'Like New', 'Good Used', 'Fair / Needs TLC'];

function sharedStyles() {
  return `
    :root {
      --green: #059669;
      --green-dark: #047857;
      --green-light: #d1fae5;
      --gold: #f59e0b;
      --gold-bg: #fef3c7;
      --dark: #0f172a;
      --muted: #64748b;
      --bg: #f1f5f9;
      --card: #ffffff;
      --border: #e2e8f0;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
      background: var(--bg);
      color: var(--dark);
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; text-decoration: none; }
    .topbar {
      position: sticky;
      top: 0;
      z-index: 50;
      background: rgba(15, 23, 42, 0.96);
      backdrop-filter: blur(10px);
      color: #fff;
      border-bottom: 1px solid rgba(255,255,255,0.08);
    }
    .topbar-inner {
      max-width: 1140px;
      margin: 0 auto;
      padding: 0.75rem 1rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }
    .logo {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-weight: 800;
      font-size: 1.25rem;
      letter-spacing: -0.02em;
    }
    .logo-badge {
      background: linear-gradient(135deg, #10b981, #f59e0b);
      color: #0f172a;
      font-size: 0.7rem;
      font-weight: 800;
      padding: 0.2rem 0.45rem;
      border-radius: 6px;
      text-transform: uppercase;
    }
    .cta-btn {
      background: linear-gradient(135deg, #10b981, #059669);
      color: #fff;
      border: none;
      padding: 0.6rem 1rem;
      border-radius: 999px;
      font: inherit;
      font-weight: 700;
      font-size: 0.9rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      box-shadow: 0 4px 14px rgba(16, 185, 129, 0.35);
      white-space: nowrap;
    }
    .cta-btn:hover { filter: brightness(1.06); }
    .hero {
      background: radial-gradient(circle at top right, #10b981 0%, #065f46 42%, #0f172a 100%);
      color: #fff;
      padding: 2rem 1rem 2.25rem;
      text-align: center;
    }
    .hero-inner { max-width: 780px; margin: 0 auto; }
    .hero-pill {
      display: inline-block;
      background: rgba(255,255,255,0.14);
      border: 1px solid rgba(255,255,255,0.22);
      padding: 0.3rem 0.85rem;
      border-radius: 999px;
      font-size: 0.8rem;
      font-weight: 600;
      margin-bottom: 0.85rem;
    }
    .hero h1 {
      margin: 0 0 0.6rem;
      font-size: clamp(1.75rem, 4.5vw, 2.7rem);
      line-height: 1.15;
      letter-spacing: -0.03em;
    }
    .hero p {
      margin: 0 auto 1.25rem;
      max-width: 580px;
      color: rgba(255,255,255,0.88);
      font-size: 1rem;
    }
    .hero-actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.65rem;
      margin-bottom: 1.35rem;
    }
    .btn-gold {
      background: linear-gradient(135deg, #fbbf24, #f59e0b);
      color: #0f172a;
      border: none;
      padding: 0.72rem 1.25rem;
      border-radius: 999px;
      font: inherit;
      font-weight: 800;
      cursor: pointer;
      box-shadow: 0 4px 16px rgba(245, 158, 11, 0.35);
    }
    .btn-outline {
      background: rgba(255,255,255,0.12);
      color: #fff;
      border: 1px solid rgba(255,255,255,0.3);
      padding: 0.72rem 1.25rem;
      border-radius: 999px;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }
    .stats-row {
      display: flex;
      justify-content: center;
      flex-wrap: wrap;
      gap: 1rem 2rem;
      font-size: 0.85rem;
      color: rgba(255,255,255,0.85);
    }
    .stats-row strong { color: #fff; font-size: 1rem; }
    .container { max-width: 1140px; margin: 0 auto; padding: 1.25rem 1rem 3rem; }
    .alert {
      padding: 0.85rem 1rem;
      border-radius: 10px;
      margin-bottom: 1rem;
      font-weight: 600;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .alert.error { background: #fee2e2; color: #991b1b; border: 1px solid #fecaca; }
    .alert.success { background: #dcfce7; color: #166534; border: 1px solid #bbf7d0; }
    .toast {
      position: fixed;
      bottom: 1.25rem;
      left: 50%;
      transform: translateX(-50%) translateY(120px);
      background: var(--dark);
      color: #fff;
      padding: 0.7rem 1.2rem;
      border-radius: 999px;
      font-weight: 600;
      font-size: 0.9rem;
      box-shadow: 0 10px 25px rgba(0,0,0,0.25);
      z-index: 200;
      transition: transform 0.25s ease;
    }
    .toast.show { transform: translateX(-50%) translateY(0); }
    @media (max-width: 600px) {
      .hero { padding: 1.5rem 1rem 1.75rem; }
    }
  `;
}

function renderHome({
  brand,
  allListings = [],
  filteredListings = [],
  search = '',
  category = '',
  mode = 'all',
  sort = 'newest',
  error = '',
  success = ''
}) {
  const activeCount = allListings.filter((i) => i.status !== 'claimed').length;
  const freebies = allListings.filter((i) => i.type === 'free' && i.status !== 'claimed');
  const totalLikes = allListings.reduce((sum, i) => sum + (i.likes || 0), 0);

  const spotlightHtml = freebies.length
    ? `
      <section class="spotlight">
        <div class="section-head">
          <h2>🎁 Fresh Free Giveaways</h2>
          <a href="/?mode=free" class="see-all">See all (${freebies.length}) →</a>
        </div>
        <div class="spotlight-track">
          ${freebies.slice(0, 8).map((item) => `
            <a href="/ad/${escapeHtml(item.id)}" class="mini-card">
              <div class="mini-img-wrap">
                ${item.image
                  ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy" />`
                  : `<div class="no-img small">🎁 Freebie</div>`
                }
                <span class="free-tag">FREE</span>
              </div>
              <div class="mini-body">
                <h4>${escapeHtml(item.title)}</h4>
                <span>${escapeHtml(item.location || 'UK')} • ${timeAgo(item.createdAt)}</span>
              </div>
            </a>
          `).join('')}
        </div>
      </section>
    `
    : '';

  const categoryChips = CATEGORIES.map((c) => {
    const isActive = category === c.name;
    const href = isActive
      ? `/?mode=${encodeURIComponent(mode)}&q=${encodeURIComponent(search)}`
      : `/?category=${encodeURIComponent(c.name)}&mode=${encodeURIComponent(mode)}&q=${encodeURIComponent(search)}`;
    return `<a href="${href}" class="chip${isActive ? ' active' : ''}">${c.icon} ${escapeHtml(c.name)}</a>`;
  }).join('');

  const cardsHtml = filteredListings.length
    ? filteredListings.map((item) => {
        const isFree = item.type === 'free' || String(item.price || '').toLowerCase() === 'free';
        const isClaimed = item.status === 'claimed';
        return `
          <article class="card${isClaimed ? ' is-claimed' : ''}">
            <a href="/ad/${escapeHtml(item.id)}" class="card-media">
              ${item.image
                ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy" />`
                : `<div class="no-img">${isFree ? '🎁 Free Giveaway' : '📷 No Photo'}</div>`
              }
              <span class="type-pill ${isFree ? 'pill-free' : 'pill-sale'}">
                ${isFree ? '🎁 FREE GIVEAWAY' : escapeHtml(item.price || 'For Sale')}
              </span>
              ${isClaimed ? `<div class="claimed-banner">CLAIMED / GONE</div>` : ''}
            </a>
            <div class="card-body">
              <div class="card-top-meta">
                <span class="cat-badge">${escapeHtml(item.category)}</span>
                <span class="time-text">${timeAgo(item.createdAt)}</span>
              </div>
              <a href="/ad/${escapeHtml(item.id)}">
                <h3>${escapeHtml(item.title)}</h3>
              </a>
              <p class="desc">${escapeHtml(item.description)}</p>
              <div class="loc-line">
                <span>📍 ${escapeHtml(item.location || 'UK')}</span>
                <span>• ${escapeHtml(item.condition || 'Good Used')}</span>
              </div>
              <div class="card-footer">
                <button type="button" class="like-btn" data-id="${escapeHtml(item.id)}" onclick="likeAd('${escapeHtml(item.id)}', this)">
                  ❤️ <span>${item.likes || 0}</span>
                </button>
                <a href="/ad/${escapeHtml(item.id)}#comments" class="stat-pill">💬 ${item.comments.length}</a>
                <span class="stat-pill">👀 ${item.views || 0}</span>
                <button type="button" class="share-btn" onclick="shareAd('${escapeHtml(item.id)}', '${escapeHtml(item.title)}')">📤 Share</button>
              </div>
            </div>
          </article>
        `;
      }).join('')
    : `
      <div class="empty-box">
        <div class="empty-icon">🎁</div>
        <h3>No listings match right now</h3>
        <p>Be the first to list an item for sale or give something away for free!</p>
        <button type="button" class="cta-btn" onclick="openPostModal('free')">+ Post a Free Giveaway or Ad</button>
      </div>
    `;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(brand.name)} — ${escapeHtml(brand.tagline)}</title>
  <style>
    ${sharedStyles()}
    .tabs-bar {
      display: flex;
      gap: 0.5rem;
      overflow-x: auto;
      padding-bottom: 0.25rem;
      margin-bottom: 1rem;
      scrollbar-width: none;
    }
    .tabs-bar::-webkit-scrollbar { display: none; }
    .tab-link {
      padding: 0.55rem 1rem;
      border-radius: 999px;
      background: #fff;
      border: 1px solid var(--border);
      font-weight: 700;
      font-size: 0.9rem;
      white-space: nowrap;
      color: var(--muted);
    }
    .tab-link.active {
      background: var(--dark);
      color: #fff;
      border-color: var(--dark);
    }
    .search-panel {
      background: #fff;
      padding: 0.9rem;
      border-radius: 14px;
      box-shadow: 0 2px 10px rgba(15, 23, 42, 0.05);
      margin-bottom: 1rem;
    }
    .search-form {
      display: flex;
      flex-wrap: wrap;
      gap: 0.55rem;
    }
    .search-form input {
      flex: 2 1 200px;
      padding: 0.65rem 0.9rem;
      border: 1px solid var(--border);
      border-radius: 10px;
      font: inherit;
    }
    .search-form select {
      flex: 1 1 140px;
      padding: 0.65rem 0.75rem;
      border: 1px solid var(--border);
      border-radius: 10px;
      font: inherit;
      background: #fff;
    }
    .search-btn {
      background: var(--green);
      color: #fff;
      border: none;
      padding: 0.65rem 1.25rem;
      border-radius: 10px;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }
    .chips-row {
      display: flex;
      gap: 0.45rem;
      overflow-x: auto;
      padding: 0.25rem 0 0.75rem;
      margin-bottom: 1rem;
      scrollbar-width: none;
    }
    .chips-row::-webkit-scrollbar { display: none; }
    .chip {
      background: #fff;
      border: 1px solid var(--border);
      padding: 0.42rem 0.8rem;
      border-radius: 999px;
      font-size: 0.84rem;
      font-weight: 600;
      white-space: nowrap;
      color: var(--dark);
    }
    .chip.active {
      background: var(--green-light);
      border-color: var(--green);
      color: var(--green-dark);
    }
    .spotlight {
      background: linear-gradient(135deg, #fffbeb, #ecfdf5);
      border: 1px solid #fde68a;
      border-radius: 16px;
      padding: 1rem;
      margin-bottom: 1.5rem;
    }
    .section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 0.75rem;
    }
    .section-head h2 { margin: 0; font-size: 1.1rem; }
    .see-all { font-size: 0.85rem; font-weight: 700; color: var(--green-dark); }
    .spotlight-track {
      display: flex;
      gap: 0.75rem;
      overflow-x: auto;
      padding-bottom: 0.25rem;
      scrollbar-width: none;
    }
    .spotlight-track::-webkit-scrollbar { display: none; }
    .mini-card {
      flex: 0 0 165px;
      background: #fff;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid rgba(0,0,0,0.06);
      box-shadow: 0 2px 8px rgba(0,0,0,0.04);
    }
    .mini-img-wrap { position: relative; height: 110px; background: #e2e8f0; }
    .mini-img-wrap img { width: 100%; height: 100%; object-fit: cover; }
    .free-tag {
      position: absolute;
      top: 0.45rem;
      left: 0.45rem;
      background: var(--gold);
      color: #0f172a;
      font-size: 0.68rem;
      font-weight: 800;
      padding: 0.15rem 0.45rem;
      border-radius: 6px;
    }
    .mini-body { padding: 0.6rem; }
    .mini-body h4 {
      margin: 0 0 0.2rem;
      font-size: 0.88rem;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .mini-body span { font-size: 0.74rem; color: var(--muted); }
    .cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(265px, 1fr));
      gap: 1rem;
    }
    .card {
      background: var(--card);
      border-radius: 14px;
      overflow: hidden;
      border: 1px solid var(--border);
      box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
      display: flex;
      flex-direction: column;
      transition: transform 0.15s ease, box-shadow 0.15s ease;
    }
    .card:hover { transform: translateY(-2px); box-shadow: 0 10px 24px rgba(15, 23, 42, 0.08); }
    .card.is-claimed { opacity: 0.78; }
    .card-media {
      position: relative;
      display: block;
      height: 195px;
      background: #e2e8f0;
      overflow: hidden;
    }
    .card-media img { width: 100%; height: 100%; object-fit: cover; }
    .no-img {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--muted);
      font-weight: 600;
      font-size: 0.95rem;
      background: linear-gradient(135deg, #f1f5f9, #e2e8f0);
    }
    .no-img.small { font-size: 0.8rem; }
    .type-pill {
      position: absolute;
      bottom: 0.65rem;
      left: 0.65rem;
      padding: 0.3rem 0.65rem;
      border-radius: 8px;
      font-weight: 800;
      font-size: 0.85rem;
      box-shadow: 0 2px 8px rgba(0,0,0,0.2);
    }
    .pill-free { background: linear-gradient(135deg, #fbbf24, #f59e0b); color: #0f172a; }
    .pill-sale { background: rgba(15, 23, 42, 0.9); color: #fff; }
    .claimed-banner {
      position: absolute;
      inset: 0;
      background: rgba(15, 23, 42, 0.62);
      color: #fff;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 1.05rem;
      letter-spacing: 0.05em;
    }
    .card-body { padding: 0.95rem; flex: 1; display: flex; flex-direction: column; }
    .card-top-meta {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 0.4rem;
    }
    .cat-badge {
      background: var(--green-light);
      color: var(--green-dark);
      font-size: 0.72rem;
      font-weight: 700;
      padding: 0.18rem 0.55rem;
      border-radius: 999px;
    }
    .time-text { font-size: 0.75rem; color: var(--muted); }
    .card-body h3 { margin: 0 0 0.35rem; font-size: 1.05rem; line-height: 1.3; }
    .desc {
      margin: 0 0 0.7rem;
      font-size: 0.88rem;
      color: #475569;
      flex: 1;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .loc-line {
      font-size: 0.78rem;
      color: var(--muted);
      margin-bottom: 0.65rem;
      display: flex;
      gap: 0.4rem;
      flex-wrap: wrap;
    }
    .card-footer {
      border-top: 1px solid var(--border);
      padding-top: 0.6rem;
      display: flex;
      align-items: center;
      gap: 0.4rem;
    }
    .like-btn, .share-btn, .stat-pill {
      background: #f8fafc;
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 0.32rem 0.55rem;
      font: inherit;
      font-size: 0.78rem;
      font-weight: 700;
      color: var(--dark);
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
    }
    .like-btn.liked { background: #ffe4e6; border-color: #fda4af; color: #be123c; }
    .share-btn { margin-left: auto; }
    .empty-box {
      grid-column: 1 / -1;
      background: #fff;
      border-radius: 16px;
      padding: 2.5rem 1.25rem;
      text-align: center;
      border: 1px dashed #cbd5e1;
    }
    .empty-icon { font-size: 2.5rem; margin-bottom: 0.5rem; }
    .empty-box h3 { margin: 0 0 0.35rem; }
    .empty-box p { margin: 0 0 1.2rem; color: var(--muted); }
    .modal-backdrop {
      display: none;
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.72);
      z-index: 120;
      padding: 1rem;
      overflow-y: auto;
      align-items: flex-start;
      justify-content: center;
    }
    .modal-backdrop.open { display: flex; }
    .modal {
      background: #fff;
      width: 100%;
      max-width: 560px;
      border-radius: 18px;
      padding: 1.25rem;
      margin: 1rem auto;
      box-shadow: 0 20px 50px rgba(0,0,0,0.3);
    }
    .modal-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 1rem;
    }
    .modal-head h2 { margin: 0; font-size: 1.2rem; }
    .close-btn {
      background: #f1f5f9;
      border: none;
      width: 36px;
      height: 36px;
      border-radius: 999px;
      font-size: 1.2rem;
      cursor: pointer;
    }
    .type-switch {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.5rem;
      margin-bottom: 1rem;
    }
    .type-opt {
      border: 2px solid var(--border);
      background: #f8fafc;
      padding: 0.7rem;
      border-radius: 12px;
      font: inherit;
      font-weight: 800;
      cursor: pointer;
      text-align: center;
    }
    .type-opt.active-free { border-color: var(--gold); background: var(--gold-bg); }
    .type-opt.active-sale { border-color: var(--green); background: var(--green-light); }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
    .full { grid-column: 1 / -1; }
    label { display: block; font-size: 0.82rem; font-weight: 700; margin-bottom: 0.25rem; }
    .form-grid input, .form-grid select, .form-grid textarea {
      width: 100%;
      padding: 0.65rem 0.75rem;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      font: inherit;
      background: #fff;
    }
    .form-grid textarea { min-height: 85px; resize: vertical; }
    .preview-img {
      display: none;
      width: 100%;
      max-height: 180px;
      object-fit: cover;
      border-radius: 10px;
      margin-top: 0.5rem;
    }
    .footer {
      text-align: center;
      padding: 2rem 1rem;
      color: var(--muted);
      font-size: 0.85rem;
    }
    @media (max-width: 560px) {
      .form-grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <nav class="topbar">
    <div class="topbar-inner">
      <a href="/" class="logo">
        <span>${escapeHtml(brand.name)}</span>
        <span class="logo-badge">Free UK</span>
      </a>
      <button type="button" class="cta-btn" onclick="openPostModal('sale')">+ Post Free / Sell</button>
    </div>
  </nav>

  <header class="hero">
    <div class="hero-inner">
      <span class="hero-pill">🇬🇧 100% Free to List • Zero Commissions • Local Deals</span>
      <h1>Flog What You Don't Need.<br>Grab Freebies Near You.</h1>
      <p>${escapeHtml(brand.tagline)}</p>
      <div class="hero-actions">
        <button type="button" class="btn-gold" onclick="openPostModal('free')">🎁 Give Something Away Free</button>
        <button type="button" class="btn-outline" onclick="openPostModal('sale')">💷 Sell an Item</button>
      </div>
      <div class="stats-row">
        <span><strong>${activeCount}</strong> Live Listings</span>
        <span><strong>${freebies.length}</strong> Free Giveaways</span>
        <span><strong>${totalLikes}</strong> Community Likes</span>
      </div>
    </div>
  </header>

  <main class="container">
    ${error ? `<div class="alert error">${escapeHtml(error)}</div>` : ''}
    ${success ? `<div class="alert success">${escapeHtml(success)}</div>` : ''}

    <div class="tabs-bar">
      <a href="/?mode=all" class="tab-link${mode === 'all' ? ' active' : ''}">✨ All Listings</a>
      <a href="/?mode=free" class="tab-link${mode === 'free' ? ' active' : ''}">🎁 Free Giveaways (${freebies.length})</a>
      <a href="/?mode=sale" class="tab-link${mode === 'sale' ? ' active' : ''}">💷 For Sale</a>
      <a href="/?mode=trending" class="tab-link${mode === 'trending' ? ' active' : ''}">🔥 Most Popular</a>
    </div>

    <div class="search-panel">
      <form action="/" method="GET" class="search-form">
        <input type="hidden" name="mode" value="${escapeHtml(mode)}" />
        <input type="text" name="q" value="${escapeHtml(search)}" placeholder="Search bikes, sofas, phones, freebies, Manchester..." />
        <select name="category">
          <option value="">All Categories</option>
          ${CATEGORY_NAMES.map((cat) => `<option value="${escapeHtml(cat)}"${cat === category ? ' selected' : ''}>${escapeHtml(cat)}</option>`).join('')}
        </select>
        <select name="sort">
          <option value="newest"${sort === 'newest' ? ' selected' : ''}>Newest First</option>
          <option value="popular"${sort === 'popular' ? ' selected' : ''}>Most Liked</option>
          <option value="views"${sort === 'views' ? ' selected' : ''}>Most Viewed</option>
        </select>
        <button type="submit" class="search-btn">Search</button>
      </form>
    </div>

    <div class="chips-row">${categoryChips}</div>

    ${mode === 'all' && !search && !category ? spotlightHtml : ''}

    <section class="cards-grid">
      ${cardsHtml}
    </section>
  </main>

  <footer class="footer">
    <strong>${escapeHtml(brand.name)}</strong> • Always meet in a safe public place & never send money before seeing the item.
  </footer>

  <!-- Post Ad Modal -->
  <div id="postModal" class="modal-backdrop" onclick="if(event.target===this) closePostModal()">
    <div class="modal">
      <div class="modal-head">
        <h2>Post on ${escapeHtml(brand.name)} (Free!)</h2>
        <button type="button" class="close-btn" onclick="closePostModal()">×</button>
      </div>
      <form action="/listings" method="POST" enctype="multipart/form-data">
        <input type="hidden" id="postTypeInput" name="type" value="free" />
        <div class="type-switch">
          <button type="button" id="btnFreeType" class="type-opt active-free" onclick="setPostType('free')">🎁 Free Giveaway</button>
          <button type="button" id="btnSaleType" class="type-opt" onclick="setPostType('sale')">💷 For Sale</button>
        </div>
        <div class="form-grid">
          <div class="full">
            <label for="title">What are you listing? *</label>
            <input id="title" name="title" type="text" placeholder="e.g. Carrera Mountain Bike or Oak Dining Table" required maxlength="100" />
          </div>
          <div id="priceWrap">
            <label for="price">Price</label>
            <input id="price" name="price" type="text" placeholder="e.g. £45" maxlength="40" />
          </div>
          <div>
            <label for="category">Category *</label>
            <select id="category" name="category" required>
              ${CATEGORY_NAMES.map((cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="condition">Condition</label>
            <select id="condition" name="condition">
              ${CONDITIONS.map((cond) => `<option value="${escapeHtml(cond)}">${escapeHtml(cond)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="location">Town / City *</label>
            <input id="location" name="location" type="text" placeholder="e.g. Manchester / Leeds" required maxlength="80" />
          </div>
          <div>
            <label for="contact">Contact (Phone / Email) *</label>
            <input id="contact" name="contact" type="text" placeholder="How buyers reach you" required maxlength="100" />
          </div>
          <div>
            <label for="pin">4-digit PIN (to mark gone/delete later)</label>
            <input id="pin" name="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" placeholder="Optional e.g. 1234" maxlength="4" />
          </div>
          <div class="full">
            <label for="image">Add a Photo (optional, max 5MB)</label>
            <input id="image" name="image" type="file" accept="image/*" onchange="previewPhoto(this)" />
            <img id="photoPreview" class="preview-img" alt="Preview" />
          </div>
          <div class="full">
            <label for="description">Description *</label>
            <textarea id="description" name="description" placeholder="Details, measurements, pickup times..." required maxlength="1200"></textarea>
          </div>
          <div class="full">
            <button type="submit" class="cta-btn" style="width:100%; justify-content:center; padding:0.8rem;">🚀 Publish Live Now</button>
          </div>
        </div>
      </form>
    </div>
  </div>

  <div id="toast" class="toast"></div>

  <script>
    function showToast(msg) {
      var t = document.getElementById('toast');
      t.textContent = msg;
      t.classList.add('show');
      setTimeout(function() { t.classList.remove('show'); }, 2400);
    }

    function openPostModal(type) {
      setPostType(type || 'free');
      document.getElementById('postModal').classList.add('open');
    }

    function closePostModal() {
      document.getElementById('postModal').classList.remove('open');
    }

    function setPostType(type) {
      document.getElementById('postTypeInput').value = type;
      var btnFree = document.getElementById('btnFreeType');
      var btnSale = document.getElementById('btnSaleType');
      var priceWrap = document.getElementById('priceWrap');
      var priceInput = document.getElementById('price');
      var catSelect = document.getElementById('category');
      if (type === 'free') {
        btnFree.className = 'type-opt active-free';
        btnSale.className = 'type-opt';
        priceWrap.style.display = 'none';
        priceInput.value = 'FREE';
        catSelect.value = 'Free Giveaways';
      } else {
        btnFree.className = 'type-opt';
        btnSale.className = 'type-opt active-sale';
        priceWrap.style.display = 'block';
        if (priceInput.value === 'FREE') priceInput.value = '';
        if (catSelect.value === 'Free Giveaways') catSelect.value = 'For Sale';
      }
    }

    function previewPhoto(input) {
      var img = document.getElementById('photoPreview');
      if (input.files && input.files[0]) {
        img.src = URL.createObjectURL(input.files[0]);
        img.style.display = 'block';
      } else {
        img.style.display = 'none';
      }
    }

    function likeAd(id, btn) {
      fetch('/api/listings/' + encodeURIComponent(id) + '/like', { method: 'POST' })
        .then(function(r) { return r.json(); })
        .then(function(data) {
          if (typeof data.likes === 'number') {
            btn.querySelector('span').textContent = data.likes;
            btn.classList.add('liked');
            showToast('Saved to favourites ❤️');
          }
        })
        .catch(function() { showToast('Could not like right now'); });
    }

    function shareAd(id, title) {
      var url = window.location.origin + '/ad/' + id;
      if (navigator.share) {
        navigator.share({ title: title, text: 'Check this out on FlogItFree!', url: url }).catch(function() {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(function() { showToast('Link copied! Share it anywhere 📋'); });
      } else {
        showToast(url);
      }
    }
  </script>
</body>
</html>`;
}

function renderDetail({ brand, item, error = '', success = '' }) {
  const isFree = item.type === 'free' || String(item.price || '').toLowerCase() === 'free';
  const isClaimed = item.status === 'claimed';

  const commentsHtml = item.comments.length
    ? item.comments.map((c) => `
        <div class="comment">
          <div class="comment-head">
            <strong>${escapeHtml(c.author || 'Visitor')}</strong>
            <span>${timeAgo(c.createdAt)}</span>
          </div>
          <p>${escapeHtml(c.text)}</p>
        </div>
      `).join('')
    : `<p style="color:#64748b; margin:0;">No questions yet. Ask the poster if it's still available!</p>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(item.title)} — ${escapeHtml(brand.name)}</title>
  <style>
    ${sharedStyles()}
    .back-link { display: inline-flex; align-items: center; gap: 0.35rem; font-weight: 700; color: var(--green-dark); margin-bottom: 1rem; }
    .detail-card {
      background: #fff;
      border-radius: 16px;
      overflow: hidden;
      border: 1px solid var(--border);
      box-shadow: 0 4px 20px rgba(15,23,42,0.06);
      margin-bottom: 1.5rem;
    }
    .detail-img { width: 100%; max-height: 440px; object-fit: cover; background: #e2e8f0; display: block; }
    .detail-body { padding: 1.25rem; }
    .badges { display: flex; flex-wrap: wrap; gap: 0.45rem; margin-bottom: 0.75rem; }
    .badge { padding: 0.28rem 0.65rem; border-radius: 999px; font-size: 0.78rem; font-weight: 800; }
    .b-free { background: var(--gold-bg); color: #92400e; }
    .b-sale { background: var(--green-light); color: var(--green-dark); }
    .b-claimed { background: #fee2e2; color: #991b1b; }
    .b-neutral { background: #f1f5f9; color: var(--dark); }
    h1 { margin: 0 0 0.4rem; font-size: 1.6rem; }
    .big-price { font-size: 1.5rem; font-weight: 800; color: var(--green-dark); margin: 0 0 0.85rem; }
    .full-desc { white-space: pre-wrap; color: #334155; margin: 0 0 1.25rem; }
    .contact-box {
      background: #f8fafc;
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 1rem;
      margin-bottom: 1rem;
    }
    .actions-row { display: flex; flex-wrap: wrap; gap: 0.6rem; }
    .act-btn {
      background: #f1f5f9;
      border: 1px solid var(--border);
      padding: 0.6rem 1rem;
      border-radius: 10px;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }
    .panel {
      background: #fff;
      border-radius: 16px;
      padding: 1.25rem;
      border: 1px solid var(--border);
      margin-bottom: 1.25rem;
    }
    .panel h2 { margin-top: 0; font-size: 1.15rem; }
    .comment {
      border-bottom: 1px solid var(--border);
      padding: 0.75rem 0;
    }
    .comment:last-child { border-bottom: none; }
    .comment-head { display: flex; justify-content: space-between; font-size: 0.82rem; color: var(--muted); margin-bottom: 0.25rem; }
    .comment-head strong { color: var(--dark); font-size: 0.9rem; }
    .comment p { margin: 0; }
    .stack-form { display: grid; gap: 0.65rem; margin-top: 1rem; }
    .stack-form input, .stack-form textarea {
      width: 100%;
      padding: 0.65rem 0.75rem;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      font: inherit;
    }
    .danger-btn {
      background: #ef4444;
      color: #fff;
      border: none;
      padding: 0.6rem 1rem;
      border-radius: 10px;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <nav class="topbar">
    <div class="topbar-inner">
      <a href="/" class="logo">
        <span>${escapeHtml(brand.name)}</span>
        <span class="logo-badge">Free UK</span>
      </a>
      <a href="/" class="cta-btn">Browse All</a>
    </div>
  </nav>

  <main class="container" style="max-width:780px;">
    <a href="/" class="back-link">← Back to all listings</a>
    ${error ? `<div class="alert error">${escapeHtml(error)}</div>` : ''}
    ${success ? `<div class="alert success">${escapeHtml(success)}</div>` : ''}

    <article class="detail-card">
      ${item.image ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" class="detail-img" />` : ''}
      <div class="detail-body">
        <div class="badges">
          <span class="badge ${isFree ? 'b-free' : 'b-sale'}">${isFree ? '🎁 FREE GIVEAWAY' : '💷 FOR SALE'}</span>
          <span class="badge b-neutral">${escapeHtml(item.category)}</span>
          <span class="badge b-neutral">${escapeHtml(item.condition || 'Good Used')}</span>
          ${isClaimed ? `<span class="badge b-claimed">CLAIMED / GONE</span>` : ''}
        </div>
        <h1>${escapeHtml(item.title)}</h1>
        <p class="big-price">${isFree ? 'FREE' : escapeHtml(item.price || 'For Sale')}</p>
        <p class="full-desc">${escapeHtml(item.description)}</p>

        <div class="contact-box">
          <div><strong>📍 Location:</strong> ${escapeHtml(item.location || 'UK')}</div>
          <div style="margin-top:0.35rem;"><strong>📞 Contact Poster:</strong> ${escapeHtml(item.contact)}</div>
          <div style="margin-top:0.35rem; font-size:0.82rem; color:#64748b;">Posted ${timeAgo(item.createdAt)} • 👀 ${item.views || 0} views</div>
        </div>

        <div class="actions-row">
          <button type="button" class="act-btn" onclick="likeAd('${escapeHtml(item.id)}', this)">❤️ Like (<span>${item.likes || 0}</span>)</button>
          <button type="button" class="act-btn" onclick="shareThis()">📤 Share with a friend</button>
        </div>
      </div>
    </article>

    <section id="comments" class="panel">
      <h2>💬 Questions, Offers & Claims (${item.comments.length})</h2>
      ${commentsHtml}
      <form action="/ad/${escapeHtml(item.id)}/comment" method="POST" class="stack-form">
        <input type="text" name="author" placeholder="Your name *" required maxlength="50" />
        <textarea name="text" placeholder="Ask a question, make an offer, or say 'I would love to claim this!'" required maxlength="500"></textarea>
        <button type="submit" class="cta-btn" style="justify-content:center;">Post Reply</button>
      </form>
    </section>

    <section class="panel">
      <h2>🔧 Manage This Listing (Owner Only)</h2>
      <p style="font-size:0.85rem; color:#64748b; margin-top:0;">Enter the 4-digit PIN you set when posting (leave blank if you didn't set a PIN).</p>
      <form action="/ad/${escapeHtml(item.id)}/manage" method="POST" class="actions-row">
        <input type="password" name="pin" inputmode="numeric" maxlength="4" placeholder="4-digit PIN" style="padding:0.6rem; border:1px solid #cbd5e1; border-radius:10px; width:130px;" />
        <button type="submit" name="action" value="toggle" class="act-btn">${isClaimed ? 'Mark Active Again' : 'Mark Gone / Sold'}</button>
        <button type="submit" name="action" value="delete" class="danger-btn">Delete Ad</button>
      </form>
    </section>
  </main>

  <div id="toast" class="toast"></div>
  <script>
    function showToast(msg) {
      var t = document.getElementById('toast');
      t.textContent = msg;
      t.classList.add('show');
      setTimeout(function() { t.classList.remove('show'); }, 2400);
    }
    function likeAd(id, btn) {
      fetch('/api/listings/' + encodeURIComponent(id) + '/like', { method: 'POST' })
        .then(function(r) { return r.json(); })
        .then(function(data) {
          if (typeof data.likes === 'number') {
            btn.querySelector('span').textContent = data.likes;
            showToast('Saved ❤️');
          }
        });
    }
    function shareThis() {
      var url = window.location.href;
      if (navigator.share) {
        navigator.share({ title: document.title, url: url }).catch(function() {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(function() { showToast('Link copied! 📋'); });
      }
    }
  </script>
</body>
</html>`;
}

// Home page
app.get('/', (req, res) => {
  const brand = getBrand(req);
  const search = String(req.query.q || '').trim();
  const category = String(req.query.category || '').trim();
  const mode = String(req.query.mode || 'all').trim();
  const sort = String(req.query.sort || 'newest').trim();
  const success = req.query.posted === '1'
    ? '🎉 Your listing is live on ' + brand.name + '!'
    : (req.query.deleted === '1' ? 'Listing deleted.' : '');

  const allListings = loadListings();
  let filtered = [...allListings];

  if (mode === 'free') {
    filtered = filtered.filter((i) => i.type === 'free' || String(i.price || '').toLowerCase() === 'free');
  } else if (mode === 'sale') {
    filtered = filtered.filter((i) => i.type !== 'free' && String(i.price || '').toLowerCase() !== 'free');
  }

  if (category) {
    filtered = filtered.filter((i) => i.category === category);
  }

  if (search) {
    const q = search.toLowerCase();
    filtered = filtered.filter((i) =>
      (i.title || '').toLowerCase().includes(q) ||
      (i.description || '').toLowerCase().includes(q) ||
      (i.location || '').toLowerCase().includes(q) ||
      (i.category || '').toLowerCase().includes(q)
    );
  }

  if (mode === 'trending' || sort === 'popular') {
    filtered.sort((a, b) => ((b.likes || 0) * 3 + (b.comments.length * 2) + (b.views || 0)) - ((a.likes || 0) * 3 + (a.comments.length * 2) + (a.views || 0)));
  } else if (sort === 'views') {
    filtered.sort((a, b) => (b.views || 0) - (a.views || 0));
  }

  res.send(renderHome({ brand, allListings, filteredListings: filtered, search, category, mode, sort, success }));
});

// Listing detail page
app.get('/ad/:id', (req, res) => {
  const brand = getBrand(req);
  const listings = loadListings();
  const idx = listings.findIndex((i) => i.id === req.params.id);
  if (idx === -1) return res.status(404).send('Listing not found');

  listings[idx].views = (listings[idx].views || 0) + 1;
  saveListings(listings);

  const error = req.query.err === 'pin' ? 'Wrong 4-digit PIN.' : '';
  const success = req.query.ok === '1' ? 'Updated!' : '';
  res.send(renderDetail({ brand, item: listings[idx], error, success }));
});

// Create listing
app.post('/listings', (req, res) => {
  const brand = getBrand(req);

  upload.single('image')(req, res, (err) => {
    if (err) {
      const allListings = loadListings();
      return res.status(400).send(renderHome({
        brand,
        allListings,
        filteredListings: allListings,
        error: err.message || 'Could not upload photo.'
      }));
    }

    const type = req.body.type === 'free' ? 'free' : 'sale';
    const title = String(req.body.title || '').trim();
    const rawPrice = String(req.body.price || '').trim();
    const price = type === 'free' ? 'FREE' : (rawPrice || 'Contact for price');
    const category = CATEGORY_NAMES.includes(req.body.category)
      ? req.body.category
      : (type === 'free' ? 'Free Giveaways' : 'For Sale');
    const condition = CONDITIONS.includes(req.body.condition) ? req.body.condition : 'Good Used';
    const location = String(req.body.location || '').trim();
    const contact = String(req.body.contact || '').trim();
    const description = String(req.body.description || '').trim();
    const rawPin = String(req.body.pin || '').trim();

    if (!title || !contact || !description) {
      const allListings = loadListings();
      return res.status(400).send(renderHome({
        brand,
        allListings,
        filteredListings: allListings,
        error: 'Please fill in Title, Contact Info, and Description.'
      }));
    }

    const listings = loadListings();
    listings.unshift({
      id: Date.now().toString(),
      type,
      title,
      price,
      category,
      condition,
      location: location || 'UK',
      contact,
      description,
      pinHash: /^\d{4}$/.test(rawPin) ? hashPin(rawPin) : null,
      image: req.file ? `/uploads/${req.file.filename}` : null,
      likes: 0,
      views: 0,
      status: 'active',
      comments: [],
      createdAt: new Date().toISOString()
    });

    saveListings(listings);
    res.redirect('/?posted=1');
  });
});

// Like listing (instant JSON API)
app.post('/api/listings/:id/like', (req, res) => {
  const listings = loadListings();
  const idx = listings.findIndex((i) => i.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });

  listings[idx].likes = (listings[idx].likes || 0) + 1;
  saveListings(listings);
  res.json({ likes: listings[idx].likes });
});

// Post comment / question / claim
app.post('/ad/:id/comment', (req, res) => {
  const listings = loadListings();
  const idx = listings.findIndex((i) => i.id === req.params.id);
  if (idx === -1) return res.status(404).send('Listing not found');

  const author = String(req.body.author || '').trim().slice(0, 50);
  const text = String(req.body.text || '').trim().slice(0, 500);

  if (author && text) {
    listings[idx].comments.push({
      id: Date.now().toString(),
      author,
      text,
      createdAt: new Date().toISOString()
    });
    saveListings(listings);
  }
  res.redirect(`/ad/${encodeURIComponent(req.params.id)}?ok=1#comments`);
});

// Manage listing (toggle claimed or delete)
app.post('/ad/:id/manage', (req, res) => {
  const listings = loadListings();
  const idx = listings.findIndex((i) => i.id === req.params.id);
  if (idx === -1) return res.status(404).send('Listing not found');

  const item = listings[idx];
  const pin = String(req.body.pin || '').trim();
  if (item.pinHash && hashPin(pin) !== item.pinHash) {
    return res.redirect(`/ad/${encodeURIComponent(item.id)}?err=pin`);
  }

  if (req.body.action === 'delete') {
    if (item.image && item.image.startsWith('/uploads/')) {
      const imgPath = path.join(uploadDir, path.basename(item.image));
      if (fs.existsSync(imgPath)) {
        try { fs.unlinkSync(imgPath); } catch {}
      }
    }
    listings.splice(idx, 1);
    saveListings(listings);
    return res.redirect('/?deleted=1');
  }

  item.status = item.status === 'claimed' ? 'active' : 'claimed';
  saveListings(listings);
  res.redirect(`/ad/${encodeURIComponent(item.id)}?ok=1`);
});

app.listen(PORT, () => {
  console.log(`FlogItFree running on port ${PORT}`);
});
