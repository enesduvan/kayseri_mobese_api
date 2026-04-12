const express = require('express');
const cors = require('cors');

const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
puppeteer.use(StealthPlugin());

const app = express();
app.use(cors());

// ==========================================
// 1. KAMERA LİSTESİ VE CACHE SİSTEMİ (30 KAMERA)
// ==========================================
const KAMERALAR = {
    'tekir-cesmeler': 'Tekir Çeşmeler',
    'tekir-pist': 'Tekir Pist',
    'cumhuriyet-meydani-2': 'Cumhuriyet Meydanı 2',
    'tekir-gondol-ust': 'Tekir Gondol Üst',
    'tekir-gondol-alt': 'Tekir Gondol Alt',
    'tekir-erciyes': 'Tekir Erciyes',
    'hisarcik-divan-ust': 'Hisarcık Divan Üst',
    'tekir-otopark': 'Tekir Otopark',
    'cumhuriyet-meydani-ust': 'Cumhuriyet Meydanı Üst',
    'hacilar-karakulak-ust': 'Hacılar Karakulak Üst',
    'toren-alani': 'Tören Alanı',
    'hacilar-lifos-ust': 'Hacılar Lifos Üst',
    'talas-osmanli-sokagi': 'Talas Osmanlı Sokağı',
    'buz-pisti': 'Buz Pisti',
    'cumhuriyet-meydani': 'Cumhuriyet Meydanı',
    'hisarcik-keven-alt': 'Hisarcık Keven Alt',
    'hacilar-kizak-alani': 'Hacılar Kızak Alanı',
    'mehmet-safak-yasam-parki': 'Mehmet Şafak Yaşam Parkı',
    'develi-kultepe-ust': 'Develi Kültepe Üst',
    'sivas-caddesi': 'Sivas Caddesi',
    'hacilar-otopark': 'Hacılar Otopark',
    'bunyan-meydan': 'Bünyan Meydan',
    'develi-kanis-ust': 'Develi Kaniş Üst',
    'tekir-seyir-alani-1': 'Tekir Seyir Alanı 1',
    'ali-dagi-360-kafe': 'Ali Dağı 360 Kafe',
    'hisarcik-kizak-alani': 'Hisarcık Kızak Alanı',
    'hulusi-akar-camii': 'Hulusi Akar Camii',
    'hacilar-lifos-alt': 'Hacılar Lifos Alt',
    'duvenonu-2': 'Düvenönü 2',
    'valilik': 'Valilik'
};

