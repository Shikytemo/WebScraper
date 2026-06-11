const axios = require('axios');
const cheerio = require('cheerio');

// Currency & Exchange Rate — via open APIs (no key needed)
class CurrencyScraper {
  constructor() {
    this.client = axios.create({ timeout: 10000, headers: { 'User-Agent': 'CurrencyScraper/1.0' } });
  }

  // Get latest rates (base: USD by default)
  async getRates(base = 'USD') {
    try {
      const { data } = await this.client.get(`https://open.er-api.com/v6/latest/${base}`);
      return {
        base: data.base_code,
        time: data.time_last_update_utc,
        rates: data.rates
      };
    } catch (err) {
      // Fallback: Frankfurter API
      try {
        const { data } = await this.client.get(`https://api.frankfurter.app/latest?from=${base}`);
        return { base: data.base, time: data.date, rates: data.rates };
      } catch (e) {
        throw new Error(`getRates failed: ${err.message}`);
      }
    }
  }

  // Convert amount from one currency to another
  async convert(amount, from, to) {
    try {
      const { data } = await this.client.get(
        `https://api.frankfurter.app/latest?from=${from}&to=${to}`
      );
      const rate = data.rates[to];
      if (!rate) throw new Error(`Rate not found for ${to}`);
      return {
        amount, from, to,
        rate,
        result: amount * rate,
        time: data.date
      };
    } catch (err) { throw new Error(`convert failed: ${err.message}`); }
  }

  // Get IDR rate from Bank Indonesia (BI)
  async getBIRate() {
    try {
      const { data } = await this.client.get(
        'https://www.bi.go.id/biwebservice/wskursbi.asmx/getSubKursLokal3?startdate=&enddate='
      );
      const $ = cheerio.load(data, { xmlMode: true });
      const rates = [];
      $('Table').each((i, el) => {
        rates.push({
          currency: $(el).find('kode_valas').text().trim(),
          buy: $(el).find('kurs_beli').text().trim(),
          sell: $(el).find('kurs_jual').text().trim(),
          middle: $(el).find('kurs_tengah').text().trim(),
          date: $(el).find('tanggal').text().trim()
        });
      });
      return rates;
    } catch (err) {
      // Fallback: BI web scrape
      try {
        const { data: html } = await this.client.get('https://www.bi.go.id/id/statistik/informasi-kurs/transaksi-bi/Default.aspx');
        const $ = cheerio.load(html);
        const rates = [];
        $('table.table tr').slice(1).each((i, el) => {
          const cols = $(el).find('td');
          rates.push({
            currency: cols.eq(0).text().trim(),
            buy: cols.eq(1).text().trim(),
            sell: cols.eq(2).text().trim()
          });
        });
        return rates.filter(r => r.currency);
      } catch (e) {
        throw new Error(`getBIRate failed: ${e.message}`);
      }
    }
  }

  // Crypto rates via CoinGecko (free tier)
  async getCryptoRates(coins = ['bitcoin', 'ethereum', 'binancecoin'], vsCurrency = 'idr') {
    try {
      const { data } = await this.client.get(
        `https://api.coingecko.com/api/v3/simple/price?ids=${coins.join(',')}&vs_currencies=${vsCurrency}&include_24hr_change=true&include_market_cap=true`
      );
      return data;
    } catch (err) { throw new Error(`getCryptoRates failed: ${err.message}`); }
  }
}

module.exports = CurrencyScraper;
