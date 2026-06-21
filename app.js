// app.js

// DOM Elements
const dashboardView = document.getElementById('dashboard-view');
const hskSelectView = document.getElementById('hsk-select-view');
const memorizeView = document.getElementById('memorize-view');
const quizMenuView = document.getElementById('quiz-menu-view');
const incorrectMenuView = document.getElementById('incorrect-menu-view');
const incorrectListView = document.getElementById('incorrect-list-view');
const quizView = document.getElementById('quiz-view');
const flashcardView = document.getElementById('flashcard-view');
const resultView = document.getElementById('result-view');

const incorrectBadge = document.getElementById('incorrect-count-badge');
const toast = document.getElementById('toast');
const toastMsg = document.getElementById('toast-msg');

// Alarm Elements
const mainAlarmBtn = document.getElementById('main-alarm-btn');
const alarmBtn = document.getElementById('alarm-btn');
const alarmModal = document.getElementById('alarm-modal');
const alarmTimeInput = document.getElementById('alarm-time-input');
const alarmCancelBtn = document.getElementById('alarm-cancel-btn');
const alarmSaveBtn = document.getElementById('alarm-save-btn');
const alarmPopup = document.getElementById('alarm-popup');
const alarmCloseBtn = document.getElementById('alarm-close-btn');

// State
let currentTargetFlow = ''; 
let currentMode = '';
let currentLevel = 'all'; // Default
let currentFcMode = 'hanzi-first'; // 'hanzi-first' | 'meaning-first'
let questions = [];
let currentIndex = 0;
let score = 0;
let alarmCheckInterval = null;
let lastAlarmTriggered = null;

// Initialize
function init() {
    updateIncorrectBadge();
    bindEvents();
    initAlarm();
}

function updateIncorrectBadge() {
    const incorrect = store.getIncorrectWords();
    incorrectBadge.textContent = incorrect.length;
}

function bindEvents() {
    // 1. Dashboard Navigations
    document.querySelectorAll('[data-nav]').forEach(btn => {
        btn.addEventListener('click', () => {
            const flow = btn.dataset.nav;
            if (flow === 'incorrect-flow') {
                showView('incorrect-menu-view');
            } else {
                currentTargetFlow = flow; // 'memorize-flow', 'flashcard-flow', 'quiz-flow'
                showView('hsk-select-view');
            }
        });
    });

    // 2. HSK Selection
    document.querySelectorAll('.hsk-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            currentLevel = btn.dataset.level;
            
            if (currentTargetFlow === 'quiz-flow') {
                showView('quiz-menu-view');
            } else if (currentTargetFlow === 'memorize-flow') {
                startMode('memorize');
            } else if (currentTargetFlow === 'flashcard-flow') {
                showView('fc-menu-view');
            }
        });
    });

    // 3. Quiz Menu (Regular or Review)
    document.getElementById('quiz-mode-mtc').addEventListener('click', () => {
        startMode(currentTargetFlow === 'incorrect-flow' ? 'review-meaning-to-chinese' : 'meaning-to-chinese');
    });
    document.getElementById('quiz-mode-ctm').addEventListener('click', () => {
        startMode(currentTargetFlow === 'incorrect-flow' ? 'review-chinese-to-meaning' : 'chinese-to-meaning');
    });

    // 4. Incorrect Sub-menu
    document.getElementById('inc-view-list-btn').addEventListener('click', renderIncorrectList);
    document.getElementById('inc-flashcard-btn').addEventListener('click', () => {
        currentTargetFlow = 'incorrect-flow';
        showView('fc-menu-view');
    });
    document.getElementById('inc-quiz-btn').addEventListener('click', () => {
        currentTargetFlow = 'incorrect-flow';
        showView('quiz-menu-view');
    });

    // 5. Back Buttons
    document.querySelectorAll('.back-to-home').forEach(btn => btn.addEventListener('click', showDashboard));
    document.querySelector('.back-to-incorrect-menu').addEventListener('click', () => showView('incorrect-menu-view'));
    document.getElementById('quiz-menu-back-btn').addEventListener('click', () => {
        if(currentTargetFlow === 'incorrect-flow') showView('incorrect-menu-view');
        else showView('hsk-select-view');
    });

    // Flashcard Menu Modes
    document.getElementById('fc-mode-hanzi').addEventListener('click', () => {
        currentFcMode = 'hanzi-first';
        startMode(currentTargetFlow === 'incorrect-flow' ? 'review-flashcard' : 'flashcard');
    });
    document.getElementById('fc-mode-meaning').addEventListener('click', () => {
        currentFcMode = 'meaning-first';
        startMode(currentTargetFlow === 'incorrect-flow' ? 'review-flashcard' : 'flashcard');
    });
    document.getElementById('fc-menu-back-btn').addEventListener('click', () => {
        if (currentTargetFlow === 'incorrect-flow') {
            showView('incorrect-menu-view');
        } else {
            showView('hsk-select-view');
        }
    });

    // 6. Action Buttons
    document.getElementById('next-btn')?.addEventListener('click', handleNextQuiz);
    document.getElementById('retry-btn')?.addEventListener('click', () => startMode(currentMode));
    
    // Flashcard actions
    document.getElementById('flashcard-el')?.addEventListener('click', toggleFlashcard);
    document.getElementById('fc-know-btn')?.addEventListener('click', () => handleFlashcardResult(true));
    document.getElementById('fc-dontknow-btn')?.addEventListener('click', () => handleFlashcardResult(false));

    // TTS on Lists
    document.addEventListener('click', (e) => {
        if (e.target.closest('.list-tts-btn')) {
            const btn = e.target.closest('.list-tts-btn');
            playTTS(btn.dataset.text);
        }
    });

    // Alarm
    alarmBtn.addEventListener('click', openAlarmModal);
    if (mainAlarmBtn) {
        mainAlarmBtn.addEventListener('click', openAlarmModal);
    }
    alarmCancelBtn.addEventListener('click', closeAlarmModal);
    alarmSaveBtn.addEventListener('click', saveAlarmTime);
    alarmCloseBtn.addEventListener('click', () => {
        alarmPopup.classList.remove('active');
        showDashboard();
    });
}

