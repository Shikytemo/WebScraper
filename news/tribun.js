const axios = require('axios');
const cheerio = require('cheerio');

class TribunScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.tribunnews.com'
      }
    });
  }

  async getLatest(page = 1) {
    try {
      const { data } = await this.client.get(`https://www.tribunnews.com/indeks?page=${page}`);
      const $ = cheerio.load(data);
      const articles = [];
      $('li.list-berita, .lsi').each((i, el) => {
        const $el = $(el);
        articles.push({
          title: $el.find('h3, h2, a').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          thumbnail: $el.find('img').attr('src') || $el.find('img').attr('data-src') || '',
          date: $el.find('.time, .date').first().text().trim()
        });
      });
      return articles.filter(a => a.title && a.url);
    } catch (err) {
      throw new Error(`getLatest failed: ${err.message}`);
    }
  }

  async getRegional(region, page = 1) {
    try {
      // region examples: tribun-jabar, tribun-jakarta, tribun-timur, etc.
      const { data } = await this.client.get(`https://${region}.tribunnews.com/indeks?page=${page}`);
      const $ = cheerio.load(data);
      const articles = [];
      $('li.list-berita, .lsi').each((i, el) => {
        const $el = $(el);
        articles.push({
          title: $el.find('h3, h2, a').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          date: $el.find('.time').text().trim()
        });
      });
      return articles.filter(a => a.title && a.url);
    } catch (err) {
      throw new Error(`getRegional failed: ${err.message}`);
    }
  }

  async getArticle(articleUrl) {
    try {
      const { data } = await this.client.get(articleUrl);
      const $ = cheerio.load(data);
      $('script, style, .ads, .iklan, #AdMiddle').remove();
      return {
        title: $('h1#arttitle, h1.f34').first().text().trim(),
        author: $('div.side-article.txt-artikel span[itemprop="name"], .reporter').first().text().trim(),
        date: $('time, .time').first().text().trim(),
        thumbnail: $('meta[property="og:image"]').attr('content') || '',
        content: $('#articlebody, .side-article.txt-artikel').text().trim(),
        tags: $('a[rel="tag"]').map((i, el) => $(el).text().trim()).get(),
        url: articleUrl
      };
    } catch (err) {
      throw new Error(`getArticle failed: ${err.message}`);
    }
  }

  async search(query, page = 1) {
    try {
      const { data } = await this.client.get(`https://www.tribunnews.com/search?q=${encodeURIComponent(query)}&page=${page}`);
      const $ = cheerio.load(data);
      const results = [];
      $('li.list-berita, .lsi').each((i, el) => {
        const $el = $(el);
        results.push({
          title: $el.find('h3, h2').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          date: $el.find('.time').text().trim()
        });
      });
      return results.filter(r => r.title && r.url);
    } catch (err) {
      throw new Error(`search failed: ${err.message}`);
    }
  }
}

module.exports = TribunScraper;
