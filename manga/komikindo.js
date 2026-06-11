const axios = require('axios');
const cheerio = require('cheerio');

// KomikIndo.co — Indonesian manga/manhwa, WordPress custom theme
class KomikIndoScraper {
  constructor() {
    this.client = axios.create({
      baseURL: 'https://komikindo.co',
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://komikindo.co'
      }
    });
  }

  async getHome(page = 1) {
    try {
      const { data } = await this.client.get(page > 1 ? `/daftar-komik/?page=${page}` : '/daftar-komik/');
      const $ = cheerio.load(data);
      const results = [];
      $('.animepost, .bsx').each((i, el) => {
        const $el = $(el);
        const link = $el.find('a').first();
        results.push({
          title: link.attr('title') || $el.find('.tt, h4').text().trim(),
          url: link.attr('href') || '',
          cover: $el.find('img').attr('src') || $el.find('img').attr('data-src') || '',
          type: $el.find('.type, .ltype').text().trim(),
          chapter: $el.find('.chapter, .epxs').first().text().trim()
        });
      });
      return results.filter(r => r.title);
    } catch (err) { throw new Error(`getHome failed: ${err.message}`); }
  }

  async getDetail(slug) {
    try {
      const { data } = await this.client.get(`/komik/${slug}/`);
      const $ = cheerio.load(data);
      const chapters = [];
      $('#chapter_list li, .eplister li').each((i, el) => {
        const $li = $(el);
        const href = $li.find('a').attr('href') || '';
        chapters.push({
          title: $li.find('.chapternum, .epl-num').text().trim(),
          url: href,
          date: $li.find('.chapterdate, .epl-date').text().trim()
        });
      });
      return {
        title: $('h1.entry-title, .infox h1').first().text().trim(),
        cover: $('.thumb img, .imalude img').attr('src') || '',
        synopsis: $('.entry-content p, .desc p').first().text().trim(),
        genres: $('.mgen a, .genre a').map((i, el) => $(el).text().trim()).get(),
        status: $('.imptdt:contains(Status) i, .tsinfo:contains(Status) i').text().trim(),
        type: $('.imptdt:contains(Type) a, .tsinfo:contains(Tipe) a').text().trim(),
        author: $('div.fmed:contains(Author) span, .tsinfo:contains(Pengarang) i').last().text().trim(),
        chapters
      };
    } catch (err) { throw new Error(`getDetail failed: ${err.message}`); }
  }

  async getChapter(chapterUrl) {
    try {
      const { data } = await this.client.get(chapterUrl.replace('https://komikindo.co', ''));
      const $ = cheerio.load(data);
      const images = [];
      $('#readerarea img, .entry-content img').each((i, el) => {
        const src = $(el).attr('src') || $(el).attr('data-src') || '';
        if (src && !src.includes('data:image')) images.push(src);
      });
      return { title: $('h1.entry-title, .headpost h1').text().trim(), images };
    } catch (err) { throw new Error(`getChapter failed: ${err.message}`); }
  }

  async search(query) {
    try {
      const { data } = await this.client.get(`/?s=${encodeURIComponent(query)}`);
      const $ = cheerio.load(data);
      const results = [];
      $('.animepost, .bsx').each((i, el) => {
        const $el = $(el);
        const link = $el.find('a').first();
        results.push({
          title: link.attr('title') || $el.find('.tt, h4').text().trim(),
          url: link.attr('href') || '',
          cover: $el.find('img').attr('src') || ''
        });
      });
      return results.filter(r => r.title);
    } catch (err) { throw new Error(`search failed: ${err.message}`); }
  }
}

module.exports = KomikIndoScraper;