function showView(viewId) {
    document.querySelectorAll('.view').forEach(v => {
        v.classList.remove('active');
        v.classList.add('hidden');
    });
    
    const target = document.getElementById(viewId);
    if(target) {
        target.classList.remove('hidden');
        target.classList.add('active');
    }
}

function showDashboard() {
    updateIncorrectBadge();
    showView('dashboard-view');
}

function filterWordsByLevel() {
    if (currentLevel === 'all') return [...wordData];
    return wordData.filter(w => w.level == currentLevel);
}

function startMode(mode) {
    currentMode = mode;
    currentIndex = 0;
    score = 0;
    
    if (mode.startsWith('review')) {
        questions = store.getIncorrectWords();
        if (questions.length === 0) {
            showToast('복습할 오답이 없습니다. 훌륭합니다!');
            return;
        }
        questions.sort(() => Math.random() - 0.5); // shuffle
        
        if (mode === 'review-flashcard') {
            showView('flashcard-view');
            renderFlashcard();
        } else {
            // review quiz
            startQuiz();
        }
    } else if (mode === 'memorize') {
        renderMemorizeList();
    } else if (mode === 'flashcard') {
        questions = filterWordsByLevel().sort(() => Math.random() - 0.5);
        if (questions.length === 0) {
            showToast('해당 급수에 데이터가 없습니다.');
            return;
        }
        showView('flashcard-view');
        renderFlashcard();
    } else { // regular quiz
        questions = filterWordsByLevel().sort(() => Math.random() - 0.5).slice(0, 10);
        if (questions.length === 0) {
            showToast('해당 급수에 데이터가 없습니다.');
            return;
        }
        startQuiz();
    }
}

// ---- Memorize / List Logic ----
function createWordCardHTML(q) {
    return `
        <div class="word-list-card">
            <div class="wlc-header">
                <div class="wlc-left">
                    <h2>${q.hanzi} <button class="icon-btn list-tts-btn" data-text="${q.hanzi}" style="display:inline-flex; width:30px; height:30px; font-size:1rem; margin-left:10px;"><i class="fa-solid fa-volume-high"></i></button></h2>
                    <p>${q.pinyin}</p>
                </div>
                <div class="wlc-right">
                    <span class="hsk-badge">HSK ${q.level}</span>
                    <span class="meaning">${q.meaning}</span>
                </div>
            </div>
            <div class="wlc-body">
                <p class="wlc-example">例: ${q.example || '无'}</p>
                <p class="wlc-example-meaning">${q.exampleMeaning || ''}</p>
            </div>
        </div>
    `;
}

function renderMemorizeList() {
    showView('memorize-view');
    const words = filterWordsByLevel();
    document.getElementById('memorize-level-label').textContent = currentLevel === 'all' ? '전체 단어' : `HSK ${currentLevel}급`;
    const container = document.getElementById('memorize-list');
    container.innerHTML = words.map(w => createWordCardHTML(w)).join('');
}

function renderIncorrectList() {
    const words = store.getIncorrectWords();
    if (words.length === 0) {
        showToast('오답 노트가 비어있습니다.');
        return;
    }
    showView('incorrect-list-view');
    document.getElementById('incorrect-total-count').textContent = words.length;
    const container = document.getElementById('incorrect-list');
    container.innerHTML = words.map(w => createWordCardHTML(w)).join('');
}

