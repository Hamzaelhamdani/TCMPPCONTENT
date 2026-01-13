const { chromium } = require('playwright');
const fs = require('fs');

(async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage();

    // Starting URL
    const url = 'https://tcmpp.qq.com/170207084905058304'; // Start on a sub-page to ensure we are in the doc section
    console.log('Navigating to ' + url);
    await page.goto(url, { waitUntil: 'networkidle' });

    // Select the sidebar root
    // We need to expand all nodes.
    console.log('Expanding sidebar...');

    let hasMoreToExpand = true;
    let loopCount = 0;

    while (hasMoreToExpand && loopCount < 100) { // Safety break
        loopCount++;
        // Re-query for expand buttons (arrowright means collapsed)
        // We target the arrow icons specifically.
        // Note: Sometimes clicking one might load others, so we re-query.
        const expandButtons = await page.$$('.tea-tree__switcher .tea-icon-arrowright');

        if (expandButtons.length === 0) {
            hasMoreToExpand = false;
            console.log('Expansion complete.');
        } else {
            // console.log(`Found ${expandButtons.length} items to expand in loop ${loopCount}`);
            // Click the first few to speed it up, or just one securely.
            // Clicking multiple might cause race conditions if the list re-renders.
            // Let's click the first one and wait.
            try {
                await expandButtons[0].click();
                // Wait for DOM update - simplistic wait
                await page.waitForTimeout(500);
            } catch (e) {
                console.log('Error clicking expand button, retrying...', e.message);
                await page.waitForTimeout(500);
            }
        }
    }

    console.log(' extracting tree data...');

    const treeData = await page.evaluate(() => {
        // Helper to count spaces for level
        const lis = document.querySelectorAll('.doc-sidebar nav .tea-tree ul li.tea-tree__node');
        const flatList = [];

        lis.forEach(li => {
            const contentDiv = li.querySelector('.tea-tree__node-content');
            if (!contentDiv) return;

            const spaceCount = contentDiv.querySelectorAll('.tea-tree__space').length;
            const link = contentDiv.querySelector('.tea-tree__label a');
            const title = link ? link.innerText.trim() : 'Unknown';
            const href = link ? link.getAttribute('href') : '';

            flatList.push({
                title,
                href,
                level: spaceCount
            });
        });
        return flatList;
    });

    // Reconstruct hierarchy
    const root = { title: 'root', children: [] };
    const stack = [root]; // Stack of parent nodes. index 0 = root (-1 level approx)

    // Since level starts at 0 for top items
    // stack[0] is root (virtual)
    // stack[1] should be level 0 item

    treeData.forEach(item => {
        const node = { title: item.title, href: item.href, children: [] };

        // Determine parent based on level.
        // Level 0 means direct child of root.
        // If item.level is 0, we want stack length to be 1 (so parent is stack[0])
        // If item.level is 1, we want stack length to be 2 (parent is stack[1])

        while (stack.length > item.level + 1) {
            stack.pop();
        }

        const parent = stack[stack.length - 1];
        parent.children.push(node);
        stack.push(node);
    });

    // Output JSON
    fs.writeFileSync('sidebar_tree.json', JSON.stringify(root.children, null, 2));

    // Output Markdown List
    function toMarkdown(nodes, depth = 0) {
        let md = '';
        const indent = '  '.repeat(depth);
        nodes.forEach(node => {
            const url = node.href.startsWith('http') ? node.href : `https://tcmpp.qq.com${node.href}`;
            md += `${indent}- [${node.title}](${url})\n`;
            if (node.children.length > 0) {
                md += toMarkdown(node.children, depth + 1);
            }
        });
        return md;
    }

    const mdContent = toMarkdown(root.children);
    fs.writeFileSync('sidebar_tree.md', mdContent);

    console.log('Done. Saved to sidebar_tree.json and sidebar_tree.md');

    await browser.close();
})();
