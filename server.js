const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Add extra domains here later if you want different names/colors per domain
const DOMAIN_BRANDS = {
  'flogitfree.co.uk': {
    name: 'FlogItFree',
    tagline: 'Free UK classifieds marketplace — buy, sell & give away locally'
  }
};

function getBrand(req) {
  const host = String(req.hostname || '').toLowerCase().replace(/^www\./, '');
  return DOMAIN_BRANDS[host] || DOMAIN_BRANDS['flogitfree.co.uk'];
}

// Folders for uploaded photos and saved listings
const uploadDir = path.join(__dirname, 'uploads');
const dataDir = path.join(__dirname, 'data');
const dataFile = path.join(dataDir, 'listings.json');

fs.mkdirSync(uploadDir, { recursive: true });
fs.mkdirSync(dataDir, { recursive: true });

app.use('/uploads', express.static(uploadDir));
app.use(express.urlencoded({ extended: true }));

// Setup photo uploads (max 5MB, images only)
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

function loadListings() {
  try {
    if (!fs.existsSync(dataFile)) return [];
    const raw = fs.readFileSync(dataFile, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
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

const CATEGORIES = [
  'For Sale',
  'Electronics',
  'Furniture',
  'Vehicles',
  'Property',
  'Services',
  'Jobs',
  'Free Stuff'
];

function renderPage({ brand, listings = [], search = '', category = '', error = '', success = '' }) {
  const categoryOptions = CATEGORIES.map((cat) => {
    const selected = cat === category ? ' selected' : '';
    return `<option value="${escapeHtml(cat)}"${selected}>${escapeHtml(cat)}</option>`;
  }).join('');

  const cardsHtml = listings.length
    ? listings.map((item) => `
        <article class="card">
          ${item.image
            ? `<img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" loading="lazy" />`
            : `<div class="no-img">No Photo</div>`
          }
          <div class="card-body">
            <span class="badge">${escapeHtml(item.category)}</span>
            <h3>${escapeHtml(item.title)}</h3>
            <p class="price">${escapeHtml(item.price || 'Free')}</p>
            <p class="desc">${escapeHtml(item.description)}</p>
            <div class="meta">
              ${item.location ? `<span>Location: ${escapeHtml(item.location)}</span>` : ''}
              ${item.contact ? `<span>Contact: ${escapeHtml(item.contact)}</span>` : ''}
            </div>
          </div>
        </article>
      `).join('')
    : `<p class="empty">No listings found yet. Post the first one above!</p>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(brand.name)} — ${escapeHtml(brand.tagline)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, sans-serif;
      background: #f4f6f8;
      color: #1f2937;
      line-height: 1.5;
    }
    header {
      background: #16a34a;
      color: #fff;
      padding: 1.25rem 1rem;
      text-align: center;
    }
    header h1 { margin: 0; font-size: 1.75rem; }
    header p { margin: 0.25rem 0 0; opacity: 0.92; font-size: 0.95rem; }
    main {
      max-width: 960px;
      margin: 1.5rem auto;
      padding: 0 1rem;
    }
    .box {
      background: #fff;
      border-radius: 10px;
      padding: 1.25rem;
      margin-bottom: 1.5rem;
      box-shadow: 0 1px 4px rgba(0,0,0,0.08);
    }
    h2 { margin-top: 0; font-size: 1.2rem; }
    .alert {
      padding: 0.75rem 1rem;
      border-radius: 8px;
      margin-bottom: 1rem;
      font-weight: 500;
    }
    .alert.error { background: #fee2e2; color: #991b1b; }
    .alert.success { background: #dcfce7; color: #166534; }
    .grid-form {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 0.75rem;
    }
    .full { grid-column: 1 / -1; }
    label { display: block; font-size: 0.85rem; font-weight: 600; margin-bottom: 0.25rem; }
    input, select, textarea {
      width: 100%;
      padding: 0.6rem 0.75rem;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      font: inherit;
    }
    textarea { min-height: 80px; resize: vertical; }
    button {
      background: #16a34a;
      color: #fff;
      border: none;
      padding: 0.7rem 1.25rem;
      border-radius: 6px;
      font: inherit;
      font-weight: 600;
      cursor: pointer;
    }
    button:hover { background: #15803d; }
    .search-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 0.6rem;
    }
    .search-bar input { flex: 2 1 200px; }
    .search-bar select { flex: 1 1 150px; }
    .cards {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
      gap: 1rem;
    }
    .card {
      background: #fff;
      border-radius: 10px;
      overflow: hidden;
      box-shadow: 0 1px 4px rgba(0,0,0,0.08);
      display: flex;
      flex-direction: column;
    }
    .card img, .no-img {
      width: 100%;
      height: 180px;
      object-fit: cover;
      background: #e5e7eb;
    }
    .no-img {
      display: flex;
      align-items: center;
      justify-content: center;
      color: #6b7280;
      font-size: 0.9rem;
    }
    .card-body { padding: 1rem; flex: 1; display: flex; flex-direction: column; }
    .badge {
      display: inline-block;
      align-self: flex-start;
      background: #dcfce7;
      color: #166534;
      font-size: 0.75rem;
      font-weight: 600;
      padding: 0.2rem 0.5rem;
      border-radius: 999px;
      margin-bottom: 0.5rem;
    }
    .card h3 { margin: 0 0 0.25rem; font-size: 1.05rem; }
    .price { margin: 0 0 0.5rem; font-weight: 700; color: #16a34a; font-size: 1.1rem; }
    .desc { margin: 0 0 0.75rem; font-size: 0.9rem; color: #4b5563; flex: 1; }
    .meta {
      font-size: 0.8rem;
      color: #6b7280;
      border-top: 1px solid #f3f4f6;
      padding-top: 0.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
    }
    .empty { color: #6b7280; text-align: center; padding: 2rem 0; }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(brand.name)}</h1>
    <p>${escapeHtml(brand.tagline)}</p>
  </header>

  <main>
    ${error ? `<div class="alert error">${escapeHtml(error)}</div>` : ''}
    ${success ? `<div class="alert success">${escapeHtml(success)}</div>` : ''}

    <section class="box">
      <h2>Post a New Ad</h2>
      <form action="/listings" method="POST" enctype="multipart/form-data" class="grid-form">
        <div>
          <label for="title">Title *</label>
          <input id="title" name="title" type="text" placeholder="e.g. Mountain Bike" required maxlength="100" />
        </div>
        <div>
          <label for="price">Price</label>
          <input id="price" name="price" type="text" placeholder="e.g. £50 or Free" maxlength="40" />
        </div>
        <div>
          <label for="category">Category *</label>
          <select id="category" name="category" required>
            ${CATEGORIES.map((cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label for="location">Location</label>
          <input id="location" name="location" type="text" placeholder="e.g. Manchester" maxlength="80" />
        </div>
        <div>
          <label for="contact">Contact Info *</label>
          <input id="contact" name="contact" type="text" placeholder="Email or phone" required maxlength="100" />
        </div>
        <div>
          <label for="image">Photo (optional, max 5MB)</label>
          <input id="image" name="image" type="file" accept="image/*" />
        </div>
        <div class="full">
          <label for="description">Description *</label>
          <textarea id="description" name="description" placeholder="Describe what you are offering..." required maxlength="1000"></textarea>
        </div>
        <div class="full">
          <button type="submit">Post Listing</button>
        </div>
      </form>
    </section>

    <section class="box">
      <form action="/" method="GET" class="search-bar">
        <input type="text" name="q" value="${escapeHtml(search)}" placeholder="Search listings..." />
        <select name="category">
          <option value="">All Categories</option>
          ${categoryOptions}
        </select>
        <button type="submit">Search</button>
      </form>
    </section>

    <section class="cards">
      ${cardsHtml}
    </section>
  </main>
</body>
</html>`;
}

// Home page: show listings (newest first)
app.get('/', (req, res) => {
  const brand = getBrand(req);
  const search = String(req.query.q || '').trim();
  const category = String(req.query.category || '').trim();
  const success = req.query.posted === '1' ? 'Your listing is live!' : '';

  let listings = loadListings();

  if (category) {
    listings = listings.filter((item) => item.category === category);
  }
  if (search) {
    const q = search.toLowerCase();
    listings = listings.filter((item) =>
      (item.title || '').toLowerCase().includes(q) ||
      (item.description || '').toLowerCase().includes(q) ||
      (item.location || '').toLowerCase().includes(q)
    );
  }

  res.send(renderPage({ brand, listings, search, category, success }));
});

// Create a new listing
app.post('/listings', (req, res) => {
  const brand = getBrand(req);

  upload.single('image')(req, res, (err) => {
    if (err) {
      return res.status(400).send(renderPage({
        brand,
        listings: loadListings(),
        error: err.message || 'Could not upload photo.'
      }));
    }

    const title = String(req.body.title || '').trim();
    const price = String(req.body.price || '').trim();
    const category = CATEGORIES.includes(req.body.category) ? req.body.category : 'For Sale';
    const location = String(req.body.location || '').trim();
    const contact = String(req.body.contact || '').trim();
    const description = String(req.body.description || '').trim();

    if (!title || !contact || !description) {
      return res.status(400).send(renderPage({
        brand,
        listings: loadListings(),
        error: 'Please fill in Title, Contact Info, and Description.'
      }));
    }

    const listings = loadListings();
    listings.unshift({
      id: Date.now().toString(),
      title,
      price: price || 'Free',
      category,
      location,
      contact,
      description,
      image: req.file ? `/uploads/${req.file.filename}` : null,
      createdAt: new Date().toISOString()
    });

    saveListings(listings);
    res.redirect('/?posted=1');
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
