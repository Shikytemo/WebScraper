const axios = require('axios');
const cheerio = require('cheerio');

// Kakalot (kakalot.com) — manga/manhwa reader, Madara/custom theme
class KakalotScraper {
  constructor(baseUrl = 'https://ww6.mangakakalot.tv') {
    this.base = baseUrl;
    this.client = axios.create({
      baseURL: this.base,
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': this.base
      }
    });
  }

  async getHome(type = 'hot') {
    try {
      // type: hot | new | completed
      const { data } = await this.client.get(`/manga-list?type=${type}&category=all&state=all&page=1`);
      const $ = cheerio.load(data);
      const results = [];
      $('.list-truyen-item-wrap, .content-genres-item').each((i, el) => {
        const $el = $(el);
        const link = $el.find('a').first();
        results.push({
          title: link.attr('title') || link.text().trim(),
          url: link.attr('href') || '',
          cover: $el.find('img').attr('src') || '',
          views: $el.find('.aye_icon, .item-time').text().trim(),
          chapter: $el.find('.list-story-item-wrap-chapter a, .chapter').first().text().trim()
        });
      });
      return results.filter(r => r.title);
    } catch (err) { throw new Error(`getHome failed: ${err.message}`); }
  }

  async search(query) {
    try {
      const { data } = await this.client.get(`/search/story/${encodeURIComponent(query.replace(/\s+/g, '_'))}`);
      const $ = cheerio.load(data);
      const results = [];
      $('.daily-update-item, .list-story-item').each((i, el) => {
        const $el = $(el);
        const link = $el.find('a').first();
        results.push({
          title: link.attr('title') || link.text().trim(),
          url: link.attr('href') || '',
          cover: $el.find('img').attr('src') || '',
          author: $el.find('.item-author').text().trim(),
          chapter: $el.find('.item-chapter a').first().text().trim()
        });
      });
      return results.filter(r => r.title);
    } catch (err) { throw new Error(`search failed: ${err.message}`); }
  }

  async getDetail(mangaUrl) {
    try {
      const { data } = await this.client.get(mangaUrl.replace(this.base, ''));
      const $ = cheerio.load(data);
      const chapters = [];
      $('.chapter-list .row, .row-content-chapter li').each((i, el) => {
        const $li = $(el);
        const link = $li.find('a').first();
        chapters.push({
          title: link.text().trim(),
          url: link.attr('href') || '',
          date: $li.find('.chapter-time').text().trim() || $li.find('span').last().text().trim()
        });
      });
      return {
        title: $('.manga-info-text h1, .story-info-right h1').first().text().trim(),
        cover: $('.manga-info-pic img, .story-info-left img').attr('src') || '',
        author: $('.manga-info-text li:contains(Author) a, .table-label:contains(Author)').parent().find('a').text().trim(),
        status: $('.manga-info-text li:contains(Status), .table-label:contains(Status)').parent().find('td').last().text().trim(),
        genres: $('.manga-info-text li:contains(Genres) a, .table-value a[href*="genre"]').map((i, el) => $(el).text().trim()).get(),
        synopsis: $('#panel-story-info-description, .panel-story-info-description').text().replace(/Description\s*:?/i, '').trim(),
        chapters
      };
    } catch (err) { throw new Error(`getDetail failed: ${err.message}`); }
  }

  async getChapter(chapterUrl) {
    try {
      const { data } = await this.client.get(chapterUrl.replace(this.base, ''));
      const $ = cheerio.load(data);
      const images = [];
      $('.container-chapter-reader img, .vung-doc img').each((i, el) => {
        const src = $(el).attr('src') || $(el).attr('data-src') || '';
        if (src && !src.includes('data:image')) images.push(src);
      });
      return { title: $('.breadcrumb li').last().text().trim(), images };
    } catch (err) { throw new Error(`getChapter failed: ${err.message}`); }
  }
}

module.exports = KakalotScraper;
