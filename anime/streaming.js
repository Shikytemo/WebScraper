const axios = require('axios');
const cheerio = require('cheerio');

// Anime episode streaming source scraper — gets embed URLs for streaming
class AnimeScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'
      }
    });
  }

  // Nonton anime via Anichin.vip
  async getAnichinEpisode(episodeUrl) {
    try {
      const { data } = await this.client.get(episodeUrl);
      const $ = cheerio.load(data);
      const sources = [];
      // Mirror server buttons
      $('.server li, .mirrorlist li, .server-item').each((i, el) => {
        const $el = $(el);
        sources.push({
          server: $el.text().trim(),
          dataId: $el.attr('data-id') || $el.find('a').attr('data-id') || '',
          dataPost: $el.attr('data-post') || $el.find('a').attr('data-post') || ''
        });
      });
      return {
        title: $('h1, .entry-title').first().text().trim(),
        sources,
        iframeSrc: $('iframe[src*="embed"], iframe').first().attr('src') || ''
      };
    } catch (err) { throw new Error(`getAnichinEpisode failed: ${err.message}`); }
  }

  // 9anime-style sources via gogoanime
  async getGogoAnimeEpisode(episodeUrl) {
    try {
      const { data } = await this.client.get(episodeUrl, {
        headers: { 'Referer': 'https://gogoanime.tv/' }
      });
      const $ = cheerio.load(data);
      const sources = [];
      $('div.anime_muti_link ul li').each((i, el) => {
        const $el = $(el);
        const a = $el.find('a');
        sources.push({
          server: a.text().replace('Choose this server', '').trim(),
          type: $el.attr('class') || '',
          embedUrl: a.attr('data-video') || a.attr('href') || ''
        });
      });
      return {
        title: $('h1.entry-title').text().trim(),
        embedDefault: $('iframe').first().attr('src') || '',
        sources
      };
    } catch (err) { throw new Error(`getGogoAnimeEpisode failed: ${err.message}`); }
  }

  // Generic iframe embed extractor from any anime site
  async getEmbedSources(pageUrl, referer = '') {
    try {
      const { data } = await this.client.get(pageUrl, {
        headers: referer ? { 'Referer': referer } : {}
      });
      const $ = cheerio.load(data);
      const embeds = [];
      $('iframe').each((i, el) => {
        const src = $(el).attr('src') || $(el).attr('data-src') || '';
        if (src) embeds.push(src);
      });
      return embeds;
    } catch (err) { throw new Error(`getEmbedSources failed: ${err.message}`); }
  }

  // Kwik.si / Kwik.cx embed — extract direct mp4 from kwik embed
  async getKwikDirect(kwikUrl) {
    try {
      const { data } = await this.client.get(kwikUrl, {
        headers: {
          'Referer': 'https://animepahe.ru/',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
        }
      });
      const $ = cheerio.load(data);
      // Kwik stores the source in a script tag
      let directUrl = '';
      $('script').each((i, el) => {
        const code = $(el).html() || '';
        const match = code.match(/source=\'([^']+)\'/)
                    || code.match(/file:\s*["']([^"']+\.m3u8)["']/);
        if (match) directUrl = match[1];
      });
      const postUrl = $('form[action]').attr('action') || '';
      const token = $('input[name="_token"]').attr('value') || '';
      return { directUrl, postUrl, token, kwikUrl };
    } catch (err) { throw new Error(`getKwikDirect failed: ${err.message}`); }
  }
}

module.exports = AnimeScraper;
