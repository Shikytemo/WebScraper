const axios = require('axios');
const cheerio = require('cheerio');

// Jadwal Sholat / Prayer Times — via MyQuran API & Aladhan API (free, no key)
class SholatScraper {
  constructor() {
    this.client = axios.create({ timeout: 15000, headers: { 'User-Agent': 'SholatScraper/1.0' } });
  }

  // Get prayer times by city ID (MyQuran API)
  // City IDs: 1301 (Jakarta), 3173 (Surabaya), 3204 (Bandung), etc.
  async getPrayerTimes(cityId, date = null) {
    try {
      const d = date || new Date().toISOString().split('T')[0]; // YYYY-MM-DD
      const { data } = await this.client.get(
        `https://api.myquran.com/v2/sholat/jadwal/${cityId}/${d}`
      );
      return data?.data || data;
    } catch (err) {
      // Fallback: Aladhan API by city name
      try {
        const { data } = await this.client.get(
          `https://api.aladhan.com/v1/timingsByCity?city=Jakarta&country=ID&method=11`
        );
        return data?.data || null;
      } catch (e) {
        throw new Error(`getPrayerTimes failed: ${err.message}`);
      }
    }
  }

  // Get prayer times by coordinates
  async getPrayerTimesByCoords(lat, lon, date = null) {
    try {
      const d = date || new Date().toISOString().split('T')[0];
      const { data } = await this.client.get(
        `https://api.aladhan.com/v1/timings/${d}?latitude=${lat}&longitude=${lon}&method=11`
      );
      const timings = data?.data?.timings || {};
      return {
        date: d,
        fajr: timings.Fajr,
        sunrise: timings.Sunrise,
        dhuhr: timings.Dhuhr,
        asr: timings.Asr,
        maghrib: timings.Maghrib,
        isha: timings.Isha,
        midnight: timings.Midnight
      };
    } catch (err) { throw new Error(`getPrayerTimesByCoords failed: ${err.message}`); }
  }

  // Get list of cities
  async getCities(province = null) {
    try {
      const url = province
        ? `https://api.myquran.com/v2/sholat/kota/cari/${encodeURIComponent(province)}`
        : 'https://api.myquran.com/v2/sholat/kota/semua';
      const { data } = await this.client.get(url);
      return data?.data || data;
    } catch (err) { throw new Error(`getCities failed: ${err.message}`); }
  }

  // Get Quran surah list
  async getSurahList() {
    try {
      const { data } = await this.client.get('https://api.myquran.com/v2/quran/surat/semua');
      return data?.data || data;
    } catch (err) { throw new Error(`getSurahList failed: ${err.message}`); }
  }

  // Get Quran surah with ayah
  async getSurah(surahNumber, withTranslation = true) {
    try {
      const path = withTranslation ? 'lengkap' : 'ayat';
      const { data } = await this.client.get(`https://api.myquran.com/v2/quran/surat/${surahNumber}`);
      return data?.data || data;
    } catch (err) { throw new Error(`getSurah failed: ${err.message}`); }
  }
}

module.exports = SholatScraper;
