const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage();

    const urls = [
        'https://tcmpp.qq.com/',
        'https://tcmpp.qq.com/170207084905058304',
        'https://tcmpp.qq.com/131249433389879296'
    ];

    // Ensure the directory exists
    if (!fs.existsSync('./offline')) {
        fs.mkdirSync('./offline');
    }

    for (const url of urls) {
        console.log(`Scraping ${url}...`);
        try {
            await page.goto(url, { waitUntil: 'networkidle' });
            const html = await page.content();
            const name = url.split('/').pop() || 'index';
            fs.writeFileSync(`./offline/${name}.html`, html);
            console.log(`Saved to ./offline/${name}.html`);
        } catch (e) {
            console.error(`Failed to scrape ${url}:`, e);
        }
    }

    await browser.close();
})();
