const axios = require('axios');
const cheerio = require('cheerio');

// Twitter/X — via vxtwitter.com public API (no auth needed)
class TwitterScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: { 'User-Agent': 'Mozilla/5.0 compatible' }
    });
  }

  _extractId(tweetUrl) {
    const match = tweetUrl.match(/status\/(\d+)/);
    if (!match) throw new Error('Invalid tweet URL');
    return match[1];
  }

  async getMedia(tweetUrl) {
    try {
      const id = this._extractId(tweetUrl);
      const { data } = await this.client.get(`https://api.vxtwitter.com/Twitter/status/${id}`);
      const mediaUrls = (data.media_extended || []).map(m => ({
        type: m.type,
        url: m.url,
        thumbnail: m.thumbnail_url || ''
      }));
      return {
        id,
        text: data.text || '',
        author: data.user_name || '',
        authorHandle: data.user_screen_name || '',
        date: data.date || '',
        likes: data.likes || 0,
        retweets: data.retweets || 0,
        media: mediaUrls,
        hasMedia: mediaUrls.length > 0
      };
    } catch (err) {
      throw new Error(`getMedia failed: ${err.message}`);
    }
  }

  async getTweet(tweetUrl) {
    return this.getMedia(tweetUrl);
  }
}

module.exports = TwitterScraper;
