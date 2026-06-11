const axios = require('axios');
const cheerio = require('cheerio');

// Wattpad story scraper via Jina reader
class WattpadScraper {
  constructor() {
    this.client = axios.create({
      timeout: 20000,
      headers: { 'User-Agent': 'Mozilla/5.0 compatible' }
    });
  }

  async _jina(url) {
    const { data } = await this.client.get(`https://r.jina.ai/${url}`, {
      headers: { 'X-Return-Format': 'html' }
    });
    return data;
  }

  async search(query, page = 1) {
    try {
      const html = await this._jina(`https://www.wattpad.com/search/${encodeURIComponent(query)}?sortBy=relevance&offset=${(page-1)*10}`);
      const $ = cheerio.load(html);
      const results = [];
      $('li.story-card, .story-card-container').each((i, el) => {
        const $el = $(el);
        results.push({
          title: $el.find('.title, a.title').text().trim(),
          author: $el.find('.author, .username').text().trim(),
          cover: $el.find('img.cover, img[src*="covers"]').attr('src') || '',
          description: $el.find('.description, p.description').text().trim(),
          reads: $el.find('.reads, [class*="reads"]').text().trim(),
          votes: $el.find('.votes, [class*="votes"]').text().trim(),
          url: `https://www.wattpad.com${$el.find('a.title').attr('href') || $el.find('a').first().attr('href') || ''}`,
          tags: $el.find('.tag-items a').map((j, t) => $(t).text().trim()).get()
        });
      });
      return results.filter(r => r.title);
    } catch (err) { throw new Error(`search failed: ${err.message}`); }
  }

  async getStory(storyUrl) {
    try {
      const html = await this._jina(storyUrl);
      const $ = cheerio.load(html);
      const chapters = [];
      $('li.story-parts li, .story-toc li, ul.story-parts a').each((i, el) => {
        const $el = $(el);
        const link = $el.find('a').first();
        chapters.push({
          title: link.text().trim() || $el.text().trim(),
          url: link.attr('href') ? `https://www.wattpad.com${link.attr('href')}` : ''
        });
      });
      return {
        title: $('meta[property="og:title"]').attr('content') || $('h1').first().text().trim(),
        author: $('meta[name="author"]').attr('content') || $('.username').first().text().trim(),
        cover: $('meta[property="og:image"]').attr('content') || '',
        description: $('meta[property="og:description"]').attr('content') || '',
        tags: $('ul.tag-items a, .story-tags a').map((i, el) => $(el).text().trim()).get(),
        chapters: chapters.filter(c => c.title)
      };
    } catch (err) { throw new Error(`getStory failed: ${err.message}`); }
  }

  async getChapterContent(chapterUrl) {
    try {
      const html = await this._jina(chapterUrl);
      const $ = cheerio.load(html);
      // Wattpad chapter content is in pre or .page paragraphs
      const paragraphs = [];
      $('.page p, .panel-reading p, pre').each((i, el) => {
        const text = $(el).text().trim();
        if (text) paragraphs.push(text);
      });
      return {
        title: $('meta[property="og:title"]').attr('content') || $('h1').first().text().trim(),
        content: paragraphs.join('\n\n')
      };
    } catch (err) { throw new Error(`getChapterContent failed: ${err.message}`); }
  }
}

module.exports = WattpadScraper;
