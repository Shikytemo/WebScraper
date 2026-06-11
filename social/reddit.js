const axios = require('axios');
const cheerio = require('cheerio');

// Reddit JSON API — add .json to any Reddit URL
class RedditScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ScraperBot/1.0)'
      }
    });
  }

  _toJsonUrl(url) {
    return url.replace(/\/?$/, '.json').replace(/\.json\.json$/, '.json');
  }

  async getPost(postUrl) {
    try {
      const { data } = await this.client.get(this._toJsonUrl(postUrl));
      const post = data[0]?.data?.children?.[0]?.data || {};
      return {
        title: post.title || '',
        author: post.author || '',
        subreddit: post.subreddit || '',
        score: post.score || 0,
        url: post.url || '',
        selftext: post.selftext || '',
        created: new Date(post.created_utc * 1000).toISOString(),
        numComments: post.num_comments || 0,
        isVideo: post.is_video || false,
        thumbnail: post.thumbnail || ''
      };
    } catch (err) {
      throw new Error(`getPost failed: ${err.message}`);
    }
  }

  async getImages(postUrl) {
    try {
      const { data } = await this.client.get(this._toJsonUrl(postUrl));
      const post = data[0]?.data?.children?.[0]?.data || {};
      const images = [];
      if (post.preview?.images) {
        post.preview.images.forEach(img => {
          images.push({
            url: img.source?.url?.replace(/&amp;/g, '&') || '',
            width: img.source?.width || 0,
            height: img.source?.height || 0
          });
        });
      }
      if (post.gallery_data?.items) {
        const mediaMetadata = post.media_metadata || {};
        post.gallery_data.items.forEach(item => {
          const media = mediaMetadata[item.media_id];
          if (media?.s?.u) images.push({ url: media.s.u.replace(/&amp;/g, '&'), width: media.s.x || 0, height: media.s.y || 0 });
        });
      }
      if (post.url_overridden_by_dest?.match(/\.(jpg|jpeg|png|gif|webp)/i)) {
        images.push({ url: post.url_overridden_by_dest, width: 0, height: 0 });
      }
      return images;
    } catch (err) {
      throw new Error(`getImages failed: ${err.message}`);
    }
  }

  async getSubreddit(subreddit, sort = 'hot', limit = 25) {
    try {
      const { data } = await this.client.get(`https://www.reddit.com/r/${subreddit}/${sort}.json?limit=${limit}`);
      return (data?.data?.children || []).map(c => ({
        title: c.data.title,
        author: c.data.author,
        score: c.data.score,
        url: c.data.url,
        permalink: `https://reddit.com${c.data.permalink}`,
        isVideo: c.data.is_video,
        thumbnail: c.data.thumbnail,
        numComments: c.data.num_comments
      }));
    } catch (err) {
      throw new Error(`getSubreddit failed: ${err.message}`);
    }
  }

  async search(query, subreddit = '', sort = 'relevance') {
    try {
      const base = subreddit ? `https://www.reddit.com/r/${subreddit}` : 'https://www.reddit.com';
      const { data } = await this.client.get(`${base}/search.json?q=${encodeURIComponent(query)}&sort=${sort}&limit=25`);
      return (data?.data?.children || []).map(c => ({
        title: c.data.title,
        author: c.data.author,
        score: c.data.score,
        url: c.data.url,
        permalink: `https://reddit.com${c.data.permalink}`,
        subreddit: c.data.subreddit
      }));
    } catch (err) {
      throw new Error(`search failed: ${err.message}`);
    }
  }
}

module.exports = RedditScraper;
