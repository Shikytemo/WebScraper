const axios = require('axios');

// AniList — GraphQL API (no auth for public data)
const ANILIST_API = 'https://graphql.anilist.co';

class AnilistScraper {
  constructor() {
    this.client = axios.create({
      baseURL: ANILIST_API,
      timeout: 15000,
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }
    });
  }

  async _query(query, variables = {}) {
    const { data } = await this.client.post('', { query, variables });
    if (data.errors) throw new Error(data.errors[0].message);
    return data.data;
  }

  async search(query, type = 'ANIME', page = 1, perPage = 20) {
    try {
      const q = `
        query ($search: String, $type: MediaType, $page: Int, $perPage: Int) {
          Page(page: $page, perPage: $perPage) {
            media(search: $search, type: $type) {
              id title { romaji english native } coverImage { large } genres
              averageScore status episodes chapters format
              description(asHtml: false)
            }
          }
        }`;
      const data = await this._query(q, { search: query, type, page, perPage });
      return data.Page.media.map(m => ({
        id: m.id,
        title: m.title.english || m.title.romaji || m.title.native,
        titleRomaji: m.title.romaji,
        cover: m.coverImage?.large || '',
        genres: m.genres || [],
        score: m.averageScore,
        status: m.status,
        episodes: m.episodes,
        chapters: m.chapters,
        format: m.format,
        description: m.description || ''
      }));
    } catch (err) { throw new Error(`search failed: ${err.message}`); }
  }

  async getAnime(id) {
    try {
      const q = `
        query ($id: Int) {
          Media(id: $id, type: ANIME) {
            id title { romaji english native } coverImage { large extraLarge }
            bannerImage genres tags { name } averageScore meanScore popularity
            status episodes duration season seasonYear format source
            description(asHtml: false)
            studios { nodes { name isAnimationStudio } }
            characters(sort: ROLE, perPage: 10) {
              nodes { id name { full } image { large } }
            }
            streamingEpisodes { title thumbnail url site }
          }
        }`;
      const data = await this._query(q, { id });
      return data.Media;
    } catch (err) { throw new Error(`getAnime failed: ${err.message}`); }
  }

  async getManga(id) {
    try {
      const q = `
        query ($id: Int) {
          Media(id: $id, type: MANGA) {
            id title { romaji english native } coverImage { large extraLarge }
            genres tags { name } averageScore status chapters volumes format source
            description(asHtml: false)
            characters(sort: ROLE, perPage: 10) {
              nodes { id name { full } image { large } }
            }
          }
        }`;
      const data = await this._query(q, { id });
      return data.Media;
    } catch (err) { throw new Error(`getManga failed: ${err.message}`); }
  }

  async getTrending(type = 'ANIME', page = 1, perPage = 20) {
    try {
      const q = `
        query ($type: MediaType, $page: Int, $perPage: Int) {
          Page(page: $page, perPage: $perPage) {
            media(type: $type, sort: TRENDING_DESC) {
              id title { romaji english } coverImage { large }
              averageScore status episodes format genres
            }
          }
        }`;
      const data = await this._query(q, { type, page, perPage });
      return data.Page.media.map(m => ({
        id: m.id,
        title: m.title.english || m.title.romaji,
        cover: m.coverImage?.large || '',
        score: m.averageScore,
        status: m.status,
        episodes: m.episodes,
        format: m.format,
        genres: m.genres
      }));
    } catch (err) { throw new Error(`getTrending failed: ${err.message}`); }
  }

  async getSchedule(page = 1, perPage = 50) {
    try {
      const now = Math.floor(Date.now() / 1000);
      const weekLater = now + 7 * 24 * 3600;
      const q = `
        query ($page: Int, $perPage: Int, $start: Int, $end: Int) {
          Page(page: $page, perPage: $perPage) {
            airingSchedules(airingAt_greater: $start, airingAt_lesser: $end, sort: TIME) {
              airingAt episode
              media { id title { romaji english } coverImage { large } }
            }
          }
        }`;
      const data = await this._query(q, { page, perPage, start: now, end: weekLater });
      return data.Page.airingSchedules.map(s => ({
        airingAt: new Date(s.airingAt * 1000).toISOString(),
        episode: s.episode,
        id: s.media.id,
        title: s.media.title.english || s.media.title.romaji,
        cover: s.media.coverImage?.large || ''
      }));
    } catch (err) { throw new Error(`getSchedule failed: ${err.message}`); }
  }
}

module.exports = AnilistScraper;
