// Load documentation tree with status
let documentationTree = null;
let currentNode = null;

// Initialize the platform
async function init() {
    try {
        const response = await fetch('documentation_tree_with_status.json');
        const data = await response.json();
        documentationTree = data;
        
        updateStats(data.stats);
        renderTree(data.tree);
        setupEventListeners();
        
        console.log('Platform initialized successfully');
    } catch (error) {
        console.error('Error loading documentation tree:', error);
        document.getElementById('treeContainer').innerHTML = 
            '<div class="loading">Erreur de chargement des données</div>';
    }
}

// Update statistics in header
function updateStats(stats) {
    document.getElementById('totalPages').textContent = stats.total;
    document.getElementById('completePages').textContent = stats.complete;
    document.getElementById('partialPages').textContent = stats.partial;
}

// Render the tree structure
function renderTree(tree) {
    const container = document.getElementById('treeContainer');
    container.innerHTML = tree.map(node => renderNode(node)).join('');
}

// Render a single tree node
function renderNode(node, isRoot = true) {
    const hasChildren = node.children && node.children.length > 0;
    const icon = hasChildren ? '📁' : '📄';
    const toggleClass = hasChildren ? 'has-children collapsed' : '';
    const childrenHtml = hasChildren ? 
        `<div class="tree-children" data-node-id="${node.id}">
            ${node.children.map(child => renderNode(child, false)).join('')}
        </div>` : '';
    
    return `
        <div class="tree-node" data-node-id="${node.id}" data-depth="${node.depth}">
            <div class="tree-node-content" onclick="handleNodeClick('${node.id}')">
                <span class="tree-toggle ${toggleClass}" onclick="toggleNode(event, '${node.id}')"></span>
                <span class="tree-icon">${icon}</span>
                <span class="tree-label" title="${node.title}">${node.title}</span>
                <span class="status-badge ${node.status}"></span>
            </div>
            ${childrenHtml}
        </div>
    `;
}

// Handle node click
function handleNodeClick(nodeId) {
    const node = findNodeById(nodeId);
    if (!node) return;
    
    // Update active state
    document.querySelectorAll('.tree-node-content').forEach(el => {
        el.classList.remove('active');
    });
    event.currentTarget.classList.add('active');
    
    // Update breadcrumb
    updateBreadcrumb(node);
    
    // Load content
    loadContent(node);
    
    currentNode = node;
}

// Toggle node expansion
function toggleNode(event, nodeId) {
    event.stopPropagation();
    
    const toggle = event.currentTarget;
    const childrenContainer = document.querySelector(`.tree-children[data-node-id="${nodeId}"]`);
    
    if (!childrenContainer) return;
    
    if (toggle.classList.contains('collapsed')) {
        toggle.classList.remove('collapsed');
        toggle.classList.add('expanded');
        childrenContainer.classList.add('expanded');
    } else {
        toggle.classList.add('collapsed');
        toggle.classList.remove('expanded');
        childrenContainer.classList.remove('expanded');
    }
}

// Find node by ID
function findNodeById(id, nodes = documentationTree.tree) {
    for (const node of nodes) {
        if (node.id === id) return node;
        if (node.children) {
            const found = findNodeById(id, node.children);
            if (found) return found;
        }
    }
    return null;
}

// Get node path for breadcrumb
function getNodePath(nodeId) {
    const path = [];
    
    function findPath(nodes, targetId, currentPath = []) {
        for (const node of nodes) {
            const newPath = [...currentPath, node];
            if (node.id === targetId) {
                return newPath;
            }
            if (node.children) {
                const found = findPath(node.children, targetId, newPath);
                if (found) return found;
            }
        }
        return null;
    }
    
    return findPath(documentationTree.tree, nodeId) || [];
}

// Update breadcrumb
function updateBreadcrumb(node) {
    const path = getNodePath(node.id);
    const breadcrumb = document.getElementById('breadcrumb');
    
    breadcrumb.innerHTML = `
        <span class="breadcrumb-item" onclick="loadWelcome()" style="cursor: pointer;">Accueil</span>
        ${path.map(n => `<span class="breadcrumb-item">${n.title}</span>`).join('')}
    `;
}

// Load content in iframe
function loadContent(node) {
    const iframe = document.getElementById('contentFrame');
    const url = `/${node.id}`;
    
    // Show loading state
    iframe.style.opacity = '0.5';
    
    iframe.src = url;
    
    iframe.onload = () => {
        iframe.style.opacity = '1';
    };
}

// Load welcome page
function loadWelcome() {
    const iframe = document.getElementById('contentFrame');
    iframe.src = 'welcome.html';
    document.getElementById('breadcrumb').innerHTML = '<span class="breadcrumb-item">Accueil</span>';
    document.querySelectorAll('.tree-node-content').forEach(el => {
        el.classList.remove('active');
    });
}

// Search functionality
function handleSearch(query) {
    const lowerQuery = query.toLowerCase();
    
    if (!query) {
        // Clear search highlights
        document.querySelectorAll('.tree-node-content').forEach(el => {
            el.classList.remove('search-highlight', 'search-match');
            el.style.display = '';
        });
        document.querySelectorAll('.tree-node').forEach(el => {
            el.style.display = '';
        });
        return;
    }
    
    // Search and highlight
    let firstMatch = null;
    
    document.querySelectorAll('.tree-node').forEach(nodeEl => {
        const nodeId = nodeEl.getAttribute('data-node-id');
        const node = findNodeById(nodeId);
        const content = nodeEl.querySelector('.tree-node-content');
        
        if (node && node.title.toLowerCase().includes(lowerQuery)) {
            content.classList.add('search-highlight');
            nodeEl.style.display = '';
            
            // Expand parent nodes
            expandToNode(nodeId);
            
            if (!firstMatch) {
                firstMatch = content;
            }
        } else {
            content.classList.remove('search-highlight');
        }
    });
    
    // Scroll to first match
    if (firstMatch) {
        firstMatch.scrollIntoView({ behavior: 'smooth', block: 'center' });
        firstMatch.classList.add('search-match');
        setTimeout(() => firstMatch.classList.remove('search-match'), 1000);
    }
}

// Expand nodes to show a specific node
function expandToNode(nodeId) {
    const path = getNodePath(nodeId);
    
    path.forEach(node => {
        const toggle = document.querySelector(`.tree-toggle[onclick*="${node.id}"]`);
        const childrenContainer = document.querySelector(`.tree-children[data-node-id="${node.id}"]`);
        
        if (toggle && childrenContainer && toggle.classList.contains('collapsed')) {
            toggle.classList.remove('collapsed');
            toggle.classList.add('expanded');
            childrenContainer.classList.add('expanded');
        }
    });
}

// Expand all nodes
function expandAll() {
    document.querySelectorAll('.tree-toggle.collapsed').forEach(toggle => {
        toggle.classList.remove('collapsed');
        toggle.classList.add('expanded');
    });
    document.querySelectorAll('.tree-children').forEach(children => {
        children.classList.add('expanded');
    });
}

// Collapse all nodes
function collapseAll() {
    document.querySelectorAll('.tree-toggle.expanded').forEach(toggle => {
        toggle.classList.add('collapsed');
        toggle.classList.remove('expanded');
    });
    document.querySelectorAll('.tree-children').forEach(children => {
        children.classList.remove('expanded');
    });
}

// Toggle sidebar
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const showBtn = document.getElementById('showSidebar');
    
    sidebar.classList.toggle('hidden');
    showBtn.style.display = sidebar.classList.contains('hidden') ? 'block' : 'none';
}

// Setup event listeners
function setupEventListeners() {
    // Search
    const searchInput = document.getElementById('searchInput');
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => handleSearch(e.target.value), 300);
    });
    
    // Expand/Collapse buttons
    document.getElementById('expandAll').addEventListener('click', expandAll);
    document.getElementById('collapseAll').addEventListener('click', collapseAll);
    
    // Toggle sidebar
    document.getElementById('toggleSidebar').addEventListener('click', toggleSidebar);
    document.getElementById('showSidebar').addEventListener('click', toggleSidebar);
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.key === 'f') {
            e.preventDefault();
            searchInput.focus();
        }
        if (e.ctrlKey && e.key === 'b') {
            e.preventDefault();
            toggleSidebar();
        }
    });
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
