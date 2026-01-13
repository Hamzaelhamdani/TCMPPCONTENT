const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

// Load tree structure
const sidebarTree = require('./sidebar_tree.json');

const BASE_URL = 'https://tcmpp.qq.com';
const OUTPUT_DIR = path.resolve(__dirname, 'documentation_archive');

// Ensure output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Helper to sanitize filenames
function sanitizeName(name) {
    return name.replace(/[<>:"/\\|?*]+/g, '-').trim();
}

async function processNode(page, node, parentPath) {
    const sanitizedTitle = sanitizeName(node.title);
    const currentPath = path.join(parentPath, sanitizedTitle);

    // Create directory for this node
    if (!fs.existsSync(currentPath)) {
        fs.mkdirSync(currentPath, { recursive: true });
    }

    const indexPath = path.join(currentPath, 'index.html');

    // Check if file already exists (resume capability)
    if (!fs.existsSync(indexPath)) {
        const fullUrl = node.href.startsWith('http') ? node.href : `${BASE_URL}${node.href}`;
        console.log(`Downloading: ${node.title} -> ${fullUrl}`);

        try {
            await page.goto(fullUrl, { waitUntil: 'networkidle', timeout: 60000 });
            
            // Wait for content to be rendered (look for common content elements)
            try {
                await page.waitForSelector('article, .content, .markdown-body, main', { timeout: 10000 });
            } catch (e) {
                // Content selector not found, continue anyway
            }

            // Additional wait for dynamic content
            await page.waitForTimeout(2000);

            const html = await page.content();

            fs.writeFileSync(indexPath, html);
        } catch (e) {
            console.error(`Failed to download ${fullUrl}:`, e.message);
            // Create an error file so we know
            fs.writeFileSync(path.join(currentPath, 'error.txt'), e.message);
        }

        // Slight delay to be nice to the server
        await page.waitForTimeout(500);
    } else {
        console.log(`Skipping (already exists): ${node.title}`);
    }

    // Recurse for children
    if (node.children && node.children.length > 0) {
        for (const child of node.children) {
            await processNode(page, child, currentPath);
        }
    }
}

(async () => {
    console.log(`Starting download to ${OUTPUT_DIR}...`);
    const browser = await chromium.launch({ headless: true });
    // Use a single page context to maintain session/cache if helpful, or multiple for speed.
    // Sequential reference implementation for robustness.
    const context = await browser.newContext();
    const page = await context.newPage();

    for (const node of sidebarTree) {
        await processNode(page, node, OUTPUT_DIR);
    }

    await browser.close();
    console.log('Download complete.');
})();
