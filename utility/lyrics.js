const axios = require('axios');
const cheerio = require('cheerio');

// Lyrics scraper via Genius (HTML scraping, no API key)
class LyricsScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://genius.com'
      }
    });
  }

  async search(query) {
    try {
      const { data } = await this.client.get(`https://genius.com/search?q=${encodeURIComponent(query)}`);
      const $ = cheerio.load(data);
      const results = [];
      $('a.mini_card').each((i, el) => {
        const $el = $(el);
        results.push({
          title: $el.find('.mini_card-title').text().trim(),
          artist: $el.find('.mini_card-subtitle').text().trim(),
          url: $el.attr('href') || '',
          thumbnail: $el.find('img').attr('src') || ''
        });
      });
      // fallback selector
      if (!results.length) {
        $('[class*="SongCard"], [class*="song_card"]').each((i, el) => {
          const $el = $(el);
          results.push({
            title: $el.find('[class*="Title"]').text().trim() || $el.find('h3').text().trim(),
            artist: $el.find('[class*="Artist"]').text().trim(),
            url: $el.find('a').first().attr('href') || '',
            thumbnail: $el.find('img').attr('src') || ''
          });
        });
      }
      return results.filter(r => r.title && r.url);
    } catch (err) {
      throw new Error(`search failed: ${err.message}`);
    }
  }

  async getLyrics(geniusUrl) {
    try {
      const { data } = await this.client.get(geniusUrl);
      const $ = cheerio.load(data);
      // Genius renders lyrics in data-lyrics-container divs
      const containers = $('[data-lyrics-container="true"]');
      if (containers.length) {
        // Replace <br> with newlines
        containers.find('br').replaceWith('\n');
        const lines = [];
        containers.each((i, el) => lines.push($(el).text()));
        return {
          lyrics: lines.join('\n').trim(),
          url: geniusUrl
        };
      }
      // fallback
      const fallback = $('.lyrics, .song_body-lyrics').text().trim();
      return { lyrics: fallback, url: geniusUrl };
    } catch (err) {
      throw new Error(`getLyrics failed: ${err.message}`);
    }
  }

  async searchAndGet(query) {
    try {
      const results = await this.search(query);
      if (!results.length) throw new Error('No results found');
      return this.getLyrics(results[0].url);
    } catch (err) {
      throw new Error(`searchAndGet failed: ${err.message}`);
    }
  }
}

module.exports = LyricsScraper;
