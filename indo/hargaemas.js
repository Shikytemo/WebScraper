const axios = require('axios');
const cheerio = require('cheerio');

// Harga emas & perak — Antam + Pegadaian real-time price scraper
class HargaEmasScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36'
      }
    });
  }

  // Harga emas Antam hari ini
  async getAntam() {
    try {
      const { data } = await this.client.get('https://logammulia.com/id/harga-emas-hari-ini');
      const $ = cheerio.load(data);
      const prices = [];
      $('table tbody tr').each((i, el) => {
        const cols = $(el).find('td');
        const berat = cols.eq(0).text().trim();
        const hargaBeli = cols.eq(1).text().trim();
        const hargaBuyback = cols.eq(2).text().trim();
        if (berat) prices.push({ berat, hargaBeli, hargaBuyback });
      });
      const lastUpdate = $('p:contains(Harga), .price-date, .last-updated').first().text().trim();
      return { source: 'Antam (logammulia.com)', prices, lastUpdate };
    } catch (err) {
      // Fallback via Jina
      try {
        const { data } = await this.client.get('https://r.jina.ai/https://logammulia.com/id/harga-emas-hari-ini', {
          headers: { 'X-Return-Format': 'html' }
        });
        const $ = cheerio.load(data);
        const prices = [];
        $('table tbody tr').each((i, el) => {
          const cols = $(el).find('td');
          if (cols.eq(0).text().trim()) {
            prices.push({
              berat: cols.eq(0).text().trim(),
              hargaBeli: cols.eq(1).text().trim(),
              hargaBuyback: cols.eq(2).text().trim()
            });
          }
        });
        return { source: 'Antam (via Jina)', prices };
      } catch (e) {
        throw new Error(`getAntam failed: ${err.message}`);
      }
    }
  }

  // Harga emas Pegadaian
  async getPegadaian() {
    try {
      const { data } = await this.client.get('https://www.pegadaian.co.id/produk/tabungan-emas');
      const $ = cheerio.load(data);
      const hargaBeli = $('*:contains(Harga Beli)').first().next().text().trim()
                      || $('[class*="price"]').first().text().trim();
      const hargaJual = $('*:contains(Harga Jual)').first().next().text().trim();
      return { source: 'Pegadaian', hargaBeli, hargaJual };
    } catch (err) {
      throw new Error(`getPegadaian failed: ${err.message}`);
    }
  }

  // Spot price emas & perak internasional via metals-api alternative
  async getSpotPrice(metal = 'XAU', currency = 'IDR') {
    try {
      // metalpriceapi.com free tier
      const { data } = await this.client.get(
        `https://api.metalpriceapi.com/v1/latest?api_key=demo&base=XAU&currencies=IDR,USD`
      );
      if (data.success !== false) return data;
      // Fallback: frankfurter doesn't have metals, use metals.live API
      const { data: data2 } = await this.client.get('https://api.metals.live/v1/spot');
      return data2;
    } catch (err) { throw new Error(`getSpotPrice failed: ${err.message}`); }
  }

  // Harga BBM (Pertamina, Shell, Vivo)
  async getHargaBBM() {
    try {
      const { data } = await this.client.get(
        'https://r.jina.ai/https://www.pertamina.com/id/news-room/announcement/harga-bbm',
        { headers: { 'X-Return-Format': 'html' } }
      );
      const $ = cheerio.load(data);
      const bbm = [];
      $('table tbody tr').each((i, el) => {
        const cols = $(el).find('td');
        const jenis = cols.eq(0).text().trim();
        const harga = cols.eq(1).text().trim();
        if (jenis && harga) bbm.push({ jenis, harga });
      });
      return { source: 'Pertamina', bbm };
    } catch (err) { throw new Error(`getHargaBBM failed: ${err.message}`); }
  }
}

module.exports = HargaEmasScraper;
