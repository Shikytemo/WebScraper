const axios = require('axios');
const cheerio = require('cheerio');

class TempoScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.tempo.co'
      }
    });
  }

  async getLatest(page = 1) {
    try {
      const { data } = await this.client.get(`https://www.tempo.co/indeks?page=${page}`);
      const $ = cheerio.load(data);
      const articles = [];
      $('li.clearfix, .card-box').each((i, el) => {
        const $el = $(el);
        articles.push({
          title: $el.find('h2, h3, .title').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          thumbnail: $el.find('img').attr('src') || $el.find('img').attr('data-src') || '',
          date: $el.find('.date, time').first().text().trim(),
          category: $el.find('.label, .section').first().text().trim()
        });
      });
      return articles.filter(a => a.title && a.url);
    } catch (err) {
      throw new Error(`getLatest failed: ${err.message}`);
    }
  }

  async getBySection(section, page = 1) {
    try {
      // sections: nasional, bisnis, dunia, metro, olahraga, gaya, selera, tekno, otomotif
      const { data } = await this.client.get(`https://${section}.tempo.co/indeks?page=${page}`);
      const $ = cheerio.load(data);
      const articles = [];
      $('li.clearfix, .card-box').each((i, el) => {
        const $el = $(el);
        articles.push({
          title: $el.find('h2, h3').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          date: $el.find('.date, time').text().trim()
        });
      });
      return articles.filter(a => a.title && a.url);
    } catch (err) {
      throw new Error(`getBySection failed: ${err.message}`);
    }
  }

  async getArticle(articleUrl) {
    try {
      const { data } = await this.client.get(articleUrl);
      const $ = cheerio.load(data);
      $('script, style, .ads, .iklan, .advertisement').remove();
      return {
        title: $('h1.title, h1').first().text().trim(),
        author: $('meta[name="author"]').attr('content') || $('.author, .reporter').first().text().trim(),
        date: $('meta[property="article:published_time"]').attr('content') || $('time').first().text().trim(),
        thumbnail: $('meta[property="og:image"]').attr('content') || '',
        content: $('.detail-in, .article-content, #story').text().trim(),
        tags: $('meta[name="keywords"]').attr('content')?.split(',').map(t => t.trim()) || [],
        url: articleUrl
      };
    } catch (err) {
      throw new Error(`getArticle failed: ${err.message}`);
    }
  }

  async search(query, page = 1) {
    try {
      const { data } = await this.client.get(`https://www.tempo.co/search?q=${encodeURIComponent(query)}&page=${page}`);
      const $ = cheerio.load(data);
      const results = [];
      $('li.clearfix, .card-box').each((i, el) => {
        const $el = $(el);
        results.push({
          title: $el.find('h2, h3').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          date: $el.find('.date').text().trim()
        });
      });
      return results.filter(r => r.title && r.url);
    } catch (err) {
      throw new Error(`search failed: ${err.message}`);
    }
  }
}

module.exports = TempoScraper;
