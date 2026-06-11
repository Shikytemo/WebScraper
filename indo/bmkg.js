const axios = require('axios');
const cheerio = require('cheerio');

// BMKG — Badan Meteorologi, Klimatologi, dan Geofisika (official data API)
class BMKGScraper {
  constructor() {
    this.client = axios.create({
      timeout: 15000,
      headers: { 'User-Agent': 'Mozilla/5.0 compatible' }
    });
  }

  // Get weather forecast by city code
  // City codes: 501397 (Jakarta), 501217 (Surabaya), 501393 (Bandung), etc.
  // Full list: https://data.bmkg.go.id/DataMKG/MEWS/DigitalForecast/
  async getForecast(cityCode) {
    try {
      const { data } = await this.client.get(
        `https://cuaca.bmkg.go.id/cuaca/publik/${cityCode}`,
        { headers: { 'Accept': 'application/json' } }
      );
      return data;
    } catch (err) {
      // Fallback: BMKG XML API
      try {
        const { data: xml } = await this.client.get(
          `https://data.bmkg.go.id/DataMKG/MEWS/DigitalForecast/DigitalForecast-${cityCode}.xml`
        );
        const $ = cheerio.load(xml, { xmlMode: true });
        const forecasts = [];
        $('timerange').each((i, el) => {
          const $el = $(el);
          const type = $el.attr('type');
          const day = $el.attr('day');
          const times = [];
          $el.find('value').each((j, v) => {
            times.push({ unit: $(v).attr('unit'), value: $(v).text().trim() });
          });
          forecasts.push({ type, day, times });
        });
        return { cityCode, forecasts };
      } catch (e) {
        throw new Error(`getForecast failed: ${err.message}`);
      }
    }
  }

  // Get earthquake latest data
  async getEarthquake() {
    try {
      const { data } = await this.client.get('https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json');
      return data?.Infogempa?.gempa || data;
    } catch (err) {
      throw new Error(`getEarthquake failed: ${err.message}`);
    }
  }

  // Get latest significant earthquakes
  async getEarthquakeList() {
    try {
      const { data } = await this.client.get('https://data.bmkg.go.id/DataMKG/TEWS/gempaterkini.json');
      return data?.Infogempa?.gempa || [];
    } catch (err) {
      throw new Error(`getEarthquakeList failed: ${err.message}`);
    }
  }

  // Get tsunami early warning
  async getTsunami() {
    try {
      const { data } = await this.client.get('https://data.bmkg.go.id/DataMKG/TEWS/gempabumi.json');
      return data?.Infogempa?.gempa || [];
    } catch (err) {
      throw new Error(`getTsunami failed: ${err.message}`);
    }
  }

  // Get weather by province name (HTML scrape)
  async getProvinceWeather(province = 'DKI Jakarta') {
    try {
      const { data } = await this.client.get(
        `https://www.bmkg.go.id/cuaca/prakiraan-cuaca.bmkg?Prov=${encodeURIComponent(province)}&lang=ID`
      );
      const $ = cheerio.load(data);
      const cities = [];
      $('table tbody tr').each((i, el) => {
        const cols = $(el).find('td');
        cities.push({
          city: cols.eq(0).text().trim(),
          morning: cols.eq(1).text().trim(),
          afternoon: cols.eq(2).text().trim(),
          night: cols.eq(3).text().trim(),
          humidity: cols.eq(4).text().trim(),
          wind: cols.eq(5).text().trim()
        });
      });
      return { province, cities: cities.filter(c => c.city) };
    } catch (err) {
      throw new Error(`getProvinceWeather failed: ${err.message}`);
    }
  }
}

module.exports = BMKGScraper;
