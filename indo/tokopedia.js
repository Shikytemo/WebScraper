const axios = require('axios');
const cheerio = require('cheerio');

// Tokopedia — scrape via Jina AI reader (Tokopedia blocks direct scraping)
class TokopediaScraper {
  constructor() {
    this.jina = axios.create({
      timeout: 20000,
      headers: { 'X-Return-Format': 'html', 'User-Agent': 'Mozilla/5.0 compatible' }
    });
  }

  async _jina(url) {
    const { data } = await this.jina.get(`https://r.jina.ai/${url}`);
    return data;
  }

  async search(query, page = 1) {
    try {
      const url = `https://www.tokopedia.com/search?st=product&q=${encodeURIComponent(query)}&page=${page}`;
      const html = await this._jina(url);
      const $ = cheerio.load(html);
      const products = [];
      // Tokopedia product cards
      $('[data-testid="divProductWrapper"], .css-bk6tzz, article').each((i, el) => {
        const $el = $(el);
        const link = $el.find('a').first().attr('href') || '';
        products.push({
          name: $el.find('[data-testid="spnSRPProdName"], .css-3um8ox').text().trim() || $el.find('a').first().attr('title') || '',
          price: $el.find('[data-testid="spnSRPProdPrice"], .css-o5uqvq').text().trim(),
          rating: $el.find('[data-testid="icnStarRating"]').attr('aria-label') || '',
          sold: $el.find('[data-testid="txtnumreview"]').text().trim(),
          location: $el.find('[data-testid="spnSRPProdTabName"]').text().trim(),
          image: $el.find('img').attr('src') || '',
          url: link.startsWith('http') ? link : `https://www.tokopedia.com${link}`
        });
      });
      return products.filter(p => p.name && p.url);
    } catch (err) { throw new Error(`search failed: ${err.message}`); }
  }

  async getProduct(productUrl) {
    try {
      const html = await this._jina(productUrl);
      const $ = cheerio.load(html);
      return {
        name: $('meta[property="og:title"]').attr('content') || $('h1').first().text().trim(),
        price: $('[data-testid="lblPDPDetailProductPrice"], .price').first().text().trim(),
        description: $('[data-testid="lblPDPDescriptionProdDesc"]').text().trim() || $('meta[name="description"]').attr('content') || '',
        images: [
          $('meta[property="og:image"]').attr('content') || ''
        ],
        rating: $('[data-testid="lblPDPDetailProductRatingNumber"]').text().trim(),
        sold: $('[data-testid="lblPDPDetailProductSoldCounter"]').text().trim(),
        shop: $('[data-testid="llbPDPFooterShopName"]').text().trim(),
        url: productUrl
      };
    } catch (err) { throw new Error(`getProduct failed: ${err.message}`); }
  }

  async getFlashSale() {
    try {
      const html = await this._jina('https://www.tokopedia.com/discovery/flash-sale');
      const $ = cheerio.load(html);
      const products = [];
      $('article, [data-testid="divProductWrapper"]').each((i, el) => {
        const $el = $(el);
        products.push({
          name: $el.find('a').first().attr('title') || $el.find('h3, h4').text().trim(),
          price: $el.find('[class*="price"]').first().text().trim(),
          discount: $el.find('[class*="discount"]').first().text().trim(),
          image: $el.find('img').attr('src') || '',
          url: $el.find('a').first().attr('href') || ''
        });
      });
      return products.filter(p => p.name);
    } catch (err) { throw new Error(`getFlashSale failed: ${err.message}`); }
  }
}

module.exports = TokopediaScraper;
