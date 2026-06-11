const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
const path = require('path');

const BASE = 'https://otakudesu.blog';
const CACHE_DIR = path.join(__dirname, '..', 'cache');
if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });

function cacheKey(name) { return path.join(CACHE_DIR, name + '.json'); }
function getCache(name, ttl = 300000) {
  const f = cacheKey(name);
  if (fs.existsSync(f)) {
    const stat = fs.statSync(f);
    if (Date.now() - stat.mtimeMs < ttl) return JSON.parse(fs.readFileSync(f, 'utf8'));
  }
  return null;
}
function setCache(name, data) { fs.writeFileSync(cacheKey(name), JSON.stringify(data)); }

async function doFetch(url) {
  const { data } = await axios.get(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    timeout: 15000
  });
  return cheerio.load(data);
}

async function getHome(page = 1) {
  const cn = 'home_' + page;
  const cached = getCache(cn);
  if (cached) return cached;
  const url = page === 1 ? BASE : `${BASE}/ongoing-anime/page/${page}/`;
  const $ = await doFetch(url);
  const hero = [];
  if (page === 1) {
    $('.venutama .detpost').slice(0, 5).each((_, el) => {
      const x = $(el);
      hero.push({
        title: x.find('.jdlflm').text().trim(),
        slug: (x.find('a').attr('href') || '').split('/anime/')[1]?.replace(/\/$/, '') || '',
        thumbnail: x.find('img').attr('src') || '',
      });
    });
  }
  const ongoing = [];
  $('.venz .detpost').each((_, el) => {
    const x = $(el);
    ongoing.push({
      title: x.find('.jdlflm').text().trim(),
      slug: (x.find('a').attr('href') || '').split('/anime/')[1]?.replace(/\/$/, '') || '',
      thumbnail: x.find('img').attr('src') || '',
      episode: x.find('.epz').text().replace(/[^0-9]/g, '') || '?',
    });
  });
  const data = { hero, ongoing };
  setCache(cn, data);
  return data;
}

async function getOngoing(page = 1) {
  const data = await getHome(page);
  return data.ongoing;
}

async function getComplete(page = 1) {
  const cn = 'complete_' + page;
  const cached = getCache(cn);
  if (cached) return cached;
  const $ = await doFetch(BASE + '/complete-anime/page/' + page + '/');
  const items = [];
  $('.detpost').each((_, el) => {
    const x = $(el);
    items.push({
      title: x.find('.jdlflm').text().trim(),
      slug: (x.find('a').attr('href') || '').split('/anime/')[1]?.replace(/\/$/, '') || '',
      thumbnail: x.find('img').attr('src') || '',
      episode: x.find('.epz').text().replace(/[^0-9]/g, '') || '?',
    });
  });
  const result = { items, page, totalPages: 65 };
  setCache(cn, result);
  return result;
}

async function searchAnime(q) {
  const $ = await doFetch(BASE + '/?s=' + encodeURIComponent(q) + '&post_type=anime');
  const items = [];
  $('.chiaf').each((_, el) => {
    const x = $(el);
    items.push({
      title: x.find('h2 a').text().trim(),
      slug: (x.find('h2 a').attr('href') || '').split('/anime/')[1]?.replace(/\/$/, '') || '',
      thumbnail: x.find('img').attr('src') || '',
    });
  });
  return items;
}

async function getAnimeDetail(slug) {
  const cached = getCache('detail_' + slug);
  if (cached) return cached;
  const $ = await doFetch(BASE + '/anime/' + slug + '/');
  const title = $('.jdlrx h1').text().trim() || $('h1.entry-title').text().trim();
  const thumbnail = $('.fotoanime img').attr('src') || '';
  const synopsis = $('.sinopc p').text().trim() || '';
  const genres = [];
  $('a[href*="/genres/"]').each((_, el) => { genres.push({ name: $(el).text().trim() }); });
  const episodes = [];
  $('.episodelist ul li').each((_, el) => {
    const a = $(el).find('a');
    const href = a.attr('href') || '';
    const epSlug = href.split('/episode/')[1]?.replace(/\/$/, '') || '';
    if (epSlug) episodes.push({ title: a.text().trim(), slug: epSlug });
  });
  const detail = { title, thumbnail, synopsis, genres, episodes };
  setCache('detail_' + slug, detail);
  return detail;
}

async function getEpisodeDetail(slug) {
  const cached = getCache('ep_' + slug);
  if (cached) return cached;
  const $ = await doFetch(BASE + '/episode/' + slug + '/');
  const title = $('h1.entry-title').text().trim() || slug;
  
  // Try to find stream URL from iframe or scripts
  let streamUrl = '';
  const iframe = $('#pembed iframe').attr('src') || $('iframe[src*="otakudesu"]').attr('src');
  if (iframe) streamUrl = iframe;

  const downloads = [];
  $('.download ul li').each((_, el) => {
    const x = $(el);
    const quality = x.find('strong').text().trim();
    const size = x.find('i').text().trim();
    const links = [];
    x.find('a').each((_, a) => { links.push({ name: $(a).text().trim(), url: $(a).attr('href') || '' }); });
    if (quality) downloads.push({ quality, size, links });
  });
  const data = { title, streamUrl, downloads };
  setCache('ep_' + slug, data);
  return data;
}

async function getSchedule() {
  const cached = getCache('schedule', 600000);
  if (cached) return cached;
  const $ = await doFetch(BASE + '/jadwal-rilis/');
  const result = {};
  $('.kglist321').each((_, el) => {
    const x = $(el);
    const day = x.find('h2').text().trim();
    if (!day) return;
    const animes = [];
    x.find('ul li a').each((_, a) => {
      const href = $(a).attr('href') || '';
      animes.push({
        title: $(a).text().trim(),
        slug: href.split('/anime/')[1]?.replace(/\/$/, '') || '',
      });
    });
    result[day] = animes;
  });
  setCache('schedule', result);
  return result;
}

module.exports = { getHome, getOngoing, getComplete, searchAnime, getAnimeDetail, getEpisodeDetail, getSchedule };
