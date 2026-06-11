const axios = require('axios');
const cheerio = require('cheerio');

// Facebook Video Downloader — via getfvid.com form POST
class FacebookScraper {
  constructor() {
    this.client = axios.create({
      timeout: 20000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://getfvid.com'
      }
    });
  }

  async getVideo(fbUrl) {
    try {
      // Step 1: get token from getfvid homepage
      const { data: homePage } = await this.client.get('https://getfvid.com/');
      const $home = cheerio.load(homePage);
      const token = $home('input[name="_token"]').attr('value') || '';

      if (!token) throw new Error('Failed to get form token');

      // Step 2: POST the FB URL
      const formData = new URLSearchParams({ _token: token, url: fbUrl });
      const { data } = await this.client.post('https://getfvid.com/', formData.toString(), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });

      const $ = cheerio.load(data);
      const results = [];

      // Extract download links
      $('a.btn[href], a[download][href]').each((i, el) => {
        const href = $(el).attr('href') || '';
        const text = $(el).text().trim().toLowerCase();
        if (href && (href.includes('.mp4') || href.includes('fbcdn') || href.includes('facebook'))) {
          results.push({
            quality: text.includes('hd') ? 'HD' : text.includes('sd') ? 'SD' : 'Unknown',
            url: href
          });
        }
      });

      const thumbnail = $('meta[property="og:image"]').attr('content') ||
                        $('img.thumbnail, img.preview').attr('src') || '';
      const title = $('meta[property="og:title"]').attr('content') || 
                    $('h2, h3').first().text().trim() || 'Facebook Video';

      return { title, thumbnail, downloads: results, url: fbUrl };
    } catch (err) {
      throw new Error(`getVideo failed: ${err.message}`);
    }
  }

  // Alternative: use fdown.net
  async getVideoAlt(fbUrl) {
    try {
      const { data: page } = await this.client.get('https://fdown.net/');
      const $p = cheerio.load(page);
      const token = $p('input[name="_token"]').attr('value') || '';

      const form = new URLSearchParams({ _token: token, URLz: fbUrl });
      const { data } = await this.client.post('https://fdown.net/download.php', form.toString(), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });

      const $ = cheerio.load(data);
      const results = [];
      $('a[href*="fbcdn"], a[href*=".mp4"]').each((i, el) => {
        const href = $(el).attr('href') || '';
        const text = $(el).text().trim();
        if (href) results.push({ quality: text || 'Video', url: href });
      });
      return { downloads: results, url: fbUrl };
    } catch (err) {
      throw new Error(`getVideoAlt failed: ${err.message}`);
    }
  }
}

module.exports = FacebookScraper;
