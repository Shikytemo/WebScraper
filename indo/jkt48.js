const axios = require('axios');
const cheerio = require('cheerio');

// JKT48 official website scraper
class JKT48Scraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://jkt48.com'
      }
    });
  }

  async getMembers() {
    try {
      const { data } = await this.client.get('https://jkt48.com/member/list?lang=id');
      const $ = cheerio.load(data);
      const members = [];
      $('li.team-bg, .member-list li, .member li').each((i, el) => {
        const $el = $(el);
        const link = $el.find('a').first();
        members.push({
          name: $el.find('.name, h3, h4').first().text().trim() || link.attr('title') || '',
          url: link.attr('href') ? `https://jkt48.com${link.attr('href')}` : '',
          photo: $el.find('img').attr('src') || $el.find('img').attr('data-src') || '',
          team: $el.closest('[class*="team"]').attr('data-team') || ''
        });
      });
      return members.filter(m => m.name);
    } catch (err) { throw new Error(`getMembers failed: ${err.message}`); }
  }

  async getMemberProfile(slug) {
    try {
      const { data } = await this.client.get(`https://jkt48.com/member/detail/${slug}?lang=id`);
      const $ = cheerio.load(data);
      return {
        name: $('.name, h1').first().text().trim(),
        team: $('.team, .unit').first().text().trim(),
        birthday: $('dd:contains, .detail-info li:contains(Ulang Tahun)').first().text().trim(),
        photo: $('.member-photo img, .profile-image img').attr('src') || '',
        description: $('.description, .profile-desc').text().trim(),
        twitter: $('a[href*="twitter.com"]').attr('href') || '',
        instagram: $('a[href*="instagram.com"]').attr('href') || '',
        tiktok: $('a[href*="tiktok.com"]').attr('href') || ''
      };
    } catch (err) { throw new Error(`getMemberProfile failed: ${err.message}`); }
  }

  async getNews(page = 1) {
    try {
      const { data } = await this.client.get(`https://jkt48.com/news/list?lang=id&page=${page}`);
      const $ = cheerio.load(data);
      const news = [];
      $('article, .news-item, li.news').each((i, el) => {
        const $el = $(el);
        const link = $el.find('a').first();
        news.push({
          title: $el.find('h2, h3, .title').first().text().trim(),
          url: link.attr('href') ? `https://jkt48.com${link.attr('href')}` : '',
          date: $el.find('time, .date').first().text().trim(),
          thumbnail: $el.find('img').attr('src') || ''
        });
      });
      return news.filter(n => n.title);
    } catch (err) { throw new Error(`getNews failed: ${err.message}`); }
  }

  async getSchedule() {
    try {
      const { data } = await this.client.get('https://jkt48.com/theater/list?lang=id');
      const $ = cheerio.load(data);
      const schedules = [];
      $('article, .schedule-item, .theater-item').each((i, el) => {
        const $el = $(el);
        schedules.push({
          title: $el.find('h3, h4, .title').first().text().trim(),
          date: $el.find('time, .date').first().text().trim(),
          type: $el.find('.type, .label').first().text().trim(),
          ticketUrl: $el.find('a[href*="ticket"]').attr('href') || ''
        });
      });
      return schedules.filter(s => s.title);
    } catch (err) { throw new Error(`getSchedule failed: ${err.message}`); }
  }
}

module.exports = JKT48Scraper;
