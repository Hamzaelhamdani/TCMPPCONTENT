// Load learning data from sidebar_tree.json
let learningData = null;
let userProgress = loadProgress();
let currentModule = null;
let currentQuiz = null;
let quizAnswers = [];

// Initialize the app
async function init() {
    try {
        const response = await fetch('sidebar_tree.json');
        learningData = await response.json();
        
        renderCourses();
        renderProgress();
        updateStats();
        setupEventListeners();
    } catch (error) {
        console.error('Error loading learning data:', error);
    }
}

// Event Listeners
function setupEventListeners() {
    // Navigation
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const view = btn.dataset.view;
            switchView(view);
            
            document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });

    // Update final exam button
    updateFinalExamButton();
}

function switchView(view) {
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById(`${view}View`).classList.add('active');
    
    if (view === 'progress') {
        renderProgress();
    } else if (view === 'certificate') {
        updateCertificateView();
    }
}

// Render Courses
function renderCourses() {
    const container = document.getElementById('courseSections');
    container.innerHTML = '';
    
    learningData.forEach((section, sectionIndex) => {
        const sectionCard = createSectionCard(section, sectionIndex);
        container.appendChild(sectionCard);
    });
}

function createSectionCard(section, sectionIndex) {
    const card = document.createElement('div');
    card.className = 'section-card';
    
    const modules = countModules(section);
    const completed = countCompletedModules(section);
    
    card.innerHTML = `
        <div class="section-header" onclick="toggleSection(${sectionIndex})">
            <div class="section-title">
                <span class="section-icon">${getSectionIcon(section.title)}</span>
                <span>${section.title}</span>
            </div>
            <span class="section-expand">▼</span>
        </div>
        <div class="section-meta">
            <span>${modules.total} modules</span>
            <span>${completed} complétés</span>
            <span>~${Math.ceil(modules.total * 20)} min</span>
        </div>
        <div class="section-content">
            <div class="module-list" id="section-${sectionIndex}">
                ${renderModuleList(section, sectionIndex)}
            </div>
        </div>
    `;
    
    return card;
}

