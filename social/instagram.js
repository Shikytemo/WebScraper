const axios = require('axios');
const cheerio = require('cheerio');

// Instagram Downloader — via Snapinsta form POST + direct CDN extraction
class InstagramScraper {
  constructor() {
    this.client = axios.create({
      timeout: 20000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'
      }
    });
  }

  // Get media via Snapinsta.app
  async getMedia(instagramUrl) {
    try {
      // Step 1: fetch homepage to get token
      const { data: homePage } = await this.client.get('https://snapinsta.app/', {
        headers: { 'Referer': 'https://snapinsta.app/' }
      });
      const $h = cheerio.load(homePage);
      const token = $h('input[name="_token"]').attr('value') || '';

      if (!token) throw new Error('Failed to get form token from Snapinsta');

      // Step 2: POST the Instagram URL
      const form = new URLSearchParams({ _token: token, url: instagramUrl });
      const { data } = await this.client.post('https://snapinsta.app/action.php', form.toString(), {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Referer': 'https://snapinsta.app/',
          'X-Requested-With': 'XMLHttpRequest'
        }
      });

      const $ = cheerio.load(typeof data === 'string' ? data : JSON.stringify(data));
      const results = [];

      $('a.abutton, a[download], a[href*="cdn"]').each((i, el) => {
        const href = $(el).attr('href') || '';
        if (href && !href.includes('snapinsta') && !href.startsWith('#')) {
          results.push({
            url: href,
            type: href.includes('.mp4') ? 'video' : 'image',
            quality: $(el).text().trim() || 'Download'
          });
        }
      });

      return {
        url: instagramUrl,
        media: results,
        hasMedia: results.length > 0
      };
    } catch (err) {
      // Fallback: Igram.world
      return this.getMediaAlt(instagramUrl);
    }
  }

  // Alternative via igram.world
  async getMediaAlt(instagramUrl) {
    try {
      const { data: homePage } = await this.client.get('https://igram.world/');
      const $h = cheerio.load(homePage);
      const token = $h('meta[name="csrf-token"]').attr('content') ||
                    $h('input[name="_token"]').attr('value') || '';

      const form = new URLSearchParams({ url: instagramUrl });
      const { data } = await this.client.post('https://igram.world/api/convert', form.toString(), {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'X-Requested-With': 'XMLHttpRequest',
          'Referer': 'https://igram.world/',
          ...(token ? { 'X-CSRF-TOKEN': token } : {})
        }
      });

      if (data?.url || data?.media) {
        const media = Array.isArray(data.media) ? data.media : [{ url: data.url, type: 'unknown' }];
        return { url: instagramUrl, media, hasMedia: true };
      }
      return { url: instagramUrl, media: [], hasMedia: false };
    } catch (err) {
      throw new Error(`getMedia failed: ${err.message}`);
    }
  }

  // Scrape post metadata via Googlebot UA (public posts only)
  async getPostMeta(instagramUrl) {
    try {
      const { data } = await this.client.get(instagramUrl, {
        headers: {
          'User-Agent': 'Googlebot/2.1 (+http://www.google.com/bot.html)',
          'Accept': 'text/html'
        }
      });
      const $ = cheerio.load(data);
      const ogImage = $('meta[property="og:image"]').attr('content') || '';
      const ogVideo = $('meta[property="og:video"]').attr('content') ||
                      $('meta[property="og:video:url"]').attr('content') || '';
      const title = $('meta[property="og:title"]').attr('content') || '';
      const desc = $('meta[property="og:description"]').attr('content') || '';

      return {
        title, description: desc,
        image: ogImage,
        video: ogVideo,
        url: instagramUrl
      };
    } catch (err) {
      throw new Error(`getPostMeta failed: ${err.message}`);
    }
  }
}

module.exports = InstagramScraper;
