const axios = require('axios');
const cheerio = require('cheerio');

const BASE = 'https://komiku.org';

const headers = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
  'Cookie': 'komiku_limit=1' // Kadang komiku ngelimit guest
};

async function getHome(page = 1) {
  // pagination on komiku is very tricky due to their firewall, forcing page 1 for now to avoid 404
  const url = BASE;
  const { data } = await axios.get(`https://r.jina.ai/${url}`, { headers: { ...headers, 'x-respond-with': 'html' }, timeout: 15000 });
  const $ = cheerio.load(data);
  const items = [];

  $('.bgei').each((_, el) => {
    const x = $(el);
    const a = x.find('a').first();
    const href = a.attr('href') || '';
    if(!href.includes('/manga/')) return;
    
    const slug = href.split('/manga/')[1]?.replace(/\/$/, '');
    let thumbnail = x.find('img').attr('data-src') || x.find('img').attr('src') || '';
    thumbnail = thumbnail.split('?')[0];
    const title = x.find('h4').text().trim() || x.find('h3').text().trim() || 'Unknown';
    const type = x.find('.tpe1_inf b').text().trim() || x.find('.manga').text().trim() || x.find('.manhwa').text().trim() || x.find('.manhua').text().trim(); 
    items.push({ title, slug, thumbnail, type });
  });

  // Fallback if .bgei fails (sometimes homepage structure changes based on IP)
  if(items.length === 0) {
      $('.bge').each((_, el) => {
        const x = $(el);
        const a = x.find('a').first();
        const href = a.attr('href') || '';
        if(!href.includes('/manga/')) return;
        const slug = href.split('/manga/')[1]?.replace(/\/$/, '');
        let thumbnail = x.find('img').attr('data-src') || x.find('img').attr('src') || '';
        thumbnail = thumbnail.split('?')[0];
        const title = x.find('h3').text().trim() || x.find('h4').text().trim() || 'Unknown';
        const type = x.find('.tpe1_inf b').text().trim(); 
        if(title && slug && !items.find(i => i.slug === slug)) items.push({ title, slug, thumbnail, type });
      });
  }

  // Fallback brutal nyari list update
  if(items.length === 0) {
     $('.ls4j .ls4, .ls4').each((_, el) => {
         const x = $(el);
         const a = x.find('h4 a');
         const href = a.attr('href');
         if(href && href.includes('/manga/')) {
            const slug = href.split('/manga/')[1]?.replace(/\/$/, '');
            const title = a.text().trim();
            const thumbnail = (x.find('img').attr('data-src') || x.find('img').attr('src') || '').split('?')[0];
            const type = x.find('.ls4t').text().trim() || 'Comic';
            if(title && slug && !items.find(i => i.slug === slug)) items.push({ title, slug, thumbnail, type });
         }
     });
  }
  
  // Bruteforce h4 if still empty
  if(items.length === 0) {
      $('h4').each((_, el) => {
          const a = $(el).find('a');
          if(a.length && a.attr('href')?.includes('/manga/')) {
              const href = a.attr('href');
              const slug = href.split('/manga/')[1]?.replace(/\/$/, '');
              const title = a.text().trim();
              
              let img = '';
              let parent = $(el).parent();
              for(let i=0; i<3; i++) {
                 const fimg = parent.find('img').attr('data-src') || parent.find('img').attr('src');
                 if(fimg) { img = fimg.split('?')[0]; break; }
                 parent = parent.parent();
              }
              
              let type = 'Comic';
              if(img.toLowerCase().includes('manhwa')) type = 'Manhwa';
              if(img.toLowerCase().includes('manhua')) type = 'Manhua';
              if(img.toLowerCase().includes('manga')) type = 'Manga';

              if(title && slug && !items.find(x => x.slug === slug)) items.push({ title, slug, thumbnail: img, type });
          }
      });
  }

  return items;
}

async function getDetail(slug) {
  const { data } = await axios.get(`https://r.jina.ai/${BASE}/manga/${slug}/`, { headers: { ...headers, 'x-respond-with': 'html' }, timeout: 15000 });
  const $ = cheerio.load(data);
  const title = $('#Judul h1').text().trim();
  let thumbnail = $('.ims img').attr('src') || '';
  thumbnail = thumbnail.split('?')[0];
  const synopsis = $('#Sinopsis p').text().trim();
  const genres = [];
  $('.genre li a').each((_, el) => { genres.push($(el).text().trim()); });
  const chapters = [];
  $('#Daftar_Chapter tbody tr td.judulseries a').each((_, el) => {
      const a = $(el);
      const chTitle = a.find('span').text().trim() || a.text().trim();
      const href = a.attr('href') || '';
      const chSlug = href.replace(/\//g, '');
      if (chSlug && chTitle) chapters.push({ title: chTitle, slug: chSlug });
  });
  return { title, thumbnail, synopsis, genres, chapters };
}

async function getChapter(slug) {
    const { data } = await axios.get(`https://r.jina.ai/${BASE}/${slug}/`, { headers: { ...headers, 'x-respond-with': 'html' }, timeout: 15000 });
    const $ = cheerio.load(data);
    const images = [];
    $('#Baca_Komik img').each((_, el) => {
        let src = $(el).attr('src') || $(el).attr('data-src') || '';
        src = src.trim();
        if(src && !src.includes('komiku.id/iklan') && !src.includes('komiku.org/iklan') && src.includes('http')) images.push(src);
    });
    return images;
}

module.exports = { getHome, getDetail, getChapter };
