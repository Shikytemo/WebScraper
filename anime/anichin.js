const axios = require('axios');
const cheerio = require('cheerio');

const BASE_URL = 'https://r.jina.ai/https://anichin.moe';

const axiosInstance = axios.create({
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'x-respond-with': 'html'
    }
});

async function getDonghuaHome(page = 1) {
    try {
        const targetUrl = page === 1 ? 'https://anichin.moe' : `https://anichin.moe/page/${page}/`;
        const { data } = await axiosInstance.get(`https://r.jina.ai/${targetUrl}`);
        const $ = cheerio.load(data);
        
        let recent = [];
        $('.listupd:first article').each((i, el) => {
            const title = $(el).find('h2[itemprop="headline"]').text().trim();
            let url = $(el).find('a').attr('href') || '';
            let slug = url.split('/').filter(Boolean).pop();
            const thumb = $(el).find('img').attr('src') || '';
            const ep = $(el).find('.epx').text().trim();
            const type = $(el).find('.typez').text().trim();
            
            if(url.includes('r.jina.ai/')) url = url.split('r.jina.ai/')[1];

            recent.push({ title, slug, url, thumb, episode: ep, type });
        });
        return { recent };
    } catch (err) {
        throw new Error("Failed to scrape Anichin Home: " + err.message);
    }
}

async function getDonghuaDetail(slug) {
    try {
        const { data } = await axiosInstance.get(`${BASE_URL}/${slug}/`);
        const $ = cheerio.load(data);

        const title = $('h1.entry-title').text().trim();
        const thumb = $('.thumb img').attr('src');
        const rating = $('.num[itemprop="ratingValue"]').text().trim();
        
        let synopsis = '';
        $('.entry-content p').each((i, el) => {
            synopsis += $(el).text().trim() + '\n';
        });

        let info = {};
        $('.info-content .spe span').each((i, el) => {
            const text = $(el).text().trim();
            const split = text.split(':');
            if (split.length === 2) {
                info[split[0].trim().toLowerCase()] = split[1].trim();
            }
        });

        let eps = [];
        $('.eplister ul li').each((i, el) => {
            const epNum = $(el).find('.epl-num').text().trim();
            const epTitle = $(el).find('.epl-title').text().trim();
            const epDate = $(el).find('.epl-date').text().trim();
            let epUrl = $(el).find('a').attr('href') || '';
            let epSlug = epUrl.split('/').filter(Boolean).pop();
            
            if(epUrl.includes('r.jina.ai/')) epUrl = epUrl.split('r.jina.ai/')[1];

            eps.push({ epNum, epTitle, epDate, slug: epSlug, url: epUrl });
        });

        return { title, thumb, rating, synopsis, info, episodes: eps };
    } catch (err) {
        throw new Error("Failed to scrape Anichin Detail: " + err.message);
    }
}

async function getDonghuaEpisode(slug) {
    try {
        const { data } = await axiosInstance.get(`${BASE_URL}/${slug}/`);
        const $ = cheerio.load(data);
        
        const title = $('h1.entry-title').text().trim();
        
        let mirrors = [];
        $('.mobius select option').each((i, el) => {
            const val = $(el).attr('value');
            if(val) {
                // val contains base64 encoded iframe in Anichin themes
                let decoded = Buffer.from(val, 'base64').toString('ascii');
                const srcMatch = decoded.match(/src="([^"]+)"/);
                if(srcMatch) {
                    mirrors.push({
                        name: $(el).text().trim(),
                        url: srcMatch[1]
                    });
                }
            }
        });

        // Try direct iframe if mirror select doesn't exist
        if(mirrors.length === 0) {
            const iframe = $('.player-video iframe').attr('src');
            if(iframe) {
                mirrors.push({ name: 'Default Server', url: iframe });
            }
        }

        // Navigation
        const prevUrl = $('.naveps .nvs.nvpr a').attr('href') || '';
        const prevSlug = prevUrl ? prevUrl.split('/').filter(Boolean).pop() : null;
        const nextUrl = $('.naveps .nvs.nvnx a').attr('href') || '';
        const nextSlug = nextUrl ? nextUrl.split('/').filter(Boolean).pop() : null;

        let downloads = [];
        $('.mctnx .soraddlx').each((i, el) => {
            const resolution = $(el).find('.sorattlx h3').text().trim();
            let links = [];
            $(el).find('.soraurlx a').each((j, aEl) => {
                links.push({
                    server: $(aEl).text().trim(),
                    url: $(aEl).attr('href')
                });
            });
            downloads.push({ resolution, links });
        });

        return {
            title,
            videoUrl: mirrors.length > 0 ? mirrors[0].url : null,
            mirrors,
            prevSlug,
            nextSlug,
            downloads
        };
    } catch (err) {
        throw new Error("Failed to scrape Anichin Episode: " + err.message);
    }
}

module.exports = {
    getDonghuaHome,
    getDonghuaDetail,
    getDonghuaEpisode
};