const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const sidebarTree = require('./sidebar_tree.json');
const BASE_URL = 'https://tcmpp.qq.com';
const OUTPUT_DIR = path.resolve(__dirname, 'documentation_archive');

function sanitizeName(name) {
    return name.replace(/[<>:"/\\|?*]+/g, '-').trim();
}

async function processNode(page, node, parentPath) {
    const sanitizedTitle = sanitizeName(node.title);
    const currentPath = path.join(parentPath, sanitizedTitle);

    if (!fs.existsSync(currentPath)) {
        fs.mkdirSync(currentPath, { recursive: true });
    }

    const indexPath = path.join(currentPath, 'index.html');
    const fullUrl = node.href.startsWith('http') ? node.href : `${BASE_URL}${node.href}`;
    
    console.log(`Downloading: ${node.title}`);

    try {
        await page.goto(fullUrl, { waitUntil: 'networkidle', timeout: 60000 });
        
        // Wait for the main content area to be populated
        await page.waitForSelector('.article, .doc-content, article, main', { timeout: 15000 }).catch(() => {});
        
        // Extra wait for dynamic content
        await page.waitForTimeout(3000);

        const html = await page.content();
        fs.writeFileSync(indexPath, html);
        
        console.log(`  ✓ Saved (${(html.length / 1024).toFixed(1)} KB)`);
        
        // Small delay between requests
        await page.waitForTimeout(500);
    } catch (e) {
        console.error(`  ✗ Failed: ${e.message}`);
        fs.writeFileSync(path.join(currentPath, 'error.txt'), e.message);
        
        // If page crashed, recreate it
        if (e.message.includes('closed')) {
            throw e; // Re-throw to be caught by parent
        }
    }

    if (node.children && node.children.length > 0) {
        for (const child of node.children) {
            await processNode(page, child, currentPath);
        }
    }
}

(async () => {
    console.log('='.repeat(80));
    console.log('RE-DOWNLOADING DOCUMENTATION WITH FULL CONTENT RENDERING');
    console.log('='.repeat(80));
    console.log(`Output directory: ${OUTPUT_DIR}\n`);
    
    const browser = await chromium.launch({ headless: true });
    
    let pageCount = 0;
    for (const node of sidebarTree) {
        try {
            const context = await browser.newContext();
            const page = await context.newPage();
            
            await processNode(page, node, OUTPUT_DIR);
            
            await context.close();
            pageCount++;
            
            console.log(`\n--- Section ${pageCount}/${sidebarTree.length} complete ---\n`);
        } catch (e) {
            console.error(`Section failed: ${e.message}, continuing...`);
        }
    }

    await browser.close();
    
    console.log('\n' + '='.repeat(80));
    console.log('RE-DOWNLOAD COMPLETE!');
    console.log('='.repeat(80));
})();
