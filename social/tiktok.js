const axios = require('axios');
const cheerio = require('cheerio');

// TikTok Downloader — via TikWM API (no auth needed)
const TIKWM_API = 'https://www.tikwm.com/api/';

class TiktokScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://www.tikwm.com/'
      }
    });
  }

  // Get video info + download URL (no watermark)
  async getVideo(tiktokUrl) {
    try {
      const { data } = await this.client.post(TIKWM_API, new URLSearchParams({
        url: tiktokUrl,
        hd: '1'
      }), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });

      if (data.code !== 0) throw new Error(data.msg || 'Failed to fetch video');

      const d = data.data;
      return {
        id: d.id,
        title: d.title || '',
        cover: d.cover || d.origin_cover || '',
        author: {
          id: d.author?.id || '',
          nickname: d.author?.nickname || '',
          avatar: d.author?.avatar || ''
        },
        music: d.music || '',
        musicTitle: d.music_info?.title || '',
        play: d.play || '',         // no watermark
        hdPlay: d.hdplay || '',     // HD no watermark
        wmPlay: d.wmplay || '',     // with watermark
        duration: d.duration || 0,
        // Photo slides (TikTok carousel)
        images: d.images || []
      };
    } catch (err) {
      throw new Error(`getVideo failed: ${err.message}`);
    }
  }

  // Get user profile
  async getUser(username) {
    try {
      const { data } = await this.client.get(
        `https://r.jina.ai/https://www.tiktok.com/@${username}`,
        { headers: { 'X-Return-Format': 'html' } }
      );
      const $ = cheerio.load(data);
      return {
        username,
        displayName: $('meta[property="og:title"]').attr('content') || '',
        description: $('meta[name="description"]').attr('content') || '',
        avatar: $('meta[property="og:image"]').attr('content') || '',
        url: `https://www.tiktok.com/@${username}`
      };
    } catch (err) {
      throw new Error(`getUser failed: ${err.message}`);
    }
  }

  // Search TikTok videos
  async search(query, cursor = 0) {
    try {
      const { data } = await this.client.post(`${TIKWM_API}feed/search`, new URLSearchParams({
        keywords: query,
        cursor: cursor.toString(),
        count: '20',
        web: '1'
      }), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });

      if (data.code !== 0) throw new Error(data.msg || 'Search failed');
      return (data.data?.videos || []).map(v => ({
        id: v.id,
        title: v.title || '',
        cover: v.cover || '',
        author: v.author?.nickname || '',
        play: v.play || '',
        duration: v.duration || 0
      }));
    } catch (err) {
      throw new Error(`search failed: ${err.message}`);
    }
  }
}

module.exports = TiktokScraper;
