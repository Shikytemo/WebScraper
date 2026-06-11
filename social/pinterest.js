const axios = require('axios');
const cheerio = require('cheerio');

// Pinterest — via Jina reader (no auth needed)
class PinterestScraper {
  constructor() {
    this.client = axios.create({
      timeout: 20000,
      headers: {
        'User-Agent': 'Mozilla/5.0 compatible',
        'X-Return-Format': 'html'
      }
    });
  }

  async getImage(pinUrl) {
    try {
      const jinaUrl = `https://r.jina.ai/${pinUrl}`;
      const { data } = await this.client.get(jinaUrl);
      const $ = cheerio.load(data);
      // Pinterest stores images in og:image and pinimg CDN
      const ogImage = $('meta[property="og:image"]').attr('content') || '';
      const title = $('meta[property="og:title"]').attr('content') || $('title').text().trim();
      const description = $('meta[property="og:description"]').attr('content') || '';
      // Collect all pinimg.com URLs from page
      const images = new Set();
      if (ogImage) images.add(ogImage);
      $('img[src*="pinimg.com"]').each((i, el) => {
        const src = $(el).attr('src') || '';
        if (src) images.add(src.replace(/\/\d+x\//, '/originals/'));
      });
      $('img[data-src*="pinimg.com"]').each((i, el) => {
        const src = $(el).attr('data-src') || '';
        if (src) images.add(src.replace(/\/\d+x\//, '/originals/'));
      });
      return {
        title,
        description,
        images: [...images],
        original: ogImage
      };
    } catch (err) {
      throw new Error(`getImage failed: ${err.message}`);
    }
  }

  async getBoard(boardUrl, page = 1) {
    try {
      const jinaUrl = `https://r.jina.ai/${boardUrl}`;
      const { data } = await this.client.get(jinaUrl);
      const $ = cheerio.load(data);
      const pins = [];
      $('a[href*="/pin/"]').each((i, el) => {
        const href = $(el).attr('href') || '';
        const img = $(el).find('img').attr('src') || '';
        const title = $(el).find('img').attr('alt') || '';
        if (href.match(/\/pin\/\d+/) && img) {
          pins.push({
            url: `https://pinterest.com${href}`,
            thumbnail: img,
            title
          });
        }
      });
      return [...new Map(pins.map(p => [p.url, p])).values()];
    } catch (err) {
      throw new Error(`getBoard failed: ${err.message}`);
    }
  }
}

module.exports = PinterestScraper;
