const axios = require('axios');
const cheerio = require('cheerio');

// Pastebin — public pastes via scraping & raw API
class PastebinScraper {
  constructor(apiKey = null) {
    this.apiKey = apiKey;
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'
      }
    });
  }

  _extractKey(url) {
    if (url.length <= 12 && !url.includes('/')) return url; // already a key
    const match = url.match(/pastebin\.com\/(?:raw\/)?([a-zA-Z0-9]+)/);
    if (!match) throw new Error('Invalid Pastebin URL');
    return match[1];
  }

  async getRaw(pasteUrl) {
    try {
      const key = this._extractKey(pasteUrl);
      const { data } = await this.client.get(`https://pastebin.com/raw/${key}`);
      return { key, content: data };
    } catch (err) {
      throw new Error(`getRaw failed: ${err.message}`);
    }
  }

  async getMeta(pasteUrl) {
    try {
      const key = this._extractKey(pasteUrl);
      const { data } = await this.client.get(`https://pastebin.com/${key}`);
      const $ = cheerio.load(data);
      return {
        key,
        title: $('meta[property="og:title"]').attr('content') || $('h1').first().text().trim(),
        author: $('.username a, .paste_box_line2 a').first().text().trim() || 'Guest',
        date: $('.paste_box_line2 span').first().text().trim(),
        syntax: $('.paste_box_line2 a[href*="/archive/"]').text().trim(),
        views: $('meta[name="description"]').attr('content')?.match(/(\d+) view/i)?.[1] || ''
      };
    } catch (err) {
      throw new Error(`getMeta failed: ${err.message}`);
    }
  }

  async getPublicArchive(syntax = '', page = 1) {
    try {
      const url = syntax
        ? `https://pastebin.com/archive/${syntax}`
        : `https://pastebin.com/archive`;
      const { data } = await this.client.get(url);
      const $ = cheerio.load(data);
      const pastes = [];
      $('table.maintable tr').slice(1).each((i, el) => {
        const $el = $(el);
        const link = $el.find('td a').first();
        pastes.push({
          key: link.attr('href')?.replace('/', '') || '',
          title: link.text().trim(),
          syntax: $el.find('td').eq(1).text().trim(),
          author: $el.find('td').eq(2).text().trim(),
          date: $el.find('td').last().text().trim()
        });
      });
      return pastes.filter(p => p.key);
    } catch (err) {
      throw new Error(`getPublicArchive failed: ${err.message}`);
    }
  }
}

module.exports = PastebinScraper;
