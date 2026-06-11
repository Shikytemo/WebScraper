const axios = require('axios');
const cheerio = require('cheerio');

class CNBCIndoScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.cnbcindonesia.com'
      }
    });
  }

  async getLatest(page = 1) {
    try {
      const { data } = await this.client.get(`https://www.cnbcindonesia.com/news/indeks?page=${page}`);
      const $ = cheerio.load(data);
      const articles = [];
      $('article, .list-item').each((i, el) => {
        const $el = $(el);
        articles.push({
          title: $el.find('h2, h3, h4, .title').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          thumbnail: $el.find('img').attr('src') || $el.find('img').attr('data-src') || '',
          date: $el.find('time, .date').first().text().trim(),
          category: $el.find('.label, .category').first().text().trim()
        });
      });
      return articles.filter(a => a.title && a.url);
    } catch (err) {
      throw new Error(`getLatest failed: ${err.message}`);
    }
  }

  async getByCategory(category, page = 1) {
    try {
      // categories: market, news, tech, entrepreneur, syariah, lifestyle, research, investment
      const { data } = await this.client.get(`https://www.cnbcindonesia.com/${category}/indeks?page=${page}`);
      const $ = cheerio.load(data);
      const articles = [];
      $('article, .list-item').each((i, el) => {
        const $el = $(el);
        articles.push({
          title: $el.find('h2, h3, h4').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          thumbnail: $el.find('img').attr('src') || '',
          date: $el.find('time').text().trim()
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
      $('script, style, .ads, .related-article').remove();
      return {
        title: $('h1.title, h1').first().text().trim(),
        author: $('meta[name="author"]').attr('content') || $('.author, .reporter').first().text().trim(),
        date: $('meta[property="article:published_time"]').attr('content') || $('time').first().text().trim(),
        thumbnail: $('meta[property="og:image"]').attr('content') || '',
        content: $('.detail-text, .article-body').text().trim(),
        tags: $('meta[name="keywords"]').attr('content')?.split(',').map(t => t.trim()) || [],
        url: articleUrl
      };
    } catch (err) {
      throw new Error(`getArticle failed: ${err.message}`);
    }
  }
}

module.exports = CNBCIndoScraper;
