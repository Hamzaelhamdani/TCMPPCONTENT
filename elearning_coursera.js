// Learning data and user progress
let courses = [];
let currentCourse = null;
let currentModule = null;
let userProgress = loadProgress();

// Initialize
async function init() {
    try {
        const response = await fetch('sidebar_tree.json');
        const data = await response.json();
        
        // Transform data into courses structure
        courses = transformToCourses(data);
        
        // Auto-open the first course
        if (courses.length > 0) {
            openCourse(courses[0].id);
        }
        
    } catch (error) {
        console.error('Error loading data:', error);
        document.getElementById('course-title').textContent = 'Erreur de chargement';
    }
}

// Transform sidebar tree into course structure
function transformToCourses(data) {
    const coursesList = [];
    
    const tcmppCourse = {
        id: 'tcmpp-course',
        title: 'Formation TCMPP',
        provider: 'Orange Digital Center',
        description: 'Formation complete sur le developpement TCMPP',
        sections: data,
        totalModules: countAllModules(data),
        estimatedHours: Math.ceil(countAllModules(data) * 20 / 60)
    };
    
    coursesList.push(tcmppCourse);
    return coursesList;
}

function countAllModules(data) {
    let count = 0;
    data.forEach(section => {
        count += countModulesInSection(section);
    });
    return count;
}

function countModulesInSection(section) {
    let count = section.href ? 1 : 0;
    if (section.children) {
        section.children.forEach(child => {
            count += countModulesInSection(child);
        });
    }
    return count;
}

function getCompletedModulesCount(course) {
    let count = 0;
    course.sections.forEach(section => {
        count += getCompletedInSection(section);
    });
    return count;
}

function getCompletedInSection(section) {
    let count = 0;
    if (section.href) {
        const id = section.href.replace('/', '');
        if (userProgress.completed.includes(id)) count++;
    }
    if (section.children) {
        section.children.forEach(child => {
            count += getCompletedInSection(child);
        });
    }
    return count;
}

// Open course
function openCourse(courseId) {
    currentCourse = courses.find(c => c.id === courseId);
    if (!currentCourse) return;
    
    // Update left sidebar header - using correct IDs from HTML
    const titleEl = document.getElementById('course-title');
    const providerEl = document.getElementById('course-provider');
    
    if (titleEl) titleEl.textContent = currentCourse.title;
    if (providerEl) providerEl.textContent = currentCourse.provider;
    
    // Render modules list
    renderModulesList();
    
    // Update progress widget
    updateProgressWidget();
    
    // Show welcome message in center
    showCourseOverview();
}

// Render modules list in left sidebar
function renderModulesList() {
    const container = document.getElementById('modules-list');
    if (!container) {
        console.error('modules-list container not found');
        return;
    }
    
    container.innerHTML = '';
    
    if (!currentCourse || !currentCourse.sections) return;
    
    currentCourse.sections.forEach((section, index) => {
        const sectionEl = createModuleSectionElement(section, index);
        container.appendChild(sectionEl);
    });
}

function createModuleSectionElement(section, index) {
    const div = document.createElement('div');
    div.className = 'module-section expanded';
    
    div.innerHTML = `
        <div class="module-section-header" onclick="toggleModuleSection(${index})">
            <span>${section.title}</span>
            <span class="section-expand-icon">-</span>
        </div>
        <div class="module-items">
            ${renderModuleItems(section)}
        </div>
    `;
    
    return div;
}

function renderModuleItems(section, level = 0) {
    let html = '';
    
    // If section has direct href, render it as a module item
    if (section.href) {
        const id = section.href.replace('/', '');
        const isCompleted = userProgress.completed.includes(id);
        const isActive = currentModule && currentModule.id === id;
        
        html += `
            <div class="module-item ${isCompleted ? 'completed' : ''} ${isActive ? 'active' : ''}" 
                 onclick="openModule('${id}')" style="padding-left: ${16 + (level * 16)}px">
                <div class="module-icon">${isCompleted ? '✓' : '○'}</div>
                <div class="module-info">
                    <div class="module-info-title">${section.title}</div>
                    <div class="module-info-meta">~20 min</div>
                </div>
            </div>
        `;
    }
    
    // Render children
    if (section.children && section.children.length > 0) {
        section.children.forEach(child => {
            html += renderModuleItems(child, level + 1);
        });
    }
    
    return html;
}

function toggleModuleSection(index) {
    const sections = document.querySelectorAll('.module-section');
    if (sections[index]) {
        sections[index].classList.toggle('expanded');
        const icon = sections[index].querySelector('.section-expand-icon');
        if (icon) {
            icon.textContent = sections[index].classList.contains('expanded') ? '-' : '+';
        }
    }
}

