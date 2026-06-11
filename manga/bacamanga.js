const axios = require('axios');
const cheerio = require('cheerio');

const BASE_URL = 'https://bacamanga.or.id';

class BacamangaScraper {
  constructor() {
    this.client = axios.create({
      baseURL: BASE_URL,
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': BASE_URL
      }
    });
  }

  async getHome(page = 1) {
    try {
      const { data } = await this.client.get(page > 1 ? `/page/${page}/` : '/');
      const $ = cheerio.load(data);
      const results = [];
      $('.listupd .bsx, .list-update_item, article.animpostfl').each((i, el) => {
        const $el = $(el);
        results.push({
          title: $el.find('a').attr('title') || $el.find('.tt').text().trim(),
          slug: $el.find('a').attr('href')?.split('/').filter(Boolean).pop() || '',
          cover: $el.find('img').attr('src') || $el.find('img').attr('data-src') || '',
          chapter: $el.find('.epxs, .chapter').text().trim(),
          type: $el.find('.type').text().trim()
        });
      });
      return results;
    } catch (err) {
      throw new Error(`getHome failed: ${err.message}`);
    }
  }

  async getDetail(slug) {
    try {
      const { data } = await this.client.get(`/manga/${slug}/`);
      const $ = cheerio.load(data);
      const chapters = [];
      $('#chapterlist li, .chapterlist li').each((i, el) => {
        const $li = $(el);
        const href = $li.find('a').attr('href') || '';
        chapters.push({
          title: $li.find('.chapternum').text().trim() || $li.find('a').text().trim(),
          slug: href.split('/').filter(Boolean).pop() || '',
          date: $li.find('.chapterdate').text().trim()
        });
      });
      return {
        title: $('h1.entry-title, .infox h1').first().text().trim(),
        cover: $('.thumb img').attr('src') || '',
        synopsis: $('.entry-content p, [itemprop="description"] p').first().text().trim(),
        genres: $('.mgen a, .genre-info a').map((i, el) => $(el).text().trim()).get(),
        status: $('.imptdt:contains(Status) i, .imptdt:contains(Status)').text().replace('Status', '').trim(),
        author: $('div.fmed:contains(Author) span, .fmed:contains(Pengarang) span').last().text().trim(),
        type: $('.imptdt:contains(Type) a, .imptdt:contains(Tipe) a').text().trim(),
        chapters
      };
    } catch (err) {
      throw new Error(`getDetail failed: ${err.message}`);
    }
  }

  async getChapter(slug) {
    try {
      const { data } = await this.client.get(`/${slug}/`);
      const $ = cheerio.load(data);
      const images = [];
      $('#readerarea img, .entry-content img').each((i, el) => {
        const src = $(el).attr('src') || $(el).attr('data-src') || $(el).attr('data-lazy-src') || '';
        if (src && !src.includes('data:image')) images.push(src);
      });
      return { title: $('h1.entry-title').text().trim(), images };
    } catch (err) {
      throw new Error(`getChapter failed: ${err.message}`);
    }
  }

  async search(query) {
    try {
      const { data } = await this.client.get(`/?s=${encodeURIComponent(query)}`);
      const $ = cheerio.load(data);
      const results = [];
      $('.listupd .bsx, article').each((i, el) => {
        const $el = $(el);
        results.push({
          title: $el.find('a').attr('title') || $el.find('.tt').text().trim(),
          slug: $el.find('a').attr('href')?.split('/').filter(Boolean).pop() || '',
          cover: $el.find('img').attr('src') || ''
        });
      });
      return results;
    } catch (err) {
      throw new Error(`search failed: ${err.message}`);
    }
  }
}

module.exports = BacamangaScraper;
