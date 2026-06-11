const axios = require('axios');
const cheerio = require('cheerio');

class Liputan6Scraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.liputan6.com'
      }
    });
  }

  async getLatest(page = 1) {
    try {
      const { data } = await this.client.get(`https://www.liputan6.com/indeks?page=${page}`);
      const $ = cheerio.load(data);
      const articles = [];
      $('.articles--iridescent-list--item, .article-list-item').each((i, el) => {
        const $el = $(el);
        articles.push({
          title: $el.find('h4, h3, .articles--iridescent-list--item__title, a').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          thumbnail: $el.find('img').attr('src') || $el.find('img').attr('data-src') || '',
          date: $el.find('time, .articles--iridescent-list--item__time').first().text().trim(),
          category: $el.find('.articles--iridescent-list--item__channel, .channel').first().text().trim()
        });
      });
      return articles.filter(a => a.title && a.url);
    } catch (err) {
      throw new Error(`getLatest failed: ${err.message}`);
    }
  }

  async getByCategory(category, page = 1) {
    try {
      // categories: news, bisnis, bola, tekno, otomotif, showbiz, lifestyle, health, citizen6, global
      const { data } = await this.client.get(`https://www.liputan6.com/${category}/indeks?page=${page}`);
      const $ = cheerio.load(data);
      const articles = [];
      $('.articles--iridescent-list--item, .article-list-item').each((i, el) => {
        const $el = $(el);
        articles.push({
          title: $el.find('h4, h3').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          thumbnail: $el.find('img').attr('src') || '',
          date: $el.find('time').first().text().trim()
        });
      });
      return articles.filter(a => a.title && a.url);
    } catch (err) {
      throw new Error(`getByCategory failed: ${err.message}`);
    }
  }

  async getArticle(articleUrl) {
    try {
      const { data } = await this.client.get(articleUrl);
      const $ = cheerio.load(data);
      $('script, style, .ads, .outbrain').remove();
      return {
        title: $('h1.read-page--header--title, h1').first().text().trim(),
        author: $('.read-page--header--author__name, .author-name').first().text().trim(),
        date: $('time.read-page--header--author__datetime, time').first().attr('datetime') || $('time').first().text().trim(),
        thumbnail: $('meta[property="og:image"]').attr('content') || '',
        content: $('.read-page--content, .article-content').text().trim(),
        tags: $('a[rel="tag"], .article-tags a').map((i, el) => $(el).text().trim()).get(),
        url: articleUrl
      };
    } catch (err) {
      throw new Error(`getArticle failed: ${err.message}`);
    }
  }

  async search(query, page = 1) {
    try {
      const { data } = await this.client.get(`https://www.liputan6.com/search?q=${encodeURIComponent(query)}&page=${page}`);
      const $ = cheerio.load(data);
      const results = [];
      $('.articles--iridescent-list--item, .article-list-item').each((i, el) => {
        const $el = $(el);
        results.push({
          title: $el.find('h4, h3').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          date: $el.find('time').text().trim()
        });
      });
      return results.filter(r => r.title && r.url);
    } catch (err) {
      throw new Error(`search failed: ${err.message}`);
    }
  }
}

module.exports = Liputan6Scraper;
