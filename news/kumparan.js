const axios = require('axios');
const cheerio = require('cheerio');

class KumparanScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://kumparan.com'
      }
    });
  }

  async getLatest(page = 1) {
    try {
      const { data } = await this.client.get(`https://kumparan.com/api/v1/articles?page=${page}&limit=20&sort=published_at`);
      // Kumparan has a JSON API
      if (data && data.data) {
        return data.data.map(a => ({
          title: a.title || '',
          url: `https://kumparan.com/${a.slug || a.id}`,
          thumbnail: a.thumbnail_url || a.image || '',
          date: a.published_at || '',
          author: a.account?.username || a.author || '',
          summary: a.summary || ''
        }));
      }
      // Fallback HTML
      const htmlRes = await this.client.get(`https://kumparan.com/trending?page=${page}`);
      const $ = cheerio.load(htmlRes.data);
      const articles = [];
      $('article, .news-item').each((i, el) => {
        const $el = $(el);
        articles.push({
          title: $el.find('h2, h3, .title').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          thumbnail: $el.find('img').attr('src') || '',
          date: $el.find('time, .date').text().trim()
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
      $('script, style, .ads').remove();
      return {
        title: $('meta[property="og:title"]').attr('content') || $('h1').first().text().trim(),
        author: $('meta[name="author"]').attr('content') || '',
        date: $('meta[property="article:published_time"]').attr('content') || '',
        thumbnail: $('meta[property="og:image"]').attr('content') || '',
        content: $('article p, .article-body p').map((i, el) => $(el).text().trim()).get().join('\n'),
        url: articleUrl
      };
    } catch (err) {
      throw new Error(`getArticle failed: ${err.message}`);
    }
  }

  async search(query) {
    try {
      const { data } = await this.client.get(`https://kumparan.com/api/v1/search?q=${encodeURIComponent(query)}&limit=20`);
      if (data && data.data) {
        return data.data.map(a => ({
          title: a.title || '',
          url: `https://kumparan.com/${a.slug || a.id}`,
          thumbnail: a.thumbnail_url || '',
          date: a.published_at || ''
        }));
      }
      return [];
    } catch (err) {
      throw new Error(`search failed: ${err.message}`);
    }
  }
}

module.exports = KumparanScraper;
