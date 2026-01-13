const fs = require('fs');
const path = require('path');

const DOCS_DIR = path.resolve(__dirname, 'documentation_archive');
const BASE_URL = 'https://tcmpp.qq.com';

let filesProcessed = 0;
let filesModified = 0;

function fixHtmlContent(htmlContent) {
    let modified = htmlContent;
    
    // 1. Fix image paths - make them absolute
    modified = modified.replace(
        /src="\/resources\//g,
        `src="${BASE_URL}/resources/`
    );
    
    // 2. Fix other asset paths
    modified = modified.replace(
        /href="\.\/assets\//g,
        `href="${BASE_URL}/assets/`
    );
    modified = modified.replace(
        /src="\.\/assets\//g,
        `src="${BASE_URL}/assets/`
    );
    
    // 3. Inject custom CSS for better content rendering
    const customCSS = `
    <style>
        /* Better content rendering */
        body {
            background: #f8f9fa !important;
        }
        
        .article, .doc-content, main {
            max-width: 1000px;
            margin: 0 auto;
            padding: 40px 20px;
            background: white;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            border-radius: 8px;
        }
        
        /* Headers */
        h1, h2, h3, h4, h5, h6 {
            color: #2c3e50;
            margin-top: 24px;
            margin-bottom: 16px;
            font-weight: 600;
            line-height: 1.4;
        }
        
        h1 { font-size: 32px; border-bottom: 2px solid #0066cc; padding-bottom: 12px; }
        h2 { font-size: 26px; border-bottom: 1px solid #e1e4e8; padding-bottom: 8px; }
        h3 { font-size: 22px; }
        h4 { font-size: 18px; }
        
        /* Paragraphs */
        p, div[data-slate-node="element"] {
            line-height: 1.8;
            margin-bottom: 16px;
            color: #333;
        }
        
        /* Code blocks */
        pre, .code-block {
            background: #2d2d2d !important;
            color: #f8f8f2 !important;
            padding: 20px !important;
            border-radius: 8px !important;
            overflow-x: auto !important;
            margin: 20px 0 !important;
            font-family: 'Courier New', Consolas, Monaco, monospace !important;
            font-size: 14px !important;
            line-height: 1.6 !important;
        }
        
        /* Inline code */
        code {
            background: #f6f8fa;
            color: #d73a49;
            padding: 2px 6px;
            border-radius: 3px;
            font-family: 'Courier New', Consolas, Monaco, monospace;
            font-size: 13px;
        }
        
        pre code {
            background: transparent;
            color: #f8f8f2;
            padding: 0;
        }
        
        /* Tables */
        table {
            width: 100%;
            border-collapse: collapse;
            margin: 24px 0;
            background: white;
        }
        
        th, td {
            border: 1px solid #dfe2e5;
            padding: 12px 16px;
            text-align: left;
        }
        
        th {
            background: #f6f8fa;
            font-weight: 600;
            color: #24292e;
        }
        
        tr:nth-child(even) {
            background: #f9fafb;
        }
        
        /* Images */
        img {
            max-width: 100%;
            height: auto;
            border-radius: 8px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            margin: 20px 0;
            display: block;
        }
        
        .image-container {
            text-align: center;
            margin: 30px 0;
        }
        
        /* Links */
        a {
            color: #0066cc;
            text-decoration: none;
            border-bottom: 1px solid transparent;
            transition: all 0.2s;
        }
        
        a:hover {
            border-bottom-color: #0066cc;
        }
        
        /* Lists */
        ul, ol {
            margin: 16px 0;
            padding-left: 32px;
        }
        
        li {
            margin: 8px 0;
            line-height: 1.8;
        }
        
        /* Blockquotes */
        blockquote {
            border-left: 4px solid #0066cc;
            padding-left: 20px;
            margin: 20px 0;
            color: #666;
            font-style: italic;
        }
        
        /* Copy button styling */
        .code-block-toolbar {
            background: #1e1e1e;
            border-radius: 8px 8px 0 0;
            padding: 8px;
        }
        
        .code-block-toolbar__btn {
            background: rgba(255,255,255,0.1);
            border: none;
            padding: 6px 12px;
            border-radius: 4px;
            color: #ccc;
            cursor: pointer;
            transition: all 0.2s;
        }
        
        .code-block-toolbar__btn:hover {
            background: rgba(255,255,255,0.2);
        }
        
        /* Rich text editor content */
        .tea-editable {
            font-size: 16px;
            line-height: 1.8;
        }
        
        /* Remove extra margins */
        .tea-editable > div:first-child {
            margin-top: 0;
        }
        
        .tea-editable > div:last-child {
            margin-bottom: 0;
        }
        
        /* Anchor links */
        .anchor-element h2::before,
        .anchor-element h3::before {
            content: "# ";
            color: #0066cc;
            opacity: 0;
            transition: opacity 0.2s;
        }
        
        .anchor-element h2:hover::before,
        .anchor-element h3:hover::before {
            opacity: 1;
        }
    </style>
    `;
    
    // Insert custom CSS before </head>
    if (modified.includes('</head>')) {
        modified = modified.replace('</head>', customCSS + '</head>');
    }
    
    return modified;
}

function processFile(filePath) {
    filesProcessed++;
    
    try {
        const content = fs.readFileSync(filePath, 'utf-8');
        const fixed = fixHtmlContent(content);
        
        if (fixed !== content) {
            fs.writeFileSync(filePath, fixed, 'utf-8');
            filesModified++;
            
            if (filesModified % 50 === 0) {
                console.log(`Processed ${filesModified} files...`);
            }
        }
    } catch (error) {
        console.error(`Error processing ${filePath}:`, error.message);
    }
}

function processDirectory(dir) {
    const items = fs.readdirSync(dir);
    
    items.forEach(item => {
        const fullPath = path.join(dir, item);
        const stat = fs.statSync(fullPath);
        
        if (stat.isDirectory()) {
            processDirectory(fullPath);
        } else if (item === 'index.html') {
            processFile(fullPath);
        }
    });
}

console.log('='.repeat(80));
console.log('FIXING HTML CONTENT AND IMAGES');
console.log('='.repeat(80));
console.log(`Processing directory: ${DOCS_DIR}\n`);

const startTime = Date.now();
processDirectory(DOCS_DIR);
const duration = ((Date.now() - startTime) / 1000).toFixed(2);

console.log('\n' + '='.repeat(80));
console.log('PROCESSING COMPLETE!');
console.log('='.repeat(80));
console.log(`Files processed: ${filesProcessed}`);
console.log(`Files modified: ${filesModified}`);
console.log(`Duration: ${duration}s`);
console.log('='.repeat(80));
console.log('\nChanges applied:');
console.log('✓ Fixed image paths (now pointing to tcmpp.qq.com)');
console.log('✓ Fixed asset paths');
console.log('✓ Injected custom CSS for better rendering');
console.log('✓ Improved code block styling');
console.log('✓ Enhanced typography and spacing');
console.log('='.repeat(80));
