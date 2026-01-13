const fs = require('fs');
const path = require('path');

const json = require('./sidebar_tree.json');
const OUTPUT_DIR = path.resolve(__dirname, 'documentation_archive');

function sanitizeName(name) {
    return name.replace(/[<>:"/\\|?*]+/g, '-').trim();
}

function checkNode(node, parentPath, allPages, missingPages) {
    const sanitizedTitle = sanitizeName(node.title);
    const currentPath = path.join(parentPath, sanitizedTitle);
    const indexPath = path.join(currentPath, 'index.html');
    
    const pageInfo = {
        title: node.title,
        href: node.href,
        path: indexPath
    };
    
    allPages.push(pageInfo);
    
    if (!fs.existsSync(indexPath)) {
        missingPages.push(pageInfo);
    }
    
    if (node.children) {
        for (const child of node.children) {
            checkNode(child, currentPath, allPages, missingPages);
        }
    }
}

const allPages = [];
const missingPages = [];

json.forEach(node => {
    checkNode(node, OUTPUT_DIR, allPages, missingPages);
});

console.log('='.repeat(80));
console.log('DOWNLOAD VERIFICATION REPORT');
console.log('='.repeat(80));
console.log(`Total pages expected: ${allPages.length}`);
console.log(`Total pages downloaded: ${allPages.length - missingPages.length}`);
console.log(`Missing pages: ${missingPages.length}`);
console.log('='.repeat(80));

if (missingPages.length > 0) {
    console.log('\nMISSING PAGES:');
    console.log('-'.repeat(80));
    missingPages.forEach((page, index) => {
        console.log(`\n${index + 1}. ${page.title}`);
        console.log(`   URL: https://tcmpp.qq.com${page.href}`);
        console.log(`   Expected path: ${page.path}`);
    });
} else {
    console.log('\n✓ ALL PAGES SUCCESSFULLY DOWNLOADED!');
}

console.log('\n' + '='.repeat(80));
