const axios = require('axios');
const cheerio = require('cheerio');

class OkezoneScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.okezone.com'
      }
    });
  }

  async getLatest(page = 1) {
    try {
      const { data } = await this.client.get(`https://index.okezone.com/?page=${page}`);
      const $ = cheerio.load(data);
      const articles = [];
      $('li, .list-news').each((i, el) => {
        const $el = $(el);
        const url = $el.find('a').first().attr('href') || '';
        if (!url.includes('okezone.com')) return;
        articles.push({
          title: $el.find('h3, h2, a').first().text().trim(),
          url,
          thumbnail: $el.find('img').attr('src') || $el.find('img').attr('data-src') || '',
          date: $el.find('span.date, time').first().text().trim()
        });
      });
      return articles.filter(a => a.title && a.url);
    } catch (err) {
      throw new Error(`getLatest failed: ${err.message}`);
    }
  }

  async getByChannel(channel, page = 1) {
    try {
      // channels: economy, sports, celebrity, lifestyle, techno, auto, bola
      const { data } = await this.client.get(`https://${channel}.okezone.com/indeks?page=${page}`);
      const $ = cheerio.load(data);
      const articles = [];
      $('li, .list-news, article').each((i, el) => {
        const $el = $(el);
        articles.push({
          title: $el.find('h3, h2').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          date: $el.find('span.date, time').text().trim()
        });
      });
      return articles.filter(a => a.title && a.url);
    } catch (err) {
      throw new Error(`getByChannel failed: ${err.message}`);
    }
  }

  async getArticle(articleUrl) {
    try {
      const { data } = await this.client.get(articleUrl);
      const $ = cheerio.load(data);
      $('script, style, .ads').remove();
      return {
        title: $('h1, .title-artikel').first().text().trim(),
        author: $('meta[name="author"]').attr('content') || $('.reporter, .penulis').first().text().trim(),
        date: $('meta[property="article:published_time"]').attr('content') || $('time, .date-post').first().text().trim(),
        thumbnail: $('meta[property="og:image"]').attr('content') || '',
        content: $('div[itemprop="articleBody"], .detail-content').text().trim(),
        tags: $('meta[name="keywords"]').attr('content')?.split(',').map(t => t.trim()) || [],
        url: articleUrl
      };
    } catch (err) {
      throw new Error(`getArticle failed: ${err.message}`);
    }
  }

  async search(query, page = 1) {
    try {
      const { data } = await this.client.get(`https://search.okezone.com/index/okezone?q=${encodeURIComponent(query)}&p=${page}`);
      const $ = cheerio.load(data);
      const results = [];
      $('li, .list-news').each((i, el) => {
        const $el = $(el);
        results.push({
          title: $el.find('h3, h2').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          date: $el.find('span.date').text().trim()
        });
      });
      return results.filter(r => r.title && r.url);
    } catch (err) {
      throw new Error(`search failed: ${err.message}`);
    }
  }
}

module.exports = OkezoneScraper;
