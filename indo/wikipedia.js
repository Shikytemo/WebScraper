const axios = require('axios');
const cheerio = require('cheerio');

// Wikipedia Indonesia scraper via Wikipedia REST API + HTML fallback
class WikipediaScraper {
  constructor(lang = 'id') {
    this.lang = lang;
    this.api = `https://${lang}.wikipedia.org/api/rest_v1`;
    this.client = axios.create({
      timeout: 15000,
      headers: { 'User-Agent': 'WikipediaScraper/1.0 (educational use)' }
    });
  }

  async search(query, limit = 10) {
    try {
      const { data } = await this.client.get(
        `https://${this.lang}.wikipedia.org/w/api.php`,
        { params: { action: 'opensearch', search: query, limit, format: 'json', namespace: 0 } }
      );
      // opensearch returns [query, titles[], descriptions[], urls[]]
      const [, titles, descriptions, urls] = data;
      return titles.map((t, i) => ({ title: t, description: descriptions[i] || '', url: urls[i] || '' }));
    } catch (err) { throw new Error(`search failed: ${err.message}`); }
  }

  async getSummary(title) {
    try {
      const { data } = await this.client.get(
        `${this.api}/page/summary/${encodeURIComponent(title)}`
      );
      return {
        title: data.title,
        displayTitle: data.displaytitle,
        description: data.description || '',
        extract: data.extract || '',
        thumbnail: data.thumbnail?.source || '',
        url: data.content_urls?.desktop?.page || ''
      };
    } catch (err) { throw new Error(`getSummary failed: ${err.message}`); }
  }

  async getFullArticle(title) {
    try {
      const { data } = await this.client.get(
        `https://${this.lang}.wikipedia.org/wiki/${encodeURIComponent(title)}`
      );
      const $ = cheerio.load(data);
      // Remove nav, tables, references, edit buttons
      $('sup, .reference, .navbox, .infobox, .mw-editsection, script, style').remove();
      const sections = [];
      $('#bodyContent h2, #bodyContent h3').each((i, el) => {
        const $el = $(el);
        const heading = $el.find('.mw-headline').text().trim();
        const content = [];
        $el.nextUntil('h2, h3', 'p').each((j, p) => {
          const text = $(p).text().trim();
          if (text) content.push(text);
        });
        if (heading && content.length) sections.push({ heading, content: content.join('\n') });
      });
      const intro = $('#bodyContent > div > p').first().text().trim();
      return {
        title,
        intro,
        sections,
        url: `https://${this.lang}.wikipedia.org/wiki/${encodeURIComponent(title)}`
      };
    } catch (err) { throw new Error(`getFullArticle failed: ${err.message}`); }
  }

  async getRandom() {
    try {
      const { data } = await this.client.get(`${this.api}/page/random/summary`);
      return {
        title: data.title,
        extract: data.extract || '',
        thumbnail: data.thumbnail?.source || '',
        url: data.content_urls?.desktop?.page || ''
      };
    } catch (err) { throw new Error(`getRandom failed: ${err.message}`); }
  }
}

module.exports = WikipediaScraper;
