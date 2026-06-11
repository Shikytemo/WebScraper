const axios = require('axios');
const cheerio = require('cheerio');

// Zenius.net & Ruangguru — Indonesian edu platforms
class EduScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'
      }
    });
  }

  // Khan Academy public API
  async getKhanTopics(slug = 'math') {
    try {
      const { data } = await this.client.get(`https://www.khanacademy.org/api/v1/topic/${slug}/exercises`);
      return (data || []).slice(0, 20).map(e => ({
        id: e.id,
        title: e.title,
        description: e.description || '',
        url: `https://www.khanacademy.org${e.node_url || ''}`
      }));
    } catch (err) { throw new Error(`getKhanTopics failed: ${err.message}`); }
  }

  // ArXiv paper search (free, no auth)
  async searchArxiv(query, maxResults = 10, start = 0) {
    try {
      const { data } = await this.client.get(
        `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(query)}&start=${start}&max_results=${maxResults}`
      );
      const $ = cheerio.load(data, { xmlMode: true });
      const papers = [];
      $('entry').each((i, el) => {
        const $el = $(el);
        papers.push({
          id: $el.find('id').text().trim().split('/').pop(),
          title: $el.find('title').text().trim(),
          summary: $el.find('summary').text().trim(),
          authors: $el.find('author name').map((j, a) => $(a).text().trim()).get(),
          published: $el.find('published').text().trim(),
          pdfUrl: $el.find('link[type="application/pdf"]').attr('href') || '',
          url: $el.find('id').text().trim()
        });
      });
      return papers;
    } catch (err) { throw new Error(`searchArxiv failed: ${err.message}`); }
  }

  // Open Library (books) API
  async searchBooks(query, limit = 10) {
    try {
      const { data } = await this.client.get(
        `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=${limit}&fields=key,title,author_name,first_publish_year,cover_i,isbn`
      );
      return (data.docs || []).map(b => ({
        key: b.key,
        title: b.title,
        authors: b.author_name || [],
        year: b.first_publish_year,
        cover: b.cover_i ? `https://covers.openlibrary.org/b/id/${b.cover_i}-M.jpg` : '',
        isbn: b.isbn?.[0] || '',
        url: `https://openlibrary.org${b.key}`
      }));
    } catch (err) { throw new Error(`searchBooks failed: ${err.message}`); }
  }

  // Zenius public blog/article scraper
  async getZeniusBlog(page = 1) {
    try {
      const { data } = await this.client.get(`https://www.zenius.net/blog/page/${page}`);
      const $ = cheerio.load(data);
      const articles = [];
      $('article, .post-card').each((i, el) => {
        const $el = $(el);
        articles.push({
          title: $el.find('h2, h3, .entry-title').first().text().trim(),
          url: $el.find('a').first().attr('href') || '',
          thumbnail: $el.find('img').attr('src') || '',
          excerpt: $el.find('p, .excerpt').first().text().trim(),
          date: $el.find('time, .date').first().text().trim()
        });
      });
      return articles.filter(a => a.title);
    } catch (err) { throw new Error(`getZeniusBlog failed: ${err.message}`); }
  }

  // Coursera free courses (public catalog API)
  async searchCourses(query, limit = 10) {
    try {
      const { data } = await this.client.get(
        `https://api.coursera.org/api/courses.v1?q=search&query=${encodeURIComponent(query)}&limit=${limit}&includes=instructorIds,categoryIds,partnerIds&fields=name,slug,photoUrl,shortDescription`
      );
      return (data.elements || []).map(c => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        description: c.shortDescription || '',
        photo: c.photoUrl || '',
        url: `https://www.coursera.org/learn/${c.slug}`
      }));
    } catch (err) { throw new Error(`searchCourses failed: ${err.message}`); }
  }
}

module.exports = EduScraper;
