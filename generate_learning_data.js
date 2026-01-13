const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const treeData = require('./documentation_tree_with_status.json');
const OUTPUT_FILE = path.join(__dirname, 'learning_data.json');

// Generate quiz questions from content
function generateQuizFromContent(content, moduleTitle) {
    const questions = [];
    
    // Extract key concepts from headings
    const h2Matches = content.match(/<h2[^>]*>([^<]+)<\/h2>/gi) || [];
    const h3Matches = content.match(/<h3[^>]*>([^>]+)<\/h3>/gi) || [];
    
    const headings = [...h2Matches, ...h3Matches]
        .map(h => h.replace(/<[^>]+>/g, '').trim())
        .filter(h => h && h.length > 5 && h.length < 100);
    
    // Extract code examples
    const codeBlocks = content.match(/<pre[^>]*>[\s\S]*?<\/pre>/gi) || [];
    
    // Extract table data for questions
    const tables = content.match(/<table[\s\S]*?<\/table>/gi) || [];
    
    // Generate questions from headings
    headings.slice(0, 3).forEach(heading => {
        questions.push({
            type: 'multiple-choice',
            question: `What is the main topic of "${heading}"?`,
            options: [
                heading,
                'Database management',
                'Network configuration',
                'User authentication'
            ],
            correctAnswer: 0,
            explanation: `This section covers ${heading}`
        });
    });
    
    // Generate code-based questions
    if (codeBlocks.length > 0) {
        questions.push({
            type: 'multiple-choice',
            question: `How many code examples are provided in the "${moduleTitle}" module?`,
            options: [
                'None',
                '1-2 examples',
                '3-5 examples',
                'More than 5 examples'
            ],
            correctAnswer: codeBlocks.length <= 2 ? 1 : (codeBlocks.length <= 5 ? 2 : 3),
            explanation: `This module contains ${codeBlocks.length} code examples.`
        });
    }
    
    // True/False questions
    questions.push({
        type: 'true-false',
        question: `The "${moduleTitle}" module contains practical examples.`,
        correctAnswer: codeBlocks.length > 0,
        explanation: codeBlocks.length > 0 ? 
            'Yes, this module includes code examples.' : 
            'This module is primarily theoretical.'
    });
    
    return questions.slice(0, 5); // Limit to 5 questions per module
}

// Read and analyze content
function analyzeModule(node, parentPath = '') {
    const sanitizeName = (name) => name.replace(/[<>:"/\\|?*]+/g, '-').trim();
    const currentPath = path.join(parentPath, sanitizeName(node.title));
    const indexPath = path.join(__dirname, 'documentation_archive', currentPath, 'index.html');
    
    let content = '';
    let wordCount = 0;
    let hasCodeExamples = false;
    let hasImages = false;
    
    if (fs.existsSync(indexPath)) {
        content = fs.readFileSync(indexPath, 'utf-8');
        wordCount = content.split(/\s+/).length;
        hasCodeExamples = content.includes('<pre') || content.includes('<code');
        hasImages = content.includes('<img');
    }
    
    const quiz = node.status === 'complete' ? generateQuizFromContent(content, node.title) : [];
    
    const moduleData = {
        id: node.id,
        title: node.title,
        path: node.path,
        depth: node.depth,
        status: node.status,
        estimatedTime: Math.max(3, Math.round(wordCount / 200)), // Reading time in minutes
        hasQuiz: quiz.length > 0,
        quiz: quiz,
        hasCodeExamples,
        hasImages,
        children: []
    };
    
    if (node.children && node.children.length > 0) {
        moduleData.children = node.children.map(child => 
            analyzeModule(child, currentPath)
        );
    }
    
    return moduleData;
}

console.log('🎓 Generating Learning Platform Data...');
console.log('='.repeat(80));

const learningData = {
    courseTitle: 'TCMPP - Complete Development Course',
    courseDescription: 'Master TCMPP platform development with comprehensive modules covering Android, iOS, Flutter, Mini Programs, and more.',
    totalModules: treeData.stats.total,
    generatedAt: new Date().toISOString(),
    modules: treeData.tree.map(node => analyzeModule(node))
};

// Generate final exam questions
const finalExam = {
    title: 'Final Certification Exam',
    description: 'Complete this exam to earn your TCMPP Developer Certificate',
    passingScore: 70,
    questions: [
        {
            type: 'multiple-choice',
            question: 'What are the main platforms supported by TCMPP?',
            options: ['Only iOS', 'Only Android', 'Android, iOS, and Flutter', 'Web only'],
            correctAnswer: 2,
            explanation: 'TCMPP supports Android, iOS, and Flutter platforms.'
        },
        {
            type: 'multiple-choice',
            question: 'What is the purpose of Mini Programs in TCMPP?',
            options: [
                'Database management',
                'Lightweight applications within super apps',
                'Server configuration',
                'Network protocols'
            ],
            correctAnswer: 1,
            explanation: 'Mini Programs are lightweight applications that run within super apps.'
        },
        {
            type: 'true-false',
            question: 'TCMPP requires separate SDKs for each platform.',
            correctAnswer: true,
            explanation: 'Yes, TCMPP provides platform-specific SDKs for Android, iOS, and Flutter.'
        },
        {
            type: 'multiple-choice',
            question: 'Which component is used for styling in Mini Programs?',
            options: ['CSS', 'WXSS', 'SCSS', 'LESS'],
            correctAnswer: 1,
            explanation: 'WXSS (WeiXin Style Sheets) is used for styling Mini Programs.'
        },
        {
            type: 'multiple-choice',
            question: 'What is the main benefit of using rpx units in WXSS?',
            options: [
                'Faster rendering',
                'Better colors',
                'Responsive design across different screen sizes',
                'Animations'
            ],
            correctAnswer: 2,
            explanation: 'rpx (responsive pixel) units help adapt to different screen widths automatically.'
        }
    ]
};

learningData.finalExam = finalExam;

// Calculate total estimated time
let totalTime = 0;
function calculateTime(modules) {
    modules.forEach(module => {
        totalTime += module.estimatedTime || 0;
        if (module.children) calculateTime(module.children);
    });
}
calculateTime(learningData.modules);
learningData.totalEstimatedHours = Math.round(totalTime / 60);

fs.writeFileSync(OUTPUT_FILE, JSON.stringify(learningData, null, 2));

console.log('✅ Learning data generated successfully!');
console.log('='.repeat(80));
console.log(`Total Modules: ${learningData.totalModules}`);
console.log(`Estimated Course Duration: ${learningData.totalEstimatedHours} hours`);
console.log(`Quiz Questions Generated: ${learningData.modules.reduce((acc, m) => acc + (m.quiz?.length || 0), 0)}`);
console.log(`Final Exam Questions: ${finalExam.questions.length}`);
console.log(`Output: ${OUTPUT_FILE}`);
console.log('='.repeat(80));
