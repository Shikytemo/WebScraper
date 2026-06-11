const axios = require('axios');
const cheerio = require('cheerio');

// Manhwaid.com — Indonesian manhwa reader (Madara theme)
class ManhwaidScraper {
  constructor() {
    this.client = axios.create({
      baseURL: 'https://manhwaid.com',
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://manhwaid.com'
      }
    });
  }

  async getHome(page = 1) {
    try {
      const { data } = await this.client.get(page > 1 ? `/page/${page}/` : '/');
      const $ = cheerio.load(data);
      const results = [];
      $('.page-item-detail, .manga-item, .bsx').each((i, el) => {
        const $el = $(el);
        const link = $el.find('a').first();
        results.push({
          title: link.attr('title') || $el.find('h3, h4, .post-title').text().trim(),
          url: link.attr('href') || '',
          cover: $el.find('img').attr('src') || $el.find('img').attr('data-src') || '',
          chapter: $el.find('.chapter, .list-chapter a').first().text().trim(),
          type: $el.find('.type').text().trim()
        });
      });
      return results.filter(r => r.title);
    } catch (err) { throw new Error(`getHome failed: ${err.message}`); }
  }

  async getDetail(slug) {
    try {
      const { data } = await this.client.get(`/manga/${slug}/`);
      const $ = cheerio.load(data);
      const chapters = [];
      $('li.wp-manga-chapter, #chapterlist li').each((i, el) => {
        const $li = $(el);
        const href = $li.find('a').attr('href') || '';
        chapters.push({
          title: $li.find('a').text().trim(),
          url: href,
          date: $li.find('.chapter-release-date').text().trim()
        });
      });
      return {
        title: $('div.post-title h1, .manga-title').first().text().trim(),
        cover: $('div.summary_image img').attr('src') || $('div.summary_image img').attr('data-src') || '',
        synopsis: $('div.summary__content p, .description-summary p').first().text().trim(),
        genres: $('div.genres-content a, .summary-content .genres-content a').map((i, el) => $(el).text().trim()).get(),
        status: $('div.post-status .post-status-item:last-child .summary-content').text().trim(),
        author: $('div.author-content a').text().trim(),
        type: $('div.summary-content .summary-heading:contains(Type)').next().text().trim(),
        rating: $('.post-rating .score').text().trim(),
        chapters
      };
    } catch (err) { throw new Error(`getDetail failed: ${err.message}`); }
  }

  async getChapter(chapterUrl) {
    try {
      const { data } = await this.client.get(chapterUrl.replace('https://manhwaid.com', ''));
      const $ = cheerio.load(data);
      const images = [];
      $('div.page-break img, .reading-content img').each((i, el) => {
        const src = $(el).attr('src') || $(el).attr('data-src') || $(el).attr('data-lazy-src') || '';
        if (src.trim() && !src.includes('data:image')) images.push(src.trim());
      });
      return {
        title: $('ol.breadcrumb li').last().text().trim(),
        images
      };
    } catch (err) { throw new Error(`getChapter failed: ${err.message}`); }
  }

  async search(query) {
    try {
      const { data } = await this.client.get(`/?s=${encodeURIComponent(query)}&post_type=wp-manga`);
      const $ = cheerio.load(data);
      const results = [];
      $('.c-tabs-item .row, .search-wrap .row').each((i, el) => {
        const $el = $(el);
        results.push({
          title: $el.find('h3.h4 a, .post-title a').text().trim(),
          url: $el.find('h3.h4 a, .post-title a').attr('href') || '',
          cover: $el.find('img').attr('src') || $el.find('img').attr('data-src') || '',
          genres: $el.find('.genres a').map((i, el) => $(el).text().trim()).get()
        });
      });
      return results.filter(r => r.title);
    } catch (err) { throw new Error(`search failed: ${err.message}`); }
  }
}

module.exports = ManhwaidScraper;
