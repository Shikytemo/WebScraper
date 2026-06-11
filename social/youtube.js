const axios = require('axios');
const cheerio = require('cheerio');

// YouTube — via Invidious public API (no API key needed)
const INVIDIOUS = 'https://invidious.io.lol'; // public instance, swap if down

class YoutubeScraper {
  constructor(invidiousInstance = INVIDIOUS) {
    this.base = invidiousInstance;
    this.client = axios.create({
      baseURL: this.base,
      timeout: 15000,
      headers: { 'User-Agent': 'Mozilla/5.0 compatible' }
    });
  }

  _extractId(url) {
    const match = url.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
    if (!match) throw new Error('Invalid YouTube URL');
    return match[1];
  }

  async getInfo(videoUrl) {
    try {
      const id = typeof videoUrl === 'string' && videoUrl.length === 11 ? videoUrl : this._extractId(videoUrl);
      const { data } = await this.client.get(`/api/v1/videos/${id}`);
      return {
        id: data.videoId,
        title: data.title,
        author: data.author,
        authorId: data.authorId,
        description: data.description,
        duration: data.lengthSeconds,
        views: data.viewCount,
        likes: data.likeCount,
        published: data.published,
        thumbnail: data.videoThumbnails?.[0]?.url || ''
      };
    } catch (err) {
      throw new Error(`getInfo failed: ${err.message}`);
    }
  }

  async getFormats(videoUrl) {
    try {
      const id = typeof videoUrl === 'string' && videoUrl.length === 11 ? videoUrl : this._extractId(videoUrl);
      const { data } = await this.client.get(`/api/v1/videos/${id}`);
      const formats = [];
      for (const f of (data.formatStreams || [])) {
        formats.push({ quality: f.qualityLabel, type: f.type, url: f.url, container: f.container || 'mp4' });
      }
      for (const f of (data.adaptiveFormats || [])) {
        if (f.type?.startsWith('audio')) {
          formats.push({ quality: f.bitrate ? `${Math.round(f.bitrate/1000)}kbps` : 'audio', type: 'audio', url: f.url, container: f.container || 'webm' });
        }
      }
      return formats;
    } catch (err) {
      throw new Error(`getFormats failed: ${err.message}`);
    }
  }

  async search(query, page = 1) {
    try {
      const { data } = await this.client.get(`/api/v1/search?q=${encodeURIComponent(query)}&page=${page}&type=video`);
      return (data || []).map(v => ({
        id: v.videoId,
        title: v.title,
        author: v.author,
        duration: v.lengthSeconds,
        views: v.viewCount,
        thumbnail: v.videoThumbnails?.[0]?.url || '',
        url: `https://www.youtube.com/watch?v=${v.videoId}`
      }));
    } catch (err) {
      throw new Error(`search failed: ${err.message}`);
    }
  }

  async getChannel(channelId) {
    try {
      const { data } = await this.client.get(`/api/v1/channels/${channelId}/videos`);
      return {
        channel: data.author,
        videos: (data.videos || []).map(v => ({
          id: v.videoId,
          title: v.title,
          duration: v.lengthSeconds,
          published: v.published,
          thumbnail: v.videoThumbnails?.[0]?.url || ''
        }))
      };
    } catch (err) {
      throw new Error(`getChannel failed: ${err.message}`);
    }
  }
}

module.exports = YoutubeScraper;
