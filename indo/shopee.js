const axios = require('axios');
const cheerio = require('cheerio');

// Shopee Indonesia — via Shopee API + Jina fallback
class ShopeeScraper {
  constructor() {
    this.client = axios.create({
      timeout: 20000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
        'Referer': 'https://shopee.co.id'
      }
    });
  }

  async search(query, page = 0, limit = 20) {
    try {
      const { data } = await this.client.get(
        `https://shopee.co.id/api/v4/search/search_items`,
        {
          params: {
            by: 'relevancy',
            keyword: query,
            limit,
            newest: page * limit,
            order: 'desc',
            page_type: 'search',
            scenario: 'PAGE_GLOBAL_SEARCH',
            version: 2
          },
          headers: {
            'X-Shopee-Language': 'id',
            'Referer': `https://shopee.co.id/search?keyword=${encodeURIComponent(query)}`
          }
        }
      );
      return (data?.items || []).map(item => {
        const i = item.item_basic || item;
        return {
          id: i.itemid,
          shopId: i.shopid,
          name: i.name,
          price: `Rp ${Math.floor((i.price || 0) / 100000).toLocaleString('id-ID')}`,
          priceRaw: i.price,
          rating: i.item_rating?.rating_star || 0,
          sold: i.sold || i.historical_sold || 0,
          stock: i.stock || 0,
          location: i.shop_location || '',
          image: i.image ? `https://cf.shopee.co.id/file/${i.image}_tn` : '',
          url: `https://shopee.co.id/${i.name?.replace(/\s+/g, '-')}-i.${i.shopid}.${i.itemid}`
        };
      });
    } catch (err) {
      // Fallback via Jina
      try {
        const html = await this.client.get(
          `https://r.jina.ai/https://shopee.co.id/search?keyword=${encodeURIComponent(query)}`,
          { headers: { 'X-Return-Format': 'html' } }
        );
        const $ = cheerio.load(html.data);
        const results = [];
        $('[data-sqe="item"] a, .shopee-search-item-result__item a').each((i, el) => {
          results.push({
            name: $(el).find('[class*="name"]').text().trim() || $(el).attr('title') || '',
            price: $(el).find('[class*="price"]').text().trim(),
            url: $(el).attr('href') || ''
          });
        });
        return results.filter(r => r.name);
      } catch (e) {
        throw new Error(`search failed: ${err.message}`);
      }
    }
  }

  async getProduct(shopId, itemId) {
    try {
      const { data } = await this.client.get(
        `https://shopee.co.id/api/v4/item/get?itemid=${itemId}&shopid=${shopId}`,
        { headers: { 'Referer': 'https://shopee.co.id' } }
      );
      const item = data?.item || {};
      return {
        name: item.name,
        description: item.description,
        price: `Rp ${Math.floor((item.price || 0) / 100000).toLocaleString('id-ID')}`,
        rating: item.item_rating?.rating_star || 0,
        sold: item.sold || item.historical_sold || 0,
        stock: item.stock,
        images: (item.images || []).map(img => `https://cf.shopee.co.id/file/${img}`),
        categories: item.categories?.map(c => c.display_name) || [],
        shopId, itemId
      };
    } catch (err) { throw new Error(`getProduct failed: ${err.message}`); }
  }
}

module.exports = ShopeeScraper;