function renderModuleList(item, path = '') {
    let html = '';
    
    if (item.children && item.children.length > 0) {
        item.children.forEach((child, index) => {
            const childPath = `${path}-${index}`;
            // Extract ID from href (remove leading slash)
            const moduleId = child.href ? child.href.replace('/', '') : null;
            const isCompleted = moduleId ? userProgress.completed.includes(moduleId) : false;
            
            if (moduleId) {
                html += `
                    <div class="module-item ${isCompleted ? 'completed' : ''}" onclick="openModule('${moduleId}', '${childPath}')">
                        <div class="module-info-left">
                            <span class="module-status">${isCompleted ? '✓' : '○'}</span>
                            <div class="module-details">
                                <h4>${child.title}</h4>
                                <div class="module-meta">
                                    <span>~20 min</span>
                                    ${child.children && child.children.length > 0 ? `<span>${child.children.length} sous-modules</span>` : ''}
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            }
            
            if (child.children && child.children.length > 0) {
                html += `<div style="margin-left: 2rem;">${renderModuleList(child, childPath)}</div>`;
            }
        });
    }
    
    return html;
}

function getSectionIcon(title) {
    // Return simple colored indicators instead of emojis
    if (title.includes('Introduction')) return '●';
    if (title.includes('Guidelines') || title.includes('Code')) return '●';
    if (title.includes('Mini Program')) return '●';
    if (title.includes('Platform')) return '●';
    if (title.includes('API')) return '●';
    if (title.includes('Release')) return '●';
    return '●';
}

function toggleSection(index) {
    const card = document.querySelectorAll('.section-card')[index];
    card.classList.toggle('expanded');
}

function countModules(item) {
    let total = 0;
    let withQuiz = 0;
    
    // Count this item if it has an href
    if (item.href) {
        total = 1;
        withQuiz = 1; // Assume all modules can have quizzes
    }
    
    if (item.children) {
        item.children.forEach(child => {
            const counts = countModules(child);
            total += counts.total;
            withQuiz += counts.withQuiz;
        });
    }
    
    return { total, withQuiz };
}

function countCompletedModules(item) {
    let count = 0;
    
    if (item.href) {
        const moduleId = item.href.replace('/', '');
        if (userProgress.completed.includes(moduleId)) {
            count = 1;
        }
    }
    
    if (item.children) {
        item.children.forEach(child => {
            count += countCompletedModules(child);
        });
    }
    
    return count;
}

// Open Module
function openModule(moduleId, path) {
    currentModule = { id: moduleId, path };
    
    const moduleData = findModuleById(learningData, moduleId);
    if (!moduleData) return;
    
    document.getElementById('modalTitle').textContent = moduleData.title;
    document.getElementById('modalTime').textContent = '~20 min';
    document.getElementById('modalQuiz').textContent = 'Quiz disponible';
    
    // Load content in iframe
    const iframe = document.getElementById('moduleFrame');
    iframe.onload = function() {
        console.log('Module loaded:', moduleId);
    };
    iframe.onerror = function() {
        console.error('Error loading module:', moduleId);
        iframe.contentDocument.body.innerHTML = '<div style="padding:2rem;text-align:center;color:#ef4444;">❌ Erreur de chargement du contenu</div>';
    };
    iframe.src = `/${moduleId}`;
    
    // Update buttons
    const isCompleted = userProgress.completed.includes(moduleId);
    const markBtn = document.getElementById('markCompleteBtn');
    const quizBtn = document.getElementById('startQuizBtn');
    
    if (isCompleted) {
        markBtn.textContent = 'Complété';
        markBtn.disabled = true;
        quizBtn.style.display = 'inline-block';
    } else {
        markBtn.textContent = 'Marquer comme complété';
        markBtn.disabled = false;
        quizBtn.style.display = 'none';
    }
    
    document.getElementById('moduleModal').classList.add('active');
}

function closeModal() {
    document.getElementById('moduleModal').classList.remove('active');
}

function openModuleInNewTab() {
    if (!currentModule) return;
    window.open(`/${currentModule.id}`, '_blank');
}

function markModuleComplete() {
    if (!currentModule) return;
    
    if (!userProgress.completed.includes(currentModule.id)) {
        userProgress.completed.push(currentModule.id);
        saveProgress();
        
        // Update UI
        renderCourses();
        updateStats();
        
        const markBtn = document.getElementById('markCompleteBtn');
        const quizBtn = document.getElementById('startQuizBtn');
        markBtn.textContent = 'Complété';
        markBtn.disabled = true;
        quizBtn.style.display = 'inline-block';
        
        // Show success message
        showNotification('Module complété!', 'success');
    }
}

// Quiz System
function startQuiz() {
    if (!currentModule) return;
    
    const moduleData = findModuleById(learningData, currentModule.id);
    if (!moduleData) return;
    
    // Generate quiz questions based on module content
    currentQuiz = generateQuiz(moduleData);
    quizAnswers = [];
    
    document.getElementById('quizTitle').textContent = `Quiz: ${moduleData.title}`;
    document.getElementById('totalQuestions').textContent = currentQuiz.questions.length;
    
    renderQuiz();
    
    document.getElementById('quizModal').classList.add('active');
}

function generateQuiz(moduleData) {
    // Generate 5 questions based on module content
    const questions = [
        {
            question: `Ce module concerne: "${moduleData.title}". Quel est l'objectif principal?`,
            options: [
                'Comprendre les concepts de base',
                'Configurer l\'environnement',
                'Implémenter les fonctionnalités',
                'Tester l\'application'
            ],
            correct: 0
        },
        {
            question: 'Quelle est la meilleure pratique pour ce type de développement?',
            options: [
                'Suivre la documentation officielle',
                'Copier du code existant',
                'Ignorer les avertissements',
                'Sauter les tests'
            ],
            correct: 0
        },
        {
            question: 'Quel outil est recommandé pour ce module?',
            options: [
                'IDE approprié avec extensions',
                'Éditeur de texte basique',
                'Outils en ligne uniquement',
                'Aucun outil spécifique'
            ],
            correct: 0
        },
        {
            question: 'Comment vérifier que vous avez bien compris ce module?',
            options: [
                'Pratiquer avec des exemples',
                'Lire une seule fois',
                'Mémoriser le code',
                'Passer directement au suivant'
            ],
            correct: 0
        },
        {
            question: 'Quelle est l\'importance de ce module dans le cours global?',
            options: [
                'Fondamental pour la suite',
                'Optionnel et secondaire',
                'Peut être ignoré',
                'Redondant avec d\'autres'
            ],
            correct: 0
        }
    ];
    
    return {
        moduleId: currentModule.id,
        questions: questions.map((q, i) => ({ ...q, id: i }))
    };
}

function renderQuiz() {
    const container = document.getElementById('quizContainer');
    container.innerHTML = '';
    
    currentQuiz.questions.forEach((question, index) => {
        const questionDiv = document.createElement('div');
        questionDiv.className = `quiz-question ${index === 0 ? 'active' : ''}`;
        questionDiv.innerHTML = `
            <div class="question-text">${index + 1}. ${question.question}</div>
            <div class="quiz-options">
                ${question.options.map((option, optIndex) => `
                    <div class="quiz-option" onclick="selectOption(${index}, ${optIndex})">
                        ${option}
                    </div>
                `).join('')}
            </div>
            <div class="quiz-navigation">
                <button class="btn-secondary" onclick="previousQuestion(${index})" ${index === 0 ? 'style="visibility:hidden"' : ''}>
                    ← Précédent
                </button>
                <button class="btn-primary" onclick="${index === currentQuiz.questions.length - 1 ? 'submitQuiz()' : `nextQuestion(${index})`}">
                    ${index === currentQuiz.questions.length - 1 ? 'Terminer' : 'Suivant →'}
                </button>
            </div>
        `;
        container.appendChild(questionDiv);
    });
    
    document.getElementById('currentQuestion').textContent = '1';
    document.getElementById('quizResult').style.display = 'none';
}

function selectOption(questionIndex, optionIndex) {
    quizAnswers[questionIndex] = optionIndex;
    
    const question = document.querySelectorAll('.quiz-question')[questionIndex];
    question.querySelectorAll('.quiz-option').forEach((opt, i) => {
        opt.classList.toggle('selected', i === optionIndex);
    });
}

function nextQuestion(current) {
    if (quizAnswers[current] === undefined) {
        showNotification('Veuillez sélectionner une réponse', 'warning');
        return;
    }
    
    const questions = document.querySelectorAll('.quiz-question');
    questions[current].classList.remove('active');
    questions[current + 1].classList.add('active');
    document.getElementById('currentQuestion').textContent = current + 2;
}

function previousQuestion(current) {
    const questions = document.querySelectorAll('.quiz-question');
    questions[current].classList.remove('active');
    questions[current - 1].classList.add('active');
    document.getElementById('currentQuestion').textContent = current;
}

function submitQuiz() {
    if (quizAnswers.length !== currentQuiz.questions.length) {
        showNotification('Veuillez répondre à toutes les questions', 'warning');
        return;
    }
    
    // Calculate score
    let correct = 0;
    currentQuiz.questions.forEach((q, i) => {
        if (quizAnswers[i] === q.correct) correct++;
    });
    
    const score = Math.round((correct / currentQuiz.questions.length) * 100);
    const passed = score >= 70;
    
    // Save quiz result
    if (!userProgress.quizzes[currentModule.id]) {
        userProgress.quizzes[currentModule.id] = [];
    }
    userProgress.quizzes[currentModule.id].push({
        date: new Date().toISOString(),
        score: score,
        passed: passed
    });
    
    if (passed && !userProgress.completed.includes(currentModule.id)) {
        userProgress.completed.push(currentModule.id);
    }
    
    saveProgress();
    
    // Show result
    document.getElementById('quizContainer').style.display = 'none';
    const resultDiv = document.getElementById('quizResult');
    resultDiv.style.display = 'block';
    
    document.getElementById('resultIcon').textContent = passed ? '✓' : '×';
    document.getElementById('resultTitle').textContent = passed ? 'Félicitations!' : 'Pas encore...';
    document.getElementById('resultMessage').textContent = passed 
        ? 'Vous avez réussi ce quiz!' 
        : 'Vous devez obtenir au moins 70% pour réussir. Révisez le module et réessayez.';
    document.getElementById('resultScore').textContent = score;
    
    updateStats();
    renderCourses();
    updateFinalExamButton();
}

function closeQuizModal() {
    document.getElementById('quizModal').classList.remove('active');
    document.getElementById('quizContainer').style.display = 'block';
    closeModal();
}

// Progress Management
function loadProgress() {
    const saved = localStorage.getItem('tcmpp_progress');
    if (saved) {
        return JSON.parse(saved);
    }
    return {
        completed: [],
        quizzes: {},
        finalExam: null
    };
}

function saveProgress() {
    localStorage.setItem('tcmpp_progress', JSON.stringify(userProgress));
}

function renderProgress() {
    const container = document.getElementById('modulesProgress');
    container.innerHTML = '';
    
    learningData.forEach((section) => {
        const modules = countModules(section);
        const completed = countCompletedModules(section);
        const percentage = modules.total > 0 ? Math.round((completed / modules.total) * 100) : 0;
        
        const card = document.createElement('div');
        card.className = 'progress-module';
        card.innerHTML = `
            <h4>${section.title}</h4>
            <div class="progress-bar-container">
                <div class="progress-bar" style="width: ${percentage}%">
                    ${percentage > 0 ? percentage + '%' : ''}
                </div>
            </div>
            <div class="progress-details">
                <span>${completed} / ${modules.total} modules</span>
                <span>${percentage}%</span>
            </div>
        `;
        container.appendChild(card);
    });
}

function updateStats() {
    const totalModules = countTotalModules(learningData);
    const completedCount = userProgress.completed.length;
    const completionRate = totalModules > 0 ? Math.round((completedCount / totalModules) * 100) : 0;
    
    // Calculate total quizzes
    const totalQuizzes = Object.keys(userProgress.quizzes).length;
    
    document.getElementById('totalModules').textContent = totalModules;
    document.getElementById('totalQuizzes').textContent = totalQuizzes;
    document.getElementById('completionRate').textContent = completionRate + '%';
    
    // Update progress view
    document.getElementById('completedModules').textContent = completedCount;
    document.getElementById('totalModulesProgress').textContent = totalModules;
    document.getElementById('progressPercentage').textContent = completionRate + '%';
    
    const progressBar = document.getElementById('globalProgress');
    progressBar.style.width = completionRate + '%';
    progressBar.textContent = completionRate > 0 ? completionRate + '%' : '';
}

function countTotalModules(data) {
    let count = 0;
    data.forEach(item => {
        const modules = countModules(item);
        count += modules.total;
    });
    return count;
}

// Certificate
function updateCertificateView() {
    const totalModules = countTotalModules(learningData);
    const completedCount = userProgress.completed.length;
    const completionRate = totalModules > 0 ? Math.round((completedCount / totalModules) * 100) : 0;
    
    document.getElementById('reqModules').textContent = completionRate + '%';
    
    const allCompleted = completionRate === 100;
    const examPassed = userProgress.finalExam && userProgress.finalExam.passed;
    
    if (allCompleted) {
        document.getElementById('req1').innerHTML = '✓ Compléter tous les modules (100%)';
    }
    
    if (examPassed) {
        document.getElementById('req2').innerHTML = '✓ Réussir l\'examen final (' + userProgress.finalExam.score + '%)';
        document.getElementById('certificatePending').style.display = 'none';
        document.getElementById('certificateEarned').style.display = 'block';
        document.getElementById('certDate').textContent = new Date(userProgress.finalExam.date).toLocaleDateString('fr-FR');
        document.getElementById('certScore').textContent = userProgress.finalExam.score;
    } else {
        document.getElementById('certificatePending').style.display = 'block';
        document.getElementById('certificateEarned').style.display = 'none';
    }
}

function updateFinalExamButton() {
    const totalModules = countTotalModules(learningData);
    const completedCount = userProgress.completed.length;
    const allCompleted = completedCount === totalModules;
    
    const examBtn = document.getElementById('startFinalExam');
    if (examBtn) {
        examBtn.disabled = !allCompleted;
        if (allCompleted) {
            examBtn.onclick = startFinalExam;
        }
    }
}

function startFinalExam() {
    currentModule = { id: 'final-exam', path: 'final' };
    
    // Generate 20 questions from all modules
    currentQuiz = {
        moduleId: 'final-exam',
        questions: generateFinalExamQuestions()
    };
    quizAnswers = [];
    
    document.getElementById('quizTitle').textContent = 'Examen Final TCMPP';
    document.getElementById('totalQuestions').textContent = currentQuiz.questions.length;
    
    renderQuiz();
    document.getElementById('quizModal').classList.add('active');
}

function generateFinalExamQuestions() {
    const questions = [];
    const topics = [
        'Mini Program Development',
        'API Integration',
        'Platform Management',
        'SDK Implementation',
        'Best Practices'
    ];
    
    for (let i = 0; i < 20; i++) {
        questions.push({
            id: i,
            question: `Question ${i + 1}: Concernant ${topics[i % topics.length]}, quelle affirmation est correcte?`,
            options: [
                'Il faut toujours suivre la documentation officielle',
                'On peut ignorer les bonnes pratiques',
                'Les tests ne sont pas nécessaires',
                'La sécurité n\'est pas importante'
            ],
            correct: 0
        });
    }
    
    return questions;
}

// Utility Functions
function findModuleById(data, id) {
    for (let item of data) {
        if (item.href) {
            const itemId = item.href.replace('/', '');
            if (itemId === id) return item;
        }
        if (item.children) {
            const found = findModuleById(item.children, id);
            if (found) return found;
        }
    }
    return null;
}

function showNotification(message, type = 'info') {
    // Simple notification (you can enhance this)
    alert(message);
}

// Initialize on load
document.addEventListener('DOMContentLoaded', init);
