const axios = require('axios');
const cheerio = require('cheerio');

const BASE_URL = 'https://doujindesu.tv';

// Lazy-loaded puppeteer browser instance (singleton)
let _browser = null;
async function getBrowser() {
  if (_browser && _browser.isConnected()) return _browser;
  const puppeteer = require('puppeteer-extra');
  const StealthPlugin = require('puppeteer-extra-plugin-stealth');
  puppeteer.use(StealthPlugin());
  _browser = await puppeteer.launch({
    headless: true,
    executablePath: process.env.HOME + '/.cache/puppeteer/chrome/linux-149.0.7827.22/chrome-linux64/chrome',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
  });
  return _browser;
}

/**
 * Fetch via Jina reader (bypasses Cloudflare) - for HTML scraping
 */
async function jinaFetch(url, format = 'html') {
  const jinaUrl = `https://r.jina.ai/${url}`;
  const res = await axios.get(jinaUrl, {
    headers: { 'Accept': 'text/plain', 'X-Return-Format': format },
    timeout: 30000,
  });
  return res.data;
}

/**
 * Fetch via Puppeteer stealth - executes JS, needed for ch.php chapter images
 * Returns { html, cookies }
 */
async function puppeteerFetch(url) {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 1500));
    const html = await page.content();
    const cookies = await page.cookies();
    return { html, cookies };
  } finally {
    await page.close();
  }
}

/**
 * Fetch chapter images via Puppeteer + in-browser fetch to ch.php
 */
