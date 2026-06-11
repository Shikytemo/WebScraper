# WebScraper Collection

Koleksi scraper open-source by **Kiro** (Shikytemo). Semua scraper menggunakan Node.js + axios + cheerio.

## 📂 Kategori

### 🎬 Anime (`/anime`)
- **otakudesu.js** — Otakudesu.blog scraper (ongoing, complete, detail, episode)
- **anichin.js** — Anichin.vip scraper
- **anilist.js** — AniList GraphQL API (search, trending, schedule)

### 📚 Manga (`/manga`)
- **komiku.js** — Komiku.id scraper
- **doujindesu.js** — Doujindesu.tv scraper (Puppeteer stealth + Jina AI)
- **mangaku.js** — Mangaku.me scraper
- **bacamanga.js** — BacaManga.or.id scraper
- **westmanga.js** — Westmanga.id scraper
- **shinigami.js** — Shinigami.id scraper
- **kakalot.js** — Mangakakalot.tv scraper
- **komikindo.js** — KomikIndo.co scraper
- **mangadex.js** — MangaDex API v5 scraper

### 📰 News (`/news`)
- **detik.js** — Detik.com scraper
- **kompas.js** — Kompas.com scraper
- **tribun.js** — Tribunnews.com scraper
- **liputan6.js** — Liputan6.com scraper
- **cnbcindo.js** — CNBCIndonesia.com scraper
- **tempo.js** — Tempo.co scraper
- **okezone.js** — Okezone.com scraper
- **kumparan.js** — Kumparan.com scraper (JSON API + HTML fallback)

### 📱 Social Media (`/social`)
- **reddit.js** — Reddit JSON API scraper
- **twitter.js** — Twitter/X downloader (via vxtwitter.com)
- **youtube.js** — YouTube scraper (via Invidious API)
- **pinterest.js** — Pinterest scraper (via Jina AI)
- **facebook.js** — Facebook video downloader (via getfvid.com)
- **soundcloud.js** — Soundcloud scraper (via oEmbed + Jina)

### 🇮🇩 Indonesia Utilities (`/indo`)
- **kbbi.js** — KBBI Daring (Kamus Besar Bahasa Indonesia)
- **bmkg.js** — BMKG weather & earthquake data
- **wikipedia.js** — Wikipedia Indonesia REST API
- **sholat.js** — Jadwal sholat (MyQuran + Aladhan API)
- **tokopedia.js** — Tokopedia product scraper
- **shopee.js** — Shopee Indonesia API scraper

### 🛠️ Utilities (`/utility`)
- **gist.js** — GitHub Gist & raw file scraper
- **pastebin.js** — Pastebin.com scraper
- **lyrics.js** — Genius.com lyrics scraper
- **currency.js** — Currency & kurs scraper (Bank Indonesia + crypto)

## 🚀 Usage

Semua scraper adalah ES module atau CommonJS. Install dependencies:

```bash
npm install axios cheerio
# Untuk doujindesu.js:
npm install puppeteer puppeteer-extra puppeteer-extra-plugin-stealth
```

Contoh:

```javascript
const DetikScraper = require('./news/detik');
const scraper = new DetikScraper();

(async () => {
  const articles = await scraper.getLatest('news', 1);
  console.log(articles);
})();
```

## 📜 License

MIT — Free untuk dipake, dimodifikasi, dan didistribusikan.

## 👨‍💻 Author

**Kiro** (Shikytemo)  
🌐 [shikytemo.my.id](https://shikytemo.my.id)  
📧 shikytemo@proton.me  
📷 Instagram: [@rdholbs](https://instagram.com/rdholbs)

## ⚠️ Disclaimer

Scraper ini dibuat untuk tujuan edukasi dan riset. Gunakan dengan bijak dan patuhi ToS dari setiap website yang di-scrape.
