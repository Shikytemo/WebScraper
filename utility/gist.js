const axios = require('axios');
const cheerio = require('cheerio');

// GitHub Gist — via GitHub REST API (no auth for public gists)
class GistScraper {
  constructor(token = null) {
    const headers = { 'Accept': 'application/vnd.github.v3+json', 'User-Agent': 'GistScraper/1.0' };
    if (token) headers['Authorization'] = `token ${token}`;
    this.client = axios.create({ baseURL: 'https://api.github.com', timeout: 15000, headers });
  }

  async getRaw(gistUrl) {
    try {
      // Accept: gist URL or raw URL or gist ID
      let id = gistUrl;
      if (gistUrl.includes('gist.github.com')) {
        id = gistUrl.split('/').filter(Boolean).pop();
      }
      const { data } = await this.client.get(`/gists/${id}`);
      const files = {};
      for (const [name, file] of Object.entries(data.files || {})) {
        const content = file.truncated
          ? (await axios.get(file.raw_url)).data
          : file.content;
        files[name] = { language: file.language, type: file.type, size: file.size, content };
      }
      return {
        id: data.id,
        description: data.description,
        public: data.public,
        owner: data.owner?.login || '',
        createdAt: data.created_at,
        updatedAt: data.updated_at,
        forks: data.forks_url,
        files
      };
    } catch (err) {
      throw new Error(`getRaw failed: ${err.message}`);
    }
  }

  async listGists(username, perPage = 30) {
    try {
      const { data } = await this.client.get(`/users/${username}/gists?per_page=${perPage}`);
      return data.map(g => ({
        id: g.id,
        description: g.description,
        public: g.public,
        files: Object.keys(g.files),
        createdAt: g.created_at,
        updatedAt: g.updated_at,
        url: g.html_url
      }));
    } catch (err) {
      throw new Error(`listGists failed: ${err.message}`);
    }
  }

  async getRepoRaw(owner, repo, filePath, branch = 'main') {
    try {
      const { data } = await axios.get(
        `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`,
        { timeout: 15000 }
      );
      return data;
    } catch (err) {
      // try master branch fallback
      try {
        const { data } = await axios.get(
          `https://raw.githubusercontent.com/${owner}/${repo}/master/${filePath}`,
          { timeout: 15000 }
        );
        return data;
      } catch (err2) {
        throw new Error(`getRepoRaw failed: ${err2.message}`);
      }
    }
  }
}

module.exports = GistScraper;