async function fetchChapterImages(chapterUrl, chapterId) {
  const browser = await getBrowser();
  const page = await browser.newPage();
  try {
    await page.goto(chapterUrl, { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise(r => setTimeout(r, 1500));

    // Execute fetch from browser context (same origin, passes CF + session)
    const result = await page.evaluate(async (id) => {
      try {
        const r = await fetch('https://doujindesu.tv/themes/ajax/ch.php', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: 'id=' + id,
          redirect: 'follow',
        });
        return { status: r.status, url: r.url, html: await r.text() };
      } catch (e) {
        return { error: e.message };
      }
    }, String(chapterId));

    return result;
  } finally {
    await page.close();
  }
}

/**
 * Parse manga entry card (from list pages)
 */
function parseEntryCard($, el) {
  const a = $(el).find('a[href*="/manga/"]').first();
  const href = a.attr('href') || '';
  const slug = href.replace(/.*\/manga\//, '').replace(/\/$/, '');
  if (!slug) return null;

  const img = $(el).find('img').first();
  const title = (img.attr('title') || img.attr('alt') || a.attr('title') || '')
    .replace(/^Thumbnail for /, '').trim();
  const thumbnail = img.attr('src') || '';
  const rating = $(el).find('.numscore').first().text().trim();
  const status = $(el).find('.status').first().text().trim();
  const text = $(el).text();
  const type = ['Doujinshi', 'Manga', 'Manhwa'].find(t => text.includes(t)) || '';

  if (!title) return null;
  return { title, slug, thumbnail, type, rating, status, url: `${BASE_URL}/manga/${slug}/` };
}

/**
 * GET /api/doujin/home?page=1
 */
async function getHome(page = 1) {
  const url = page === 1 ? `${BASE_URL}/` : `${BASE_URL}/manga/page/${page}/`;
  const html = await jinaFetch(url);
  const $ = cheerio.load(html);

  const items = [];
  $('article.entry, .list-update_item').each((i, el) => {
    const item = parseEntryCard($, el);
    if (item) items.push(item);
  });

  // Fallback: parse from img src tags
  if (items.length === 0) {
    $('a[href*="/manga/"]').each((i, el) => {
      const href = $(el).attr('href') || '';
      if (!href.match(/\/manga\/[\w-]+\//)) return;
      const img = $(el).find('img');
      const src = img.attr('src') || '';
      if (!src.includes('cdn.doujindesu.dev/uploads/')) return;
      const title = (img.attr('alt') || img.attr('title') || '').replace(/^Thumbnail for /, '');
      if (!title || title.startsWith('Doujindesu')) return;
      const slug = href.replace(/.*\/manga\//, '').replace(/\/$/, '');
      const text = $(el).text();
      const type = ['Doujinshi', 'Manga', 'Manhwa'].find(t => text.includes(t)) || '';
      items.push({ title, slug, thumbnail: src, type, url: href });
    });
  }

  return { page, items: [...new Map(items.map(i => [i.slug, i])).values()] };
}

/**
 * GET /api/doujin/list?page=1&type=Doujinshi&status=Finished&order=...&title=...
 */
async function getList({ page = 1, type = '', status = '', order = '', title = '' } = {}) {
  let base = `${BASE_URL}/manga/page/${page}/`;
  const params = [];
  if (type)   params.push(`type=${encodeURIComponent(type)}`);
  if (status) params.push(`status=${encodeURIComponent(status)}`);
  if (order)  params.push(`order=${encodeURIComponent(order)}`);
  if (title)  params.push(`title=${encodeURIComponent(title)}`);
  const url = params.length ? base + '?' + params.join('&') : base;

  const html = await jinaFetch(url);
  const $ = cheerio.load(html);

  let totalPages = 1;
  $('a[href*="/manga/page/"]').each((i, el) => {
    const m = ($(el).attr('href') || '').match(/\/page\/(\d+)/);
    if (m) totalPages = Math.max(totalPages, parseInt(m[1]));
  });

  const items = [];
  $('article.entry, .list-update_item').each((i, el) => {
    const item = parseEntryCard($, el);
    if (item) items.push(item);
  });

  if (items.length === 0) {
    $('a[href*="/manga/"]').each((i, el) => {
      const href = $(el).attr('href') || '';
      if (!href.match(/\/manga\/[\w-]+\//)) return;
      const img = $(el).find('img');
      const src = img.attr('src') || '';
      if (!src.includes('cdn.doujindesu.dev/uploads/')) return;
      const t = (img.attr('alt') || img.attr('title') || '').replace(/^Thumbnail for /, '');
      if (!t || t.startsWith('Doujindesu')) return;
      const slug = href.replace(/.*\/manga\//, '').replace(/\/$/, '');
      const text = $(el).text();
      const itemType = ['Doujinshi', 'Manga', 'Manhwa'].find(tp => text.includes(tp)) || '';
      const ratingM = text.match(/(\d+\.\d+)/);
      const itemStatus = text.includes('Finished') ? 'Finished' : text.includes('Publishing') ? 'Publishing' : '';
      items.push({ title: t, slug, thumbnail: src, type: itemType, rating: ratingM ? ratingM[1] : '', status: itemStatus, url: href });
    });
  }

  return { page, totalPages, items: [...new Map(items.map(i => [i.slug, i])).values()] };
}

/**
 * GET /api/doujin/detail/:slug
 */
async function getDetail(slug) {
  const url = `${BASE_URL}/manga/${slug}/`;
  const html = await jinaFetch(url);
  const $ = cheerio.load(html);

  const title = $('h1.title').clone().children('.alter').remove().end().text().trim();
  const altTitle = $('h1.title .alter i').text().trim();
  const cover = $('figure.thumbnail img').filter((i, el) => {
    const src = $(el).attr('src') || '';
    return src.includes('cdn.doujindesu.dev/uploads/') && !src.includes('logo');
  }).first().attr('src') || '';

  const mangaId = $('[data-id]').first().attr('data-id') || '';

  const meta = {};
  $('section.metadata table tr').each((i, tr) => {
    const key = $(tr).find('td').eq(0).text().trim();
    const val = $(tr).find('td').eq(1).text().trim();
    if (key) meta[key.toLowerCase()] = val;
  });

  const rating = $('.rating-prc').first().clone().children().remove().end().text().trim();

  const genres = [];
  $('a[href*="/genre/"]').each((i, el) => {
    const g = ($(el).attr('title') || $(el).text().trim()).trim();
    if (g && !g.startsWith('Genre')) genres.push(g);
  });

  const chapters = [];
  $('#chapter_list a[href]').each((i, el) => {
    const href = $(el).attr('href') || '';
    const chTitle = $(el).find('chapter').text().trim() || $(el).text().trim();
    if (!href || !chTitle) return;
    const chSlug = href.replace(/^\//, '').replace(/\/$/, '');
    const chNumM = chTitle.match(/([\d.]+)/);
    chapters.push({
      title: `Chapter ${chTitle}`,
      number: chNumM ? chNumM[1] : '',
      slug: chSlug,
      url: `${BASE_URL}/${chSlug}/`,
    });
  });

  return {
    title, altTitle, cover, mangaId,
    status: meta['status'] || '',
    type: meta['type'] || '',
    series: meta['series'] || '',
    author: meta['author'] || '',
    group: meta['group'] || '',
    createdDate: meta['created date'] || '',
    rating,
    genres: [...new Set(genres)],
    chapters: [...new Map(chapters.map(c => [c.slug, c])).values()],
    url,
  };
}

/**
 * GET /api/doujin/chapter/:slug
 * Chapter reader - uses Puppeteer to execute in-browser fetch to ch.php
 */
async function getChapter(chapterSlug) {
  const url = `${BASE_URL}/${chapterSlug}/`;

  // First, get chapter metadata via Jina (fast)
  const html = await jinaFetch(url);
  const $ = cheerio.load(html);

  const scriptContent = $('script').map((i, el) => $(el).html() || '').get().join('\n');
  const chapterIdM = scriptContent.match(/load_data\((\d+)\)/);
  const chapterId = chapterIdM ? chapterIdM[1] : null;
  const dataId = $('[data-id]').first().attr('data-id') || chapterId;

  const prevSlug = $('[rel="prev"]').attr('href') || '';
  const nextSlug = $('[rel="next"]').attr('href') || '';

  if (!chapterId && !dataId) {
    return { slug: chapterSlug, chapterId: null, images: [], error: 'Chapter ID not found', url };
  }

  // Use Puppeteer to get chapter images via ch.php
  const chResult = await fetchChapterImages(url, dataId || chapterId);

  let images = [];
  if (chResult.html) {
    // Parse img src from ch.php HTML response
    const $ch = cheerio.load(chResult.html);
    $ch('img').each((i, el) => {
      const src = $ch(el).attr('src') || '';
      if (src) images.push(src);
    });
    // Also regex extract for encoded URLs
    const srcMatches = chResult.html.match(/src="([^"]+\.(?:jpg|jpeg|webp|png)[^"]*)"/gi) || [];
    srcMatches.forEach(m => {
      const u = m.replace(/^src="/, '').replace(/"$/, '');
      if (!images.includes(u)) images.push(u);
    });
  }

  return {
    slug: chapterSlug,
    chapterId: dataId || chapterId,
    images: [...new Set(images)],
    imageCount: images.length,
    prevChapter: prevSlug ? prevSlug.replace(/^\//, '').replace(/\/$/, '') : null,
    nextChapter: nextSlug ? nextSlug.replace(/^\//, '').replace(/\/$/, '') : null,
    url,
  };
}

/**
 * GET /api/doujin/search?q=keyword
 */
async function search(query) {
  const url = `${BASE_URL}/manga/?title=${encodeURIComponent(query)}`;
  const html = await jinaFetch(url);
  const $ = cheerio.load(html);

  const items = [];
  $('article.entry, .list-update_item').each((i, el) => {
    const item = parseEntryCard($, el);
    if (item) items.push(item);
  });

  if (items.length === 0) {
    $('a[href*="/manga/"]').each((i, el) => {
      const href = $(el).attr('href') || '';
      if (!href.match(/\/manga\/[\w-]+\//)) return;
      const img = $(el).find('img');
      const src = img.attr('src') || '';
      if (!src.includes('cdn.doujindesu.dev/uploads/')) return;
      const t = (img.attr('alt') || img.attr('title') || '').replace(/^Thumbnail for /, '');
      if (!t || t.startsWith('Doujindesu')) return;
      const slug = href.replace(/.*\/manga\//, '').replace(/\/$/, '');
      const text = $(el).text();
      const type = ['Doujinshi', 'Manga', 'Manhwa'].find(tp => text.includes(tp)) || '';
      const ratingM = text.match(/(\d+\.\d+)/);
      items.push({ title: t, slug, thumbnail: src, type, rating: ratingM ? ratingM[1] : '', url: href });
    });
  }

  return [...new Map(items.map(i => [i.slug, i])).values()];
}

module.exports = { getHome, getList, getDetail, getChapter, search };
