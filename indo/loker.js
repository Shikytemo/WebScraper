const axios = require('axios');
const cheerio = require('cheerio');

// LokerIndo.com + Glints + Kalibrr — Indonesian job listing scrapers
class LokerScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'
      }
    });
    this.jinaClient = axios.create({
      timeout: 20000,
      headers: { 'X-Return-Format': 'html', 'User-Agent': 'Mozilla/5.0 compatible' }
    });
  }

  // LokerIndo.com via Jina reader
  async getLokerIndo(keyword = '', location = '', page = 1) {
    try {
      let url = `https://www.lokerindo.com/lowongan-kerja?q=${encodeURIComponent(keyword)}&page=${page}`;
      if (location) url += `&l=${encodeURIComponent(location)}`;
      const { data } = await this.jinaClient.get(`https://r.jina.ai/${url}`);
      const $ = cheerio.load(data);
      const jobs = [];
      $('article, .job-item, .loker-item').each((i, el) => {
        const $el = $(el);
        jobs.push({
          title: $el.find('h2, h3, .job-title').first().text().trim(),
          company: $el.find('.company, .company-name').first().text().trim(),
          location: $el.find('.location, .city').first().text().trim(),
          salary: $el.find('.salary, .gaji').first().text().trim(),
          date: $el.find('time, .date, .posted').first().text().trim(),
          url: $el.find('a').first().attr('href') || ''
        });
      });
      return jobs.filter(j => j.title);
    } catch (err) { throw new Error(`getLokerIndo failed: ${err.message}`); }
  }

  // Glints public job API
  async getGlints(keyword = '', city = 'Jakarta', page = 0) {
    try {
      const { data } = await this.client.post('https://glints.com/api/graphql', {
        query: `{
          searchJobs(data: {
            keyword: "${keyword}",
            locationName: "${city}",
            offset: ${page * 20},
            limit: 20
          }) {
            data {
              id title 
              company { name logo }
              citySubDivisionName countryCode
              salaryEstimate { min max currency }
              workArrangement
              createdAt
            }
          }
        }`
      }, {
        headers: { 'Content-Type': 'application/json' }
      });
      const jobs = data?.data?.searchJobs?.data || [];
      return jobs.map(j => ({
        id: j.id,
        title: j.title,
        company: j.company?.name || '',
        logo: j.company?.logo || '',
        city: j.citySubDivisionName || '',
        country: j.countryCode || '',
        salaryMin: j.salaryEstimate?.min || 0,
        salaryMax: j.salaryEstimate?.max || 0,
        currency: j.salaryEstimate?.currency || 'IDR',
        workType: j.workArrangement || '',
        date: j.createdAt,
        url: `https://glints.com/id/opportunities/jobs/${j.id}`
      }));
    } catch (err) { throw new Error(`getGlints failed: ${err.message}`); }
  }

  // Jobstreet Indonesia via Jina
  async getJobstreet(keyword, location = 'Jakarta') {
    try {
      const url = `https://www.jobstreet.co.id/id/job-search/${encodeURIComponent(keyword)}-jobs-in-${encodeURIComponent(location)}`;
      const { data } = await this.jinaClient.get(`https://r.jina.ai/${url}`);
      const $ = cheerio.load(data);
      const jobs = [];
      $('article, [data-automation="job-card"]').each((i, el) => {
        const $el = $(el);
        jobs.push({
          title: $el.find('h1, h2, h3, [data-automation="job-title"]').first().text().trim(),
          company: $el.find('[data-automation="job-company-name"], .company').first().text().trim(),
          location: $el.find('[data-automation="job-location"], .location').first().text().trim(),
          salary: $el.find('[data-automation="job-salary"]').first().text().trim(),
          url: $el.find('a').first().attr('href') || ''
        });
      });
      return jobs.filter(j => j.title);
    } catch (err) { throw new Error(`getJobstreet failed: ${err.message}`); }
  }
}

module.exports = LokerScraper;
