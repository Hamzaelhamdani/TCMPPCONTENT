const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 8080;
const ROOT_DIR = __dirname;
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
    
    const id = node.href.replace('/', '');
    idToPathMap.set(id, indexPath);
    idToPathMap.set(node.href, indexPath);
    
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
    '.html': 'text/html; charset=utf-8',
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

const server = http.createServer((req, res) => {
    let parsedUrl = url.parse(req.url, true);
    let pathname = decodeURIComponent(parsedUrl.pathname);
    
    // Root path serves elearning.html
    if (pathname === '/' || pathname === '/index.html') {
        serveFile(res, path.join(ROOT_DIR, 'elearning.html'));
        return;
    }
    
    // Serve platform files (including both old and new files)
    if (pathname === '/platform.css' || pathname === '/platform.js' || 
        pathname === '/elearning.css' || pathname === '/elearning.js' ||
        pathname === '/elearning_coursera.css' || pathname === '/elearning_coursera.js' ||
        pathname === '/welcome.html' || pathname === '/documentation_tree_with_status.json' ||
        pathname === '/sidebar_tree.json') {
        serveFile(res, path.join(ROOT_DIR, pathname.slice(1)));
        return;
    }
    
    // Check if this is an ID-based documentation request
    const idMatch = pathname.match(/^\/(\d+)$/);
    if (idMatch) {
        const id = idMatch[1];
        const mappedPath = idToPathMap.get(id);
        
        if (mappedPath && fs.existsSync(mappedPath)) {
            serveFile(res, mappedPath);
            return;
        }
    }
    
    // Regular file serving from documentation_archive
    let filePath = path.join(DOCS_DIR, pathname.slice(1));
    
    // Security check
    const resolvedPath = path.resolve(filePath);
    const resolvedDocsDir = path.resolve(DOCS_DIR);
    const resolvedRootDir = path.resolve(ROOT_DIR);
    
    if (!resolvedPath.startsWith(resolvedDocsDir) && !resolvedPath.startsWith(resolvedRootDir)) {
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
            res.writeHead(404, { 'Content-Type': 'text/plain' });
            res.end('404 Not Found');
            return;
        }
    }

    serveFile(res, filePath);
});

function serveFile(res, filePath) {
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
}

server.listen(PORT, () => {
    console.log('='.repeat(80));
    console.log('📚 TCMPP Documentation Platform Started');
    console.log('='.repeat(80));
    console.log(`\n🌐 Platform URL: http://localhost:${PORT}/`);
    console.log(`📁 Documentation: ${DOCS_DIR}`);
    console.log(`🔗 Mapped pages: ${idToPathMap.size / 2}`);
    console.log(`\n✨ Features:`);
    console.log(`   • Interactive tree navigation`);
    console.log(`   • Search functionality`);
    console.log(`   • Content status indicators`);
    console.log(`   • Responsive design`);
    console.log(`\n⌨️  Keyboard shortcuts:`);
    console.log(`   • Ctrl+F: Search`);
    console.log(`   • Ctrl+B: Toggle sidebar\n`);
    console.log('Press Ctrl+C to stop the server');
    console.log('='.repeat(80));
});
