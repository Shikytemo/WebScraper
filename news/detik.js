const axios = require('axios');
const cheerio = require('cheerio');

// Detik.com news scraper
class DetikScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.detik.com'
      }
    });
  }

  async getLatest(category = 'news', page = 1) {
    try {
      // Detik categories: news, finance, sport, inet, hot, oto, travel, food, health
      const base = category === 'news' ? 'https://www.detik.com' : `https://${category}.detik.com`;
      const url = page > 1 ? `${base}/indeks?page=${page}` : `${base}/indeks`;
      const { data } = await this.client.get(url);
      const $ = cheerio.load(data);
      const articles = [];
      $('article, .list-content__item').each((i, el) => {
        const $el = $(el);
        const link = $el.find('a').first().attr('href') || '';
        articles.push({
          title: $el.find('h2, h3, .title, .media__title').first().text().trim(),
          url: link,
          thumbnail: $el.find('img').attr('src') || $el.find('img').attr('data-src') || '',
          date: $el.find('.date, .media__date span').first().text().trim(),
          category
        });
      });
      return articles.filter(a => a.title && a.url);
    } catch (err) {
      throw new Error(`getLatest failed: ${err.message}`);
    }
  }

  async getArticle(articleUrl) {
    try {
      const { data } = await this.client.get(articleUrl);
      const $ = cheerio.load(data);
      // Remove ads and scripts
      $('script, style, .ads, .iklan, .detikads').remove();
      return {
        title: $('h1.detail__title, h1.judul, h1').first().text().trim(),
        author: $('.detail__author, .author').first().text().trim(),
        date: $('.detail__date, .date').first().text().trim(),
        thumbnail: $('meta[property="og:image"]').attr('content') || '',
        content: $('.detail__body-text, .itp_bodycontent').text().trim(),
        tags: $('.detail__body-tag a, .tags a').map((i, el) => $(el).text().trim()).get(),
        url: articleUrl
      };
    } catch (err) {
      throw new Error(`getArticle failed: ${err.message}`);
    }
  }

  async search(query, page = 1) {
    try {
      const { data } = await this.client.get(`https://www.detik.com/search/searchall?query=${encodeURIComponent(query)}&page=${page}`);
      const $ = cheerio.load(data);
      const results = [];
      $('.list-content__item, article').each((i, el) => {
        const $el = $(el);
        results.push({
          title: $el.find('h2, h3, .title').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          thumbnail: $el.find('img').attr('src') || '',
          date: $el.find('.date').text().trim()
        });
      });
      return results.filter(r => r.title && r.url);
    } catch (err) {
      throw new Error(`search failed: ${err.message}`);
    }
  }
}

module.exports = DetikScraper;
