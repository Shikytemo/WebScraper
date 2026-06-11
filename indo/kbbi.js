const axios = require('axios');
const cheerio = require('cheerio');

// KBBI Daring — scrape kbbi.kemdikbud.go.id
class KBBIScraper {
  constructor() {
    this.client = axios.create({
      baseURL: 'https://kbbi.kemdikbud.go.id',
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://kbbi.kemdikbud.go.id'
      }
    });
  }

  async search(word) {
    try {
      const { data } = await this.client.get(`/entri/${encodeURIComponent(word.toLowerCase().trim())}`);
      const $ = cheerio.load(data);
      const results = [];

      // Each h2 is a main entry, ol.adjusted-upper-alpha contains definitions
      $('h2').each((i, el) => {
        const $h2 = $(el);
        const lemma = $h2.text().trim();
        const definitions = [];

        // Definitions in ol after h2
        $h2.nextUntil('h2', 'ol').find('li').each((j, li) => {
          const $li = $(li);
          const cls = $li.attr('class') || '';
          definitions.push({
            number: j + 1,
            type: $li.find('.jk').text().trim() || '',
            definition: $li.text().replace($li.find('.jk').text(), '').trim()
          });
        });

        if (lemma) results.push({ lemma, definitions });
      });

      // Fallback: simpler structure
      if (!results.length) {
        $('ul.adjusted-upper-alpha li, ol.adjusted-upper-alpha li').each((i, el) => {
          const text = $(el).text().trim();
          if (text) results.push({ lemma: word, definitions: [{ number: i + 1, type: '', definition: text }] });
        });
      }

      return { word, found: results.length > 0, results };
    } catch (err) {
      if (err.response?.status === 404) return { word, found: false, results: [] };
      throw new Error(`search failed: ${err.message}`);
    }
  }

  async suggest(prefix) {
    try {
      const { data } = await this.client.get(`/api/suggest?q=${encodeURIComponent(prefix)}`);
      return Array.isArray(data) ? data : [];
    } catch (err) {
      // Fallback scrape
      try {
        const { data: html } = await this.client.get(`/cari?l=0&q=${encodeURIComponent(prefix)}`);
        const $ = cheerio.load(html);
        const words = [];
        $('ul.adjusted-upper-alpha li, .container h2').each((i, el) => {
          const text = $(el).text().trim();
          if (text) words.push(text);
        });
        return words.slice(0, 20);
      } catch (e) {
        throw new Error(`suggest failed: ${err.message}`);
      }
    }
  }
}

module.exports = KBBIScraper;
