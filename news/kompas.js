const axios = require('axios');
const cheerio = require('cheerio');

class KompasScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.kompas.com'
      }
    });
  }

  async getLatest(page = 1) {
    try {
      const { data } = await this.client.get(`https://indeks.kompas.com/?site=all&page=${page}`);
      const $ = cheerio.load(data);
      const articles = [];
      $('.articleItem, .article__list').each((i, el) => {
        const $el = $(el);
        articles.push({
          title: $el.find('h3, h2, .articleTitle, .article__title').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          thumbnail: $el.find('img').attr('src') || $el.find('img').attr('data-src') || '',
          date: $el.find('.articleDate, .article__date').first().text().trim(),
          category: $el.find('.articleBadge, .article__category').first().text().trim()
        });
      });
      return articles.filter(a => a.title && a.url);
    } catch (err) {
      throw new Error(`getLatest failed: ${err.message}`);
    }
  }

  async getByCategory(category, page = 1) {
    try {
      // Categories: nasional, regional, megapolitan, global, money, sport, lifestyle, entertainment, tekno, sains
      const { data } = await this.client.get(`https://www.kompas.com/${category}/indeks?page=${page}`);
      const $ = cheerio.load(data);
      const articles = [];
      $('.articleItem, .article__list').each((i, el) => {
        const $el = $(el);
        articles.push({
          title: $el.find('h3, h2').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          thumbnail: $el.find('img').attr('src') || '',
          date: $el.find('.articleDate').text().trim()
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
      $('script, style, .ads-placeholder, .google-auto-placed').remove();
      return {
        title: $('h1.read__title, h1').first().text().trim(),
        author: $('.read__credit .credit-title-name, .credit__title').first().text().trim(),
        date: $('.read__time, .read__pubDate').first().text().trim(),
        thumbnail: $('meta[property="og:image"]').attr('content') || '',
        content: $('.read__content, .article__content').text().trim(),
        tags: $('.tag__article a').map((i, el) => $(el).text().trim()).get(),
        url: articleUrl
      };
    } catch (err) {
      throw new Error(`getArticle failed: ${err.message}`);
    }
  }

  async search(query) {
    try {
      const { data } = await this.client.get(`https://search.kompas.com/search/?q=${encodeURIComponent(query)}`);
      const $ = cheerio.load(data);
      const results = [];
      $('.article__list, .articleItem').each((i, el) => {
        const $el = $(el);
        results.push({
          title: $el.find('h3, h2').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          date: $el.find('.articleDate').text().trim()
        });
      });
      return results.filter(r => r.title && r.url);
    } catch (err) {
      throw new Error(`search failed: ${err.message}`);
    }
  }
}

module.exports = KompasScraper;
