const axios = require('axios');

// MangaDex API v5 — official REST API (no auth for public data)
const API = 'https://api.mangadex.org';
const CDN = 'https://uploads.mangadex.org';

class MangaDexScraper {
  constructor() {
    this.client = axios.create({
      baseURL: API,
      timeout: 15000,
      headers: { 'User-Agent': 'MangaDexScraper/1.0 (Node.js)' }
    });
  }

  async search(query, limit = 20, offset = 0) {
    try {
      const { data } = await this.client.get('/manga', {
        params: {
          title: query,
          limit,
          offset,
          'order[relevance]': 'desc',
          'includes[]': ['cover_art', 'author', 'artist'],
          availableTranslatedLanguage: ['id', 'en']
        }
      });
      return (data.data || []).map(m => this._formatManga(m));
    } catch (err) { throw new Error(`search failed: ${err.message}`); }
  }

  async getLatest(limit = 20, offset = 0) {
    try {
      const { data } = await this.client.get('/manga', {
        params: {
          limit,
          offset,
          'order[latestUploadedChapter]': 'desc',
          'includes[]': ['cover_art'],
          availableTranslatedLanguage: ['id', 'en']
        }
      });
      return (data.data || []).map(m => this._formatManga(m));
    } catch (err) { throw new Error(`getLatest failed: ${err.message}`); }
  }

  async getDetail(mangaId) {
    try {
      const { data } = await this.client.get(`/manga/${mangaId}`, {
        params: { 'includes[]': ['cover_art', 'author', 'artist', 'tag'] }
      });
      return this._formatManga(data.data);
    } catch (err) { throw new Error(`getDetail failed: ${err.message}`); }
  }

  async getChapters(mangaId, lang = 'id', limit = 100, offset = 0) {
    try {
      const { data } = await this.client.get(`/manga/${mangaId}/feed`, {
        params: {
          limit,
          offset,
          translatedLanguage: [lang],
          'order[chapter]': 'desc',
          'includes[]': ['scanlation_group']
        }
      });
      return (data.data || []).map(c => ({
        id: c.id,
        chapter: c.attributes.chapter,
        title: c.attributes.title || `Chapter ${c.attributes.chapter}`,
        lang: c.attributes.translatedLanguage,
        pages: c.attributes.pages,
        publishAt: c.attributes.publishAt,
        group: c.relationships?.find(r => r.type === 'scanlation_group')?.attributes?.name || ''
      }));
    } catch (err) { throw new Error(`getChapters failed: ${err.message}`); }
  }

  async getChapterImages(chapterId) {
    try {
      const { data } = await this.client.get(`/at-home/server/${chapterId}`);
      const base = data.baseUrl;
      const hash = data.chapter.hash;
      const pages = data.chapter.data; // high quality
      const pagesSaver = data.chapter.dataSaver; // compressed
      return {
        chapterId,
        hash,
        images: pages.map(p => `${base}/data/${hash}/${p}`),
        imagesSaver: pagesSaver.map(p => `${base}/data-saver/${hash}/${p}`)
      };
    } catch (err) { throw new Error(`getChapterImages failed: ${err.message}`); }
  }

  _formatManga(m) {
    const attrs = m.attributes || {};
    const coverRel = m.relationships?.find(r => r.type === 'cover_art');
    const authorRel = m.relationships?.find(r => r.type === 'author');
    const coverFile = coverRel?.attributes?.fileName;
    return {
      id: m.id,
      title: attrs.title?.en || attrs.title?.id || Object.values(attrs.title || {})[0] || '',
      cover: coverFile ? `${CDN}/covers/${m.id}/${coverFile}.512.jpg` : '',
      status: attrs.status,
      year: attrs.year,
      rating: attrs.contentRating,
      description: attrs.description?.en || attrs.description?.id || '',
      genres: (attrs.tags || []).map(t => t.attributes?.name?.en || '').filter(Boolean),
      author: authorRel?.attributes?.name || '',
      lastChapter: attrs.lastChapter
    };
  }
}

module.exports = MangaDexScraper;
