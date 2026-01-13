const fs = require('fs');
const path = require('path');

const sidebarTree = require('./sidebar_tree.json');
const OUTPUT_DIR = path.resolve(__dirname, 'documentation_archive');

// Build a map of href -> local path
const hrefToPathMap = new Map();

function sanitizeName(name) {
    return name.replace(/[<>:"/\\|?*]+/g, '-').trim();
}

function buildMap(node, parentPath) {
    const sanitizedTitle = sanitizeName(node.title);
    const currentPath = path.join(parentPath, sanitizedTitle);
    const relativePath = path.relative(OUTPUT_DIR, currentPath).replace(/\\/g, '/');
    
    // Map both the href and the ID
    hrefToPathMap.set(node.href, '/' + relativePath);
    const id = node.href.replace('/', '');
    hrefToPathMap.set('/' + id, '/' + relativePath);
    
    if (node.children) {
        for (const child of node.children) {
            buildMap(child, currentPath);
        }
    }
}

// Build the mapping
sidebarTree.forEach(node => buildMap(node, OUTPUT_DIR));

console.log(`Built map with ${hrefToPathMap.size} entries`);

// Function to fix links in a single HTML file
function fixLinksInFile(filePath) {
    try {
        let html = fs.readFileSync(filePath, 'utf-8');
        let modified = false;
        
        // Replace all links in the HTML
        hrefToPathMap.forEach((localPath, originalHref) => {
            // Match href="/ID" or href="https://tcmpp.qq.com/ID"
            const patterns = [
                new RegExp(`href="${originalHref.replace(/\//g, '\\/')}"`, 'g'),
                new RegExp(`href="https://tcmpp\\.qq\\.com${originalHref.replace(/\//g, '\\/')}"`, 'g'),
                new RegExp(`href='${originalHref.replace(/\//g, '\\/')}'`, 'g'),
                new RegExp(`href='https://tcmpp\\.qq\\.com${originalHref.replace(/\//g, '\\/')}'`, 'g')
            ];
            
            patterns.forEach(pattern => {
                const newHtml = html.replace(pattern, `href="${localPath}"`);
                if (newHtml !== html) {
                    modified = true;
                    html = newHtml;
                }
            });
        });
        
        // Also fix any remaining tcmpp.qq.com links to be relative
        if (html.includes('tcmpp.qq.com')) {
            html = html.replace(/https?:\/\/tcmpp\.qq\.com\//g, '/');
            modified = true;
        }
        
        if (modified) {
            fs.writeFileSync(filePath, html, 'utf-8');
            return true;
        }
        return false;
    } catch (error) {
        console.error(`Error processing ${filePath}:`, error.message);
        return false;
    }
}

// Recursively process all HTML files
function processDirectory(dirPath) {
    let filesProcessed = 0;
    let filesModified = 0;
    
    function scanDir(dir) {
        const items = fs.readdirSync(dir);
        
        items.forEach(item => {
            const fullPath = path.join(dir, item);
            const stat = fs.statSync(fullPath);
            
            if (stat.isDirectory()) {
                scanDir(fullPath);
            } else if (item.endsWith('.html')) {
                filesProcessed++;
                if (fixLinksInFile(fullPath)) {
                    filesModified++;
                    if (filesModified % 50 === 0) {
                        console.log(`Processed ${filesModified} files...`);
                    }
                }
            }
        });
    }
    
    scanDir(dirPath);
    return { processed: filesProcessed, modified: filesModified };
}

console.log('Starting link fixing process...');
console.log('='.repeat(80));

const result = processDirectory(OUTPUT_DIR);

console.log('='.repeat(80));
console.log('Link fixing complete!');
console.log(`Files processed: ${result.processed}`);
console.log(`Files modified: ${result.modified}`);
console.log('='.repeat(80));
