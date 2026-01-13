const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const BASE_URL = 'https://tcmpp.qq.com';
const testUrl = `${BASE_URL}/131249433389879296`;
const outputFile = path.join(__dirname, 'test_page.html');

(async () => {
    console.log('Testing download with proper content rendering...');
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();

    try {
        console.log(`Navigating to: ${testUrl}`);
        await page.goto(testUrl, { waitUntil: 'networkidle', timeout: 60000 });
        
        console.log('Waiting for content to render...');
        try {
            await page.waitForSelector('article, .content, .markdown-body, main', { timeout: 10000 });
        } catch (e) {
            console.log('Content selector not found, continuing anyway');
        }

        await page.waitForTimeout(2000);

        const html = await page.content();
        fs.writeFileSync(outputFile, html);
        
        console.log(`\nPage saved to: ${outputFile}`);
        console.log(`File size: ${(fs.statSync(outputFile).size / 1024).toFixed(2)} KB`);
        
        // Check for some content indicators
        const hasLinks = html.includes('href=');
        const hasContent = html.length > 5000;
        
        console.log(`Contains links: ${hasLinks}`);
        console.log(`Has substantial content: ${hasContent}`);
        
    } catch (error) {
        console.error('Error:', error.message);
    }

    await browser.close();
    console.log('Test complete!');
})();
