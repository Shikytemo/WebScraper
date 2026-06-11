const axios = require('axios');
const cheerio = require('cheerio');

// Soundcloud — scrape via HTML + oEmbed API (no auth needed for public tracks)
class SoundcloudScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'
      }
    });
  }

  async getTrackInfo(trackUrl) {
    try {
      // oEmbed gives basic info without auth
      const { data } = await this.client.get(
        `https://soundcloud.com/oembed?url=${encodeURIComponent(trackUrl)}&format=json`
      );
      return {
        title: data.title || '',
        author: data.author_name || '',
        authorUrl: data.author_url || '',
        thumbnail: data.thumbnail_url || '',
        html: data.html || '',
        url: trackUrl
      };
    } catch (err) { throw new Error(`getTrackInfo failed: ${err.message}`); }
  }

  async getUserTracks(username) {
    try {
      // Jina reader to bypass potential CF
      const { data } = await this.client.get(
        `https://r.jina.ai/https://soundcloud.com/${username}`,
        { headers: { 'X-Return-Format': 'html' } }
      );
      const $ = cheerio.load(data);
      const tracks = [];
      $('a[href*="/"]').each((i, el) => {
        const href = $(el).attr('href') || '';
        const title = $(el).text().trim();
        // Filter out non-track links
        if (href.startsWith(`/${username}/`) && !href.includes('/sets/') && title) {
          tracks.push({
            title,
            url: `https://soundcloud.com${href}`,
            slug: href.split('/').pop()
          });
        }
      });
      return [...new Map(tracks.map(t => [t.url, t])).values()].slice(0, 50);
    } catch (err) { throw new Error(`getUserTracks failed: ${err.message}`); }
  }

  async search(query) {
    try {
      // SoundCloud search via Jina reader
      const { data } = await this.client.get(
        `https://r.jina.ai/https://soundcloud.com/search?q=${encodeURIComponent(query)}`,
        { headers: { 'X-Return-Format': 'html' } }
      );
      const $ = cheerio.load(data);
      const results = [];
      $('h2 a[href], .soundTitle__title a').each((i, el) => {
        const href = $(el).attr('href') || '';
        const title = $(el).text().trim();
        if (href && title && !results.find(r => r.url.includes(href))) {
          results.push({
            title,
            url: href.startsWith('http') ? href : `https://soundcloud.com${href}`
          });
        }
      });
      return results.slice(0, 20);
    } catch (err) { throw new Error(`search failed: ${err.message}`); }
  }
}

module.exports = SoundcloudScraper;
