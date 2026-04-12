const express = require('express');
const cors = require('cors');

const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
puppeteer.use(StealthPlugin());

const app = express();
app.use(cors());

// ==========================================
// 1. IN-MEMORY CACHE & MOLA SİSTEMİ (KAYSERİ KAMERALARI)
// ==========================================
const streamCache = {
    'cumhuriyet-meydani-2': { url: null, lastUpdated: null, nextRetry: 0 },
    'hisarcik-divan-ust': { url: null, lastUpdated: null, nextRetry: 0 },
    'talas-parasut-alani': { url: null, lastUpdated: null, nextRetry: 0 },
    'tekir-gondol-ust': { url: null, lastUpdated: null, nextRetry: 0 }
};

let globalBrowser = null;

async function initBrowser() {
    if (!globalBrowser) {
        console.log("🚀 [SİSTEM] Global Puppeteer (STEALTH MOD) başlatılıyor...");
        globalBrowser = await puppeteer.launch({
            headless: "new",
            executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || null,
            args: [
                '--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
                '--disable-gpu', '--disable-software-rasterizer', '--mute-audio'
            ]
        });
    }
    return globalBrowser;
}

async function isLinkAlive(url) {
    if (!url) return false;
    try {
        const response = await fetch(url, { method: 'GET', timeout: 5000 });
        return response.ok;
    } catch (error) {
        return false;
    }
}

