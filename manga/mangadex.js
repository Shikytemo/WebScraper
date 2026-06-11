const axios = require('axios');
const cheerio = require('cheerio');

// MangaDex — uses official REST API v5 (no auth for public manga)
const API = 'https://api.mangadex.org';
const CDN = 'https://uploads.mangadex.org';

class MangadexScraper {
  constructor() {
    this.client = axios.create({
      baseURL: API,
      timeout: 15000,
      headers: { 'User-Agent': 'MangadexScraper/1.0' }
    });
  }

  async search(query, limit = 20, offset = 0) {
    try {
      const { data } = await this.client.get('/manga', {
        params: { title: query, limit, offset, 'includes[]': ['cover_art', 'author'], 'order[relevance]': 'desc' }
      });
      return (data.data || []).map(m => this._parseManga(m));
    } catch (err) { throw new Error(`search failed: ${err.message}`); }
  }

  async getLatest(limit = 20, offset = 0) {
    try {
      const { data } = await this.client.get('/manga', {
        params: { limit, offset, 'includes[]': ['cover_art'], 'order[latestUploadedChapter]': 'desc' }
      });
      return (data.data || []).map(m => this._parseManga(m));
    } catch (err) { throw new Error(`getLatest failed: ${err.message}`); }
  }

  _parseManga(m) {
    const attr = m.attributes || {};
    const cover = m.relationships?.find(r => r.type === 'cover_art');
    const author = m.relationships?.find(r => r.type === 'author');
    const fileName = cover?.attributes?.fileName || '';
    return {
      id: m.id,
      title: attr.title?.en || attr.title?.ja || Object.values(attr.title || {})[0] || '',
      description: attr.description?.en || '',
      status: attr.status || '',
      year: attr.year || '',
      tags: (attr.tags || []).map(t => t.attributes?.name?.en || '').filter(Boolean),
      cover: fileName ? `${CDN}/covers/${m.id}/${fileName}.256.jpg` : '',
      author: author?.attributes?.name || ''
    };
  }

  async getDetail(mangaId) {
    try {
      const { data } = await this.client.get(`/manga/${mangaId}`, {
        params: { 'includes[]': ['cover_art', 'author', 'artist'] }
      });
      return this._parseManga(data.data);
    } catch (err) { throw new Error(`getDetail failed: ${err.message}`); }
  }

  async getChapters(mangaId, lang = 'id', limit = 100, offset = 0) {
    try {
      const { data } = await this.client.get(`/manga/${mangaId}/feed`, {
        params: { 'translatedLanguage[]': lang, limit, offset, 'order[chapter]': 'desc', 'includes[]': ['scanlation_group'] }
      });
      return (data.data || []).map(c => ({
        id: c.id,
        chapter: c.attributes?.chapter || '',
        title: c.attributes?.title || '',
        pages: c.attributes?.pages || 0,
        publishAt: c.attributes?.publishAt || '',
        lang: c.attributes?.translatedLanguage || ''
      }));
    } catch (err) { throw new Error(`getChapters failed: ${err.message}`); }
  }

  async getChapterImages(chapterId) {
    try {
      const { data } = await this.client.get(`/at-home/server/${chapterId}`);
      const base = data.baseUrl;
      const hash = data.chapter?.hash;
      const imgs = data.chapter?.data || [];
      return {
        chapterId,
        images: imgs.map(f => `${base}/data/${hash}/${f}`)
      };
    } catch (err) { throw new Error(`getChapterImages failed: ${err.message}`); }
  }
}

module.exports = MangadexScraper;