// Open module
function openModule(moduleId) {
    const moduleData = findModuleById(currentCourse.sections, moduleId);
    if (!moduleData) return;
    
    currentModule = { id: moduleId, data: moduleData };
    
    // Update active state in left sidebar
    document.querySelectorAll('.module-item').forEach(item => {
        item.classList.remove('active');
    });
    
    const clickedItem = document.querySelector(`.module-item[onclick*="${moduleId}"]`);
    if (clickedItem) {
        clickedItem.classList.add('active');
    }
    
    // Render module content in center
    renderModuleContent();
}

function renderModuleContent() {
    const titleEl = document.getElementById('content-title');
    const bodyEl = document.getElementById('content-body');
    const breadcrumbEl = document.getElementById('breadcrumb');
    
    const isCompleted = userProgress.completed.includes(currentModule.id);
    
    if (breadcrumbEl) {
        breadcrumbEl.innerHTML = `<a href="#" onclick="showCourseOverview(); return false;">Accueil</a> > ${currentModule.data.title}`;
    }
    
    if (titleEl) {
        titleEl.textContent = currentModule.data.title;
    }
    
    if (bodyEl) {
        bodyEl.innerHTML = `
            <iframe src="/${currentModule.id}" style="width: 100%; height: 500px; border: 1px solid #ddd; border-radius: 8px;"></iframe>
            <div class="module-actions" style="margin-top: 20px; display: flex; gap: 16px;">
                <button class="btn-secondary" onclick="window.open('/${currentModule.id}', '_blank')">Ouvrir dans un nouvel onglet</button>
                <button class="btn-primary" onclick="markComplete()">
                    ${isCompleted ? 'Complete ✓' : 'Marquer comme complete'}
                </button>
            </div>
        `;
    }
}

function markComplete() {
    if (!currentModule) return;
    
    if (!userProgress.completed.includes(currentModule.id)) {
        userProgress.completed.push(currentModule.id);
        saveProgress();
        
        // Update UI
        renderModulesList();
        renderModuleContent();
        updateProgressWidget();
    }
}

// Update progress widget
function updateProgressWidget() {
    if (!currentCourse) return;
    
    const completed = getCompletedModulesCount(currentCourse);
    const total = currentCourse.totalModules;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    
    const percentEl = document.getElementById('progress-percent');
    const textEl = document.getElementById('progress-text');
    const circleEl = document.getElementById('progress-circle');
    
    if (percentEl) percentEl.textContent = percent + '%';
    if (textEl) textEl.textContent = `${completed} sur ${total} modules completes`;
    
    // Update SVG circle
    if (circleEl) {
        const circumference = 2 * Math.PI * 54; // r=54
        const offset = circumference - (percent / 100) * circumference;
        circleEl.style.strokeDasharray = circumference;
        circleEl.style.strokeDashoffset = offset;
    }
}

// Show course overview
function showCourseOverview() {
    const titleEl = document.getElementById('content-title');
    const bodyEl = document.getElementById('content-body');
    const breadcrumbEl = document.getElementById('breadcrumb');
    
    if (breadcrumbEl) breadcrumbEl.textContent = 'Accueil';
    if (titleEl) titleEl.textContent = currentCourse ? currentCourse.title : 'Bienvenue';
    
    if (bodyEl && currentCourse) {
        bodyEl.innerHTML = `
            <p style="color: #666; margin-bottom: 24px;">${currentCourse.description}</p>
            <div style="display: flex; gap: 24px; margin-bottom: 32px;">
                <div style="padding: 16px 24px; background: #fff3e6; border-radius: 8px;">
                    <strong style="color: #FF6600; font-size: 24px;">${currentCourse.totalModules}</strong>
                    <p style="color: #666; margin: 0;">modules</p>
                </div>
                <div style="padding: 16px 24px; background: #fff3e6; border-radius: 8px;">
                    <strong style="color: #FF6600; font-size: 24px;">${currentCourse.estimatedHours}h</strong>
                    <p style="color: #666; margin: 0;">estimees</p>
                </div>
            </div>
            <p>Selectionnez un module dans le menu de gauche pour commencer.</p>
        `;
    }
}

// Find module by ID
function findModuleById(sections, id) {
    for (let section of sections) {
        if (section.href && section.href.replace('/', '') === id) {
            return section;
        }
        if (section.children) {
            const found = findModuleById(section.children, id);
            if (found) return found;
        }
    }
    return null;
}

// Progress management
function loadProgress() {
    const saved = localStorage.getItem('orange_academy_progress');
    if (saved) {
        return JSON.parse(saved);
    }
    return {
        completed: [],
        quizzes: {},
        currentCourse: null
    };
}

function saveProgress() {
    localStorage.setItem('orange_academy_progress', JSON.stringify(userProgress));
}

// Initialize on load
document.addEventListener('DOMContentLoaded', init);