// ---- Flashcard Logic ----
function renderFlashcard() {
    if (currentIndex >= questions.length) {
        showResults();
        return;
    }
    const q = questions[currentIndex];
    
    document.getElementById('fc-current-num').textContent = currentIndex + 1;
    document.getElementById('fc-total').textContent = questions.length;
    document.getElementById('fc-progress-bar').style.width = `${((currentIndex) / questions.length) * 100}%`;
    
    const fcFront = document.getElementById('fc-front');
    const fcBack = document.getElementById('fc-back');
    
    if (currentFcMode === 'hanzi-first') {
        // Front: Hanzi + HSK badge + TTS button
        fcFront.innerHTML = `
            <span class="hsk-badge" id="fc-hsk-badge">HSK ${q.level}</span>
            <div id="fc-hanzi">${q.hanzi}</div>
            <button id="fc-tts-btn" class="icon-btn tts-btn" title="음성 듣기">
                <i class="fa-solid fa-volume-high"></i>
            </button>
        `;
        
        // Back: Pinyin + Meaning + Example & Translation
        fcBack.innerHTML = `
            <div class="pinyin-text">${q.pinyin}</div>
            <div id="fc-meaning">${q.meaning}</div>
            <div class="fc-example-box">
                <p class="fc-example">例: ${q.example || '无'}</p>
                <p class="fc-example-meaning">${q.exampleMeaning || ''}</p>
            </div>
        `;
    } else {
        // Meaning first mode
        // Front: Meaning + HSK badge
        fcFront.innerHTML = `
            <span class="hsk-badge" id="fc-hsk-badge">HSK ${q.level}</span>
            <div id="fc-meaning" style="font-size: clamp(2rem, 5vw, 4rem); color: var(--primary); font-weight: 700;">${q.meaning}</div>
        `;
        
        // Back: Hanzi + Pinyin + TTS button + Example & Translation
        fcBack.innerHTML = `
            <div id="fc-hanzi">${q.hanzi}</div>
            <div class="pinyin-text" style="margin-top: 5px;">${q.pinyin}</div>
            <button id="fc-tts-btn" class="icon-btn tts-btn" style="margin-top: 15px;" title="음성 듣기">
                <i class="fa-solid fa-volume-high"></i>
            </button>
            <div class="fc-example-box">
                <p class="fc-example">例: ${q.example || '无'}</p>
                <p class="fc-example-meaning">${q.exampleMeaning || ''}</p>
            </div>
        `;
    }
    
    // Add event listener to the dynamically created TTS button
    const ttsBtn = document.getElementById('fc-tts-btn');
    if (ttsBtn) {
        ttsBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Prevent card flip
            playTTS(q.hanzi);
        });
    }
    
    const inner = document.getElementById('flashcard-inner-el');
    inner.classList.remove('flipped');
    
    document.getElementById('fc-action-container').classList.add('hidden');
    document.querySelector('.flashcard-hint').classList.remove('hidden');
}

function toggleFlashcard() {
    const inner = document.getElementById('flashcard-inner-el');
    inner.classList.toggle('flipped');
    
    if (inner.classList.contains('flipped')) {
        document.getElementById('fc-action-container').classList.remove('hidden');
        document.querySelector('.flashcard-hint').classList.add('hidden');
    }
}

function handleFlashcardResult(knewIt) {
    const q = questions[currentIndex];
    if (knewIt) {
        score++;
        if (currentMode.startsWith('review')) {
            store.removeIncorrectWord(q.id);
        }
    } else {
        if (!currentMode.startsWith('review')) {
            store.addIncorrectWord(q);
        }
    }
    
    currentIndex++;
    renderFlashcard();
}

// ---- Quiz Logic ----
function startQuiz() {
    showView('quiz-view');
    renderQuiz();
}

