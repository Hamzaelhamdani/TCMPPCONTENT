const fs = require('fs');
const path = require('path');

const sidebarTree = require('./sidebar_tree.json');
const OUTPUT_DIR = path.resolve(__dirname, 'documentation_archive');

function sanitizeName(name) {
    return name.replace(/[<>:"/\\|?*]+/g, '-').trim();
}

// Analyze each page to check if it has real content
function analyzePage(filePath) {
    if (!fs.existsSync(filePath)) {
        return { hasContent: false, size: 0, status: 'missing' };
    }
    
    const content = fs.readFileSync(filePath, 'utf-8');
    const size = content.length;
    
    // Check for actual content indicators
    const hasArticle = content.includes('<article') || content.includes('class="article"');
    const hasContent = content.includes('class="doc-content"') || content.includes('class="content"');
    const isSubstantial = size > 10000; // More than 10KB suggests real content
    
    const status = isSubstantial ? 'complete' : (size > 5000 ? 'partial' : 'empty');
    
    return {
        hasContent: hasArticle || hasContent || isSubstantial,
        size,
        status
    };
}

function buildTreeWithStatus(node, parentPath, depth = 0) {
    const sanitizedTitle = sanitizeName(node.title);
    const currentPath = path.join(parentPath, sanitizedTitle);
    const indexPath = path.join(currentPath, 'index.html');
    const id = node.href.replace('/', '');
    
    const analysis = analyzePage(indexPath);
    
    const result = {
        id,
        title: node.title,
        href: node.href,
        path: path.relative(OUTPUT_DIR, currentPath).replace(/\\/g, '/'),
        depth,
        status: analysis.status,
        size: analysis.size,
        children: []
    };
    
    if (node.children && node.children.length > 0) {
        result.children = node.children.map(child => 
            buildTreeWithStatus(child, currentPath, depth + 1)
        );
    }
    
    return result;
}

console.log('Analyzing documentation structure...');

const treeWithStatus = sidebarTree.map(node => 
    buildTreeWithStatus(node, OUTPUT_DIR)
);

// Generate statistics
function countStats(nodes) {
    let stats = { complete: 0, partial: 0, empty: 0, missing: 0, total: 0 };
    
    function count(node) {
        stats.total++;
        stats[node.status]++;
        node.children.forEach(count);
    }
    
    nodes.forEach(count);
    return stats;
}

const stats = countStats(treeWithStatus);

console.log('\nDocumentation Statistics:');
console.log('========================');
console.log(`Total pages: ${stats.total}`);
console.log(`Complete (>10KB): ${stats.complete} (${(stats.complete/stats.total*100).toFixed(1)}%)`);
console.log(`Partial (5-10KB): ${stats.partial} (${(stats.partial/stats.total*100).toFixed(1)}%)`);
console.log(`Empty (<5KB): ${stats.empty} (${(stats.empty/stats.total*100).toFixed(1)}%)`);
console.log(`Missing: ${stats.missing}`);

// Save the analyzed tree
const outputPath = path.join(__dirname, 'documentation_tree_with_status.json');
fs.writeFileSync(outputPath, JSON.stringify({
    stats,
    tree: treeWithStatus,
    generatedAt: new Date().toISOString()
}, null, 2));

console.log(`\nAnalysis saved to: ${outputPath}`);
