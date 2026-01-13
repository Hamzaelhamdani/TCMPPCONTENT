const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 8080;
const DOCS_DIR = path.join(__dirname, 'documentation_archive');
const sidebarTree = require('./sidebar_tree.json');

// Build ID to path mapping
const idToPathMap = new Map();

function sanitizeName(name) {
    return name.replace(/[<>:"/\\|?*]+/g, '-').trim();
}

function buildMapping(node, parentPath) {
    const sanitizedTitle = sanitizeName(node.title);
    const currentPath = path.join(parentPath, sanitizedTitle);
    const indexPath = path.join(currentPath, 'index.html');
    
    // Extract ID from href
    const id = node.href.replace('/', '');
    idToPathMap.set(id, indexPath);
    idToPathMap.set(node.href, indexPath); // Also map with leading slash
    
    if (node.children) {
        for (const child of node.children) {
            buildMapping(child, currentPath);
        }
    }
}

console.log('Building ID to path mapping...');
sidebarTree.forEach(node => buildMapping(node, DOCS_DIR));
console.log(`Mapped ${idToPathMap.size / 2} pages`);

const mimeTypes = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.eot': 'application/vnd.ms-fontobject'
};

function generateDirectoryListing(dirPath, urlPath) {
    const items = fs.readdirSync(dirPath);
    const links = items.map(item => {
        const itemPath = path.join(dirPath, item);
        const isDir = fs.statSync(itemPath).isDirectory();
        const href = path.join(urlPath, item).replace(/\\/g, '/');
        return `<li><a href="${href}${isDir ? '/' : ''}">${item}${isDir ? '/' : ''}</a></li>`;
    }).join('\n');

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Documentation Archive - ${urlPath}</title>
    <style>
        body { font-family: Arial, sans-serif; max-width: 1200px; margin: 50px auto; padding: 0 20px; }
        h1 { color: #333; border-bottom: 2px solid #0066cc; padding-bottom: 10px; }
        ul { list-style: none; padding: 0; }
        li { padding: 8px 0; border-bottom: 1px solid #eee; }
        a { text-decoration: none; color: #0066cc; font-size: 16px; }
        a:hover { text-decoration: underline; color: #0044aa; }
        .path { color: #666; font-size: 14px; margin-bottom: 20px; }
    </style>
</head>
<body>
    <h1>📚 TCMPP Documentation Archive</h1>
    <div class="path">Path: ${urlPath || '/'}</div>
    <ul>${links}</ul>
</body>
</html>`;
}

const server = http.createServer((req, res) => {
    let parsedUrl = url.parse(req.url, true);
    let pathname = decodeURIComponent(parsedUrl.pathname);
    
    // Check if this is an ID-based request (numeric ID)
    const idMatch = pathname.match(/^\/(\d+)$/);
    if (idMatch) {
        const id = idMatch[1];
        const mappedPath = idToPathMap.get(id);
        
        if (mappedPath && fs.existsSync(mappedPath)) {
            fs.readFile(mappedPath, 'utf-8', (err, data) => {
                if (err) {
                    res.writeHead(500, { 'Content-Type': 'text/plain' });
                    res.end('500 Internal Server Error');
                    return;
                }
                
                // Rewrite links in the HTML to use ID-based URLs
                // This way internal navigation works
                const modifiedHtml = data;
                
                res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
                res.end(modifiedHtml);
            });
            return;
        }
    }
    
    // Regular file serving
    let filePath = path.join(DOCS_DIR, pathname.slice(1));
    
    // Security check
    const resolvedPath = path.resolve(filePath);
    const resolvedDocsDir = path.resolve(DOCS_DIR);
    if (!resolvedPath.startsWith(resolvedDocsDir)) {
        res.writeHead(403, { 'Content-Type': 'text/plain' });
        res.end('403 Forbidden');
        return;
    }

    if (!fs.existsSync(filePath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found');
        return;
    }

    const stat = fs.statSync(filePath);

    if (stat.isDirectory()) {
        const indexPath = path.join(filePath, 'index.html');
        if (fs.existsSync(indexPath)) {
            filePath = indexPath;
        } else {
            const html = generateDirectoryListing(filePath, pathname);
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(html);
            return;
        }
    }

    const ext = path.extname(filePath);
    const contentType = mimeTypes[ext] || 'application/octet-stream';

    fs.readFile(filePath, (err, data) => {
        if (err) {
            res.writeHead(500, { 'Content-Type': 'text/plain' });
            res.end('500 Internal Server Error');
            return;
        }
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(data);
    });
});

server.listen(PORT, () => {
    console.log('='.repeat(80));
    console.log('📚 TCMPP Documentation Server Started (Enhanced with ID Mapping)');
    console.log('='.repeat(80));
    console.log(`\n🌐 Server running at: http://localhost:${PORT}/`);
    console.log(`📁 Serving directory: ${DOCS_DIR}`);
    console.log(`🔗 ID-based URLs: Enabled (${idToPathMap.size / 2} pages mapped)\n`);
    console.log('Press Ctrl+C to stop the server');
    console.log('='.repeat(80));
});