const streamCache = {};
// Listeyi otomatik olarak cache'e tanımlıyoruz
for (const slug of Object.keys(KAMERALAR)) {
    streamCache[slug] = { url: null, lastUpdated: null, nextRetry: 0 };
}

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
    // AŞAMA 1: HIZLI MOD
    // --------------------------------------------------------
    try {
        page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36');
        await page.setRequestInterception(true);
        
        page.on('request', request => {
            const url = request.url();
            if (url.includes('.m3u8') && (url.includes('_tk') || url.includes('chunklist'))) {
                foundUrl = url;
            }
            if (['image', 'font', 'stylesheet'].includes(request.resourceType())) {
                request.abort();
            } else {
                request.continue();
            }
        });

        const targetUrl = `https://tv.kayseri.bel.tr/${slug}`;
        await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(()=>{});

        if (!foundUrl) {
            await new Promise(r => setTimeout(r, 2000));
            const iframeSrc = await page.evaluate(() => document.querySelector('iframe')?.src);
            if (iframeSrc) {
                await page.setExtraHTTPHeaders({ 'Referer': targetUrl });
                await page.goto(iframeSrc, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(()=>{});
                for(let i = 0; i < 5; i++) {
                    if (foundUrl) break;
                    await new Promise(r => setTimeout(r, 1000));
                }
            }
        }
    } catch (error) {
    } finally {
        if (page) await page.close();
    }

    if (foundUrl) {
        streamCache[slug] = { url: foundUrl, lastUpdated: new Date().toISOString(), nextRetry: 0 };
        console.log(`⚡ [WORKER] Hızlı Mod Başarılı: ${slug}`);
        return; 
    }

    console.log(`⚠️ [WORKER] Hızlı mod başarısız: ${slug}. İnsan moduna geçiliyor...`);

    // --------------------------------------------------------
    // AŞAMA 2: TAM İNSAN MODU (Resimli, Tıklamalı)
    // --------------------------------------------------------
    try {
        page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36');
        await page.setRequestInterception(true);
        
        page.on('request', request => {
            const url = request.url();
            if (url.includes('.m3u8') && (url.includes('_tk') || url.includes('chunklist'))) {
                foundUrl = url;
            }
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
                
                // KRİTİK YAMA BURADA: Null gelirse varsayılan 1280x720 çözünürlük kullan
                const { width, height } = page.viewport() || { width: 1280, height: 720 };
                
                await page.mouse.move(width / 2, height / 2);
                await new Promise(r => setTimeout(r, 1000)); 
                await page.mouse.click(width / 2, height / 2).catch(() => {});
                await new Promise(r => setTimeout(r, 500)); 
                await page.mouse.click(width / 2, height / 2).catch(() => {});
                await page.keyboard.press('Space').catch(() => {});
                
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
            console.log(`❌ [WORKER] Kamera kapalı: ${slug}. 30 dk Kara Liste.`);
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
            continue; 
        }

        if (currentData.url) {
            const alive = await isLinkAlive(currentData.url);
            if (alive) {
                console.log(`⚡ [AKTİF] ${slug} tokeni yaşıyor.`);
                continue; 
            } else {
                console.log(`💀 [ÖLÜ] ${slug} tokeni yenileniyor...`);
            }
        } else {
            console.log(`🔎 [İLK ÇEKİM] ${slug} aranıyor...`);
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

// ==========================================
// 4. API VE YAYIN ROTASI (ENDPOINTS)
// ==========================================
app.get('/kamera/:slug', (req, res) => {
    const slug = req.params.slug;
    if (!streamCache[slug]) return res.status(404).json({ status: "error", message: "Geçersiz kamera." });
    const cameraData = streamCache[slug];

    if (cameraData.url) {
        return res.json({ status: "success", streamUrl: cameraData.url, cached: true, lastUpdated: cameraData.lastUpdated });
    } else {
        return res.status(503).json({ status: "error", message: "Kamera linki hazırlanıyor veya kapalı." });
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

// OTOMATİK IPTV LİSTESİ OLUŞTURUCU (Tüm Liste)
app.get('/iptv.m3u', (req, res) => {
    const baseUrl = "https://kayseri-mobese-api.onrender.com"; 
    let m3uContent = "#EXTM3U\n\n";
    
    for (const [slug, name] of Object.entries(KAMERALAR)) {
        m3uContent += `#EXTINF:-1 tvg-id="" tvg-logo="" group-title="Kayseri", ${name}\n${baseUrl}/play/${slug}\n\n`;
    }
    
    res.setHeader('Content-Type', 'audio/x-mpegurl');
    res.send(m3uContent);
});

// TEKİL IPTV OLUŞTURUCU
app.get('/iptv/:slug.m3u', (req, res) => {
    const slug = req.params.slug;
    const baseUrl = "https://kayseri-mobese-api.onrender.com"; 
    if (!streamCache[slug]) return res.status(404).send("Geçersiz kamera.");
    
    const name = KAMERALAR[slug] || "KAYSERİ KAMERASI";
    let m3uContent = "#EXTM3U\n\n" + `#EXTINF:-1 tvg-id="" tvg-logo="" group-title="Kayseri", ${name}\n` + `${baseUrl}/play/${slug}\n`;
    
    res.setHeader('Content-Type', 'audio/x-mpegurl');
    res.send(m3uContent);
});

app.get('/ping', (req, res) => res.status(200).send("Ayaktayım, 30 kameralı Kayseri API çalışıyor! 🚀"));

// ALARM SİSTEMİ
const SUNUCU_URL = "https://kayseri-mobese-api.onrender.com/ping"; 
setInterval(async () => {
    try {
        const response = await fetch(SUNUCU_URL);
        console.log(`⏰ [ALARM] Sunucu uyandırıldı! Durum: ${response.status}`);
    } catch (error) {}
}, 14 * 60 * 1000); 

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => console.log(`🚀 Çift Aşamalı (30 Kameralı) Kayseri Sunucu Aktif! Port: ${PORT}`));