function renderQuiz() {
    if (currentIndex >= questions.length) {
        showResults();
        return;
    }
    
    const q = questions[currentIndex];
    
    document.getElementById('current-question-num').textContent = currentIndex + 1;
    document.getElementById('total-questions').textContent = questions.length;
    document.getElementById('progress-bar').style.width = `${((currentIndex) / questions.length) * 100}%`;
    
    const badge = document.getElementById('quiz-hsk-badge');
    badge.textContent = `HSK ${q.level}`;
    badge.classList.remove('hidden');
    
    document.getElementById('next-action-container').classList.add('hidden');
    const optionsGrid = document.getElementById('options-grid');
    optionsGrid.innerHTML = '';
    
    if (currentMode.includes('meaning-to-chinese')) {
        document.getElementById('question-text').textContent = q.meaning;
        document.getElementById('question-subtext').textContent = "올바른 중국어를 선택하세요";
    } else {
        document.getElementById('question-text').textContent = q.hanzi;
        document.getElementById('question-subtext').textContent = q.pinyin; 
    }
    
    // Generate options
    let options = [q];
    const sourcePool = currentMode.startsWith('review') ? wordData : filterWordsByLevel();
    while(options.length < 4 && options.length < sourcePool.length) {
        const randomWord = sourcePool[Math.floor(Math.random() * sourcePool.length)];
        if (!options.find(opt => opt.id === randomWord.id)) {
            options.push(randomWord);
        }
    }
    options.sort(() => Math.random() - 0.5);
    
    options.forEach(opt => {
        const btn = document.createElement('button');
        btn.className = 'option-btn';
        if (currentMode.includes('meaning-to-chinese')) {
            btn.innerHTML = `${opt.hanzi} <span style="font-size:0.8em; color:var(--text-muted); display:block;">${opt.pinyin}</span>`;
        } else {
            btn.textContent = opt.meaning;
        }
        
        btn.onclick = () => handleOptionClick(btn, opt.id === q.id, q);
        optionsGrid.appendChild(btn);
    });
}

function handleOptionClick(btn, isCorrect, q) {
    const allBtns = document.querySelectorAll('.option-btn');
    allBtns.forEach(b => b.disabled = true); 
    
    if (isCorrect) {
        btn.classList.add('correct');
        score++;
        if (currentMode.startsWith('review')) {
            store.removeIncorrectWord(q.id);
        }
    } else {
        btn.classList.add('wrong');
        if (!currentMode.startsWith('review')) {
            store.addIncorrectWord(q);
        }
        
        // Highlight correct
        allBtns.forEach(b => {
            if (currentMode.includes('meaning-to-chinese')) {
                if (b.innerHTML.includes(q.hanzi)) b.classList.add('correct');
            } else {
                if (b.textContent === q.meaning) b.classList.add('correct');
            }
        });
    }
    
    document.getElementById('next-action-container').classList.remove('hidden');
}

function handleNextQuiz() {
    currentIndex++;
    renderQuiz();
}

function showResults() {
    showView('result-view');
    const finalScoreEl = document.getElementById('final-score');
    const msgEl = document.getElementById('result-message');
    const percent = Math.round((score / questions.length) * 100);
    
    finalScoreEl.textContent = percent || 0;
    if (percent === 100) {
        msgEl.textContent = "완벽해요! 🎉";
    } else if (percent >= 80) {
        msgEl.textContent = "아주 잘했어요! 👍";
    } else {
        msgEl.textContent = "조금 더 분발해볼까요? 💪";
    }
}

// ---- TTS Functionality ----
function playTTS(text) {
    if (!('speechSynthesis' in window)) {
        showToast('이 브라우저는 음성 읽어주기를 지원하지 않습니다.');
        return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'zh-CN';
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
}

// ---- Alarm Functionality ----
function initAlarm() {
    const savedTime = store.getAlarmTime();
    if (savedTime) {
        alarmTimeInput.value = savedTime;
    }
    
    if(alarmCheckInterval) clearInterval(alarmCheckInterval);
    alarmCheckInterval = setInterval(checkAlarm, 60000);
    checkAlarm();
}

function openAlarmModal() {
    alarmModal.classList.add('active');
}

function closeAlarmModal() {
    alarmModal.classList.remove('active');
}

function saveAlarmTime() {
    const time = alarmTimeInput.value;
    if (!time) {
        store.setAlarmTime('');
        showToast('알람이 해제되었습니다.');
    } else {
        store.setAlarmTime(time);
        showToast(`${time} 알람이 설정되었습니다.`);
    }
    closeAlarmModal();
    initAlarm();
}

function checkAlarm() {
    const savedTime = store.getAlarmTime();
    if (!savedTime) return;
    
    const now = new Date();
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    const currentTimeStr = `${hours}:${minutes}`;
    
    if (currentTimeStr === savedTime) {
        const dateString = now.toDateString();
        if (lastAlarmTriggered !== `${dateString}-${currentTimeStr}`) {
            lastAlarmTriggered = `${dateString}-${currentTimeStr}`;
            triggerAlarmPopup();
        }
    }
}

function triggerAlarmPopup() {
    alarmPopup.classList.add('active');
    if ('speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance("학습할 시간입니다");
        u.lang = 'ko-KR';
        window.speechSynthesis.speak(u);
    }
}

// ---- Utils ----
function showToast(msg) {
    toastMsg.textContent = msg;
    toast.classList.remove('hidden');
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 3000);
}

window.addEventListener('DOMContentLoaded', init);