// ==========================================
// 3. İKİ AŞAMALI (HIZLI + YAVAŞ) ÇEKİM FONKSİYONU
// ==========================================
async function fetchCameraUrl(slug) {
    const browser = await initBrowser();
    let foundUrl = null;
    let page = null;

    // --------------------------------------------------------
    // AŞAMA 1: HIZLI MOD (Resimleri Engelle, Hızlıca Kontrol Et)
    // --------------------------------------------------------
    try {
        page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36');
        await page.setRequestInterception(true);
        
        page.on('request', request => {
            const url = request.url();
            // KAYSERİ FİLTRESİ: .m3u8 içinde _tk (token) veya chunklist geçiyorsa yakala
            if (url.includes('.m3u8') && (url.includes('_tk') || url.includes('chunklist'))) {
                foundUrl = url;
            }
            // HIZLI MOD: Resimleri ve fontları engelle
            if (['image', 'font', 'stylesheet'].includes(request.resourceType())) {
                request.abort();
            } else {
                request.continue();
            }
        });

        // KAYSERİ URL YAPISI BURAYA GELDİ
        const targetUrl = `https://tv.kayseri.bel.tr/${slug}`;
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(()=>{});

        if (!foundUrl) {
            await new Promise(r => setTimeout(r, 2000));
            const iframeSrc = await page.evaluate(() => document.querySelector('iframe')?.src);
            if (iframeSrc) {
                await page.setExtraHTTPHeaders({ 'Referer': targetUrl });
                await page.goto(iframeSrc, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(()=>{});
                
                // Sadece 5 saniye bekle (Hızlı deneme)
                for(let i = 0; i < 5; i++) {
                    if (foundUrl) break;
                    await new Promise(r => setTimeout(r, 1000));
                }
            }
        }
    } catch (error) {
        // Hataları yut
    } finally {
        if (page) await page.close();
    }

    // Eğer Hızlı Modda bulduysa, hemen kaydet ve çık!
    if (foundUrl) {
        streamCache[slug] = { url: foundUrl, lastUpdated: new Date().toISOString(), nextRetry: 0 };
        console.log(`⚡ [WORKER] Hızlı Mod Başarılı (Resimsiz): ${slug}`);
        return; 
    }

    console.log(`⚠️ [WORKER] Hızlı mod başarısız oldu: ${slug}. Tam İnsan moduna (Resimli) geçiliyor...`);

    // --------------------------------------------------------
    // AŞAMA 2: TAM İNSAN MODU (Her Şeyi Yükle, Bekle, Tıkla)
    // --------------------------------------------------------
    try {
        page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36');
        await page.setRequestInterception(true);
        
        page.on('request', request => {
            const url = request.url();
            // KAYSERİ FİLTRESİ
            if (url.includes('.m3u8') && (url.includes('_tk') || url.includes('chunklist'))) {
                foundUrl = url;
            }
            // TAM İNSAN MODU: Hiçbir şeyi engelleme, normal tarayıcı gibi davran!
            request.continue();
        });

        const targetUrl = `https://tv.kayseri.bel.tr/${slug}`;
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(()=>{});

        if (!foundUrl) {
            await new Promise(r => setTimeout(r, 2000));
            const iframeSrc = await page.evaluate(() => document.querySelector('iframe')?.src);
            if (iframeSrc) {
                await page.setExtraHTTPHeaders({ 'Referer': targetUrl });
                await page.goto(iframeSrc, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(()=>{});
                
                const { width, height } = page.viewport();
                await page.mouse.move(width / 2, height / 2);
                await new Promise(r => setTimeout(r, 1000)); 
                await page.mouse.click(width / 2, height / 2).catch(() => {});
                await new Promise(r => setTimeout(r, 500)); 
                await page.mouse.click(width / 2, height / 2).catch(() => {});
                await page.keyboard.press('Space').catch(() => {});
                
                // 15 Saniye sabırla bekle
                for(let i = 0; i < 15; i++) {
                    if (foundUrl) break;
                    await new Promise(r => setTimeout(r, 1000));
                }
            }
        }

        if (foundUrl) {
            streamCache[slug] = { url: foundUrl, lastUpdated: new Date().toISOString(), nextRetry: 0 };
            console.log(`✅ [WORKER] Yeni link kaydedildi (Tam İnsan Modu): ${slug}`);
        } else {
            streamCache[slug].nextRetry = Date.now() + (30 * 60 * 1000); 
            console.log(`❌ [WORKER] Kamera kapalı veya engellendi: ${slug}. 30 dk Kara Liste.`);
        }
    } catch (error) {
        console.error(`⚠️ [WORKER] Hata (${slug}):`, error.message);
        streamCache[slug].nextRetry = Date.now() + (15 * 60 * 1000); 
    } finally {
        if (page) await page.close();
    }
}

async function checkAndUpdateCameras() {
    console.log("\n🔍 [KONTROL] Kameralar kontrol ediliyor...");
    const slugs = Object.keys(streamCache);
    
    for (const slug of slugs) {
        const currentData = streamCache[slug];
        
        if (Date.now() < currentData.nextRetry) {
            const kalanDk = Math.ceil((currentData.nextRetry - Date.now()) / 60000);
            console.log(`⏳ [MOLA] ${slug} kapalı. ${kalanDk} dk boyunca Chrome açılmayacak.`);
            continue; 
        }

        if (currentData.url) {
            const alive = await isLinkAlive(currentData.url);
            if (alive) {
                console.log(`⚡ [MÜKEMMEL] ${slug} tokeni YAŞIYOR. Tarayıcı açılmadı.`);
                continue; 
            } else {
                console.log(`💀 [SÜRESİ DOLDU] ${slug} tokeni ölmüş. Yenileniyor...`);
            }
        } else {
            console.log(`🔎 [İLK KURULUM / YENİDEN DENEME] ${slug} aranıyor...`);
        }

        await fetchCameraUrl(slug);
        await new Promise(r => setTimeout(r, 3000)); 
    }
    console.log("💤 [KONTROL BİTTİ] 3 dakika sonra tekrar bakılacak.\n");
}

initBrowser().then(() => {
    checkAndUpdateCameras(); 
    setInterval(checkAndUpdateCameras, 3 * 60 * 1000); 
});

app.get('/kamera/:slug', (req, res) => {
    const slug = req.params.slug;
    if (!streamCache[slug]) return res.status(404).json({ status: "error", message: "Geçersiz kamera." });
    const cameraData = streamCache[slug];

    if (cameraData.url) {
        return res.json({ status: "success", streamUrl: cameraData.url, cached: true, lastUpdated: cameraData.lastUpdated });
    } else {
        return res.status(503).json({ status: "error", message: "Kamera linki şu an arka planda hazırlanıyor veya kamera kapalı." });
    }
});

app.get('/play/:slug', (req, res) => {
    const slug = req.params.slug;
    const cameraData = streamCache[slug];
    if (cameraData && cameraData.url) {
        res.redirect(302, cameraData.url);
    } else {
        res.status(404).send("Kamera yayini su an hazirlaniyor veya kapali.");
    }
});

app.get('/iptv.m3u', (req, res) => {
    // DİKKAT: Yeni Render url'ni buraya yapıştırmayı unutma
    const baseUrl = "https://kayseri-test-api.onrender.com"; 
    let m3uContent = "#EXTM3U\n\n";
    m3uContent += "#EXTINF:-1 tvg-id=\"\" tvg-logo=\"\" group-title=\"Kayseri\", CUMHURİYET MEYDANI\n" + `${baseUrl}/play/cumhuriyet-meydani-2\n\n`;
    m3uContent += "#EXTINF:-1 tvg-id=\"\" tvg-logo=\"\" group-title=\"Kayseri\", HİSARCIK DİVAN\n" + `${baseUrl}/play/hisarcik-divan-ust\n\n`;
    m3uContent += "#EXTINF:-1 tvg-id=\"\" tvg-logo=\"\" group-title=\"Kayseri\", TALAS PARAŞÜT\n" + `${baseUrl}/play/talas-parasut-alani\n\n`;
    m3uContent += "#EXTINF:-1 tvg-id=\"\" tvg-logo=\"\" group-title=\"Kayseri\", TEKİR GONDOL\n" + `${baseUrl}/play/tekir-gondol-ust\n\n`;
    res.setHeader('Content-Type', 'audio/x-mpegurl');
    res.send(m3uContent);
});

app.get('/iptv/:slug.m3u', (req, res) => {
    const slug = req.params.slug;
    // DİKKAT: Yeni Render url'ni buraya yapıştırmayı unutma
    const baseUrl = "https://kayseri-test-api.onrender.com"; 
    if (!streamCache[slug]) return res.status(404).send("Geçersiz kamera.");
    
    const isimler = { 
        'cumhuriyet-meydani-2': 'CUMHURİYET MEYDANI', 
        'hisarcik-divan-ust': 'HİSARCIK DİVAN', 
        'talas-parasut-alani': 'TALAS PARAŞÜT', 
        'tekir-gondol-ust': 'TEKİR GONDOL' 
    };
    
    let m3uContent = "#EXTM3U\n\n" + `#EXTINF:-1 tvg-id="" tvg-logo="" group-title="Kayseri", ${isimler[slug] || "KAYSERİ KAMERASI"}\n` + `${baseUrl}/play/${slug}\n`;
    res.setHeader('Content-Type', 'audio/x-mpegurl');
    res.send(m3uContent);
});

app.get('/ping', (req, res) => res.status(200).send("Ayaktayım, Kayseri testte çalışıyorum! 🚀"));

// DİKKAT: Yeni Render url'ni buraya yapıştırmayı unutma
const SUNUCU_URL = "https://kayseri-test-api.onrender.com/ping"; 
setInterval(async () => {
    try {
        const response = await fetch(SUNUCU_URL);
        console.log(`⏰ [ALARM] Sunucu uyandırıldı! Durum: ${response.status}`);
    } catch (error) {}
}, 14 * 60 * 1000); 

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => console.log(`🚀 Çift Aşamalı Kayseri Sunucu Aktif! Port: ${PORT}`));s