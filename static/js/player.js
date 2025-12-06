let subtitles = [];
let currentSubtitleIndex = -1;
let loopMode = true;
let loopingSubtitle = null;
let allInputs = [];
let properNouns = new Set();
let answeredWords = {};
let deletedSentences = new Set();
let totalWords = 0;
let contextMenu = null;
let currentContextInput = null;

const mediaPlayer = document.getElementById('mediaPlayer');
const subtitleText = document.getElementById('subtitleText');
const loopBtn = document.getElementById('loopBtn');
const playBtn = document.getElementById('playBtn');
const pauseBtn = document.getElementById('pauseBtn');
const listBtn = document.getElementById('listBtn');

function getStorageKey() {
    return `practice_${subtitleFile}`;
}

function loadProperNouns() {
    const stored = localStorage.getItem('properNouns');
    if (stored) {
        properNouns = new Set(JSON.parse(stored));
    }
}

function saveProperNouns() {
    localStorage.setItem('properNouns', JSON.stringify([...properNouns]));
}

function loadAnsweredWords() {
    const key = getStorageKey();
    const stored = localStorage.getItem(key);
    if (stored) {
        answeredWords = JSON.parse(stored);
    }
}

function saveAnsweredWords() {
    const key = getStorageKey();
    localStorage.setItem(key, JSON.stringify(answeredWords));
}

function loadDeletedSentences() {
    const key = `deleted_${subtitleFile}`;
    const stored = localStorage.getItem(key);
    if (stored) {
        deletedSentences = new Set(JSON.parse(stored));
    }
}

function saveDeletedSentences() {
    const key = `deleted_${subtitleFile}`;
    localStorage.setItem(key, JSON.stringify([...deletedSentences]));
}

function deleteSentence(sentenceIndex) {
    deletedSentences.add(sentenceIndex);
    saveDeletedSentences();
    renderSubtitles();
    checkAllCompleted();
}

function isSentenceCompleted(sentenceIndex) {
    const tokens = tokenizeText(subtitles[sentenceIndex].text);

    for (let tokenIndex = 0; tokenIndex < tokens.length; tokenIndex++) {
        const token = tokens[tokenIndex];

        if (!token.isWhitespace && !token.isPunctuation) {
            if (!properNouns.has(token.text)) {
                const wordKey = `${sentenceIndex}_${tokenIndex}`;
                if (!answeredWords.hasOwnProperty(wordKey)) {
                    return false;
                }
            }
        }
    }

    return true;
}

function markWordAsAnswered(sentenceIndex, tokenIndex, word) {
    const wordKey = `${sentenceIndex}_${tokenIndex}`;
    answeredWords[wordKey] = word;
    saveAnsweredWords();

    if (isSentenceCompleted(sentenceIndex)) {
        renderSubtitles();
    }

    checkAllCompleted();
}

function checkAllCompleted() {
    const totalSentences = subtitles.length;
    const deletedCount = deletedSentences.size;

    if (deletedCount === totalSentences && totalSentences > 0) {
        setTimeout(() => {
            if (confirm('恭喜！所有句子都已完成！\n\n此练习将被永久销毁，媒体文件和字幕将被删除。\n\n确定继续吗？')) {
                deletePractice();
            }
        }, 500);
    }
}

async function deletePractice() {
    try {
        const response = await fetch(`/api/files/${fileId}`, {
            method: 'DELETE'
        });

        const data = await response.json();

        if (data.success) {
            const practiceKey = getStorageKey();
            const deletedKey = `deleted_${subtitleFile}`;
            localStorage.removeItem(practiceKey);
            localStorage.removeItem(deletedKey);

            alert('练习已完成并销毁！');
            window.location.href = '/list';
        } else {
            alert('删除失败：' + (data.error || '未知错误'));
        }
    } catch (error) {
        alert('删除失败：' + error.message);
    }
}

function isWordAnswered(sentenceIndex, tokenIndex) {
    const wordKey = `${sentenceIndex}_${tokenIndex}`;
    return answeredWords.hasOwnProperty(wordKey);
}

function addProperNoun(word) {
    properNouns.add(word);
    saveProperNouns();

    const keysToRemove = [];
    for (let key in answeredWords) {
        if (answeredWords[key] === word) {
            keysToRemove.push(key);
        }
    }

    keysToRemove.forEach(key => {
        delete answeredWords[key];
    });

    if (keysToRemove.length > 0) {
        saveAnsweredWords();
    }

    renderSubtitles();
}

function removeProperNoun(word) {
    properNouns.delete(word);
    saveProperNouns();
    renderSubtitles();
}

async function loadSubtitles() {
    try {
        const response = await fetch(`/api/subtitles/${subtitleFile}`);
        subtitles = await response.json();
        loadProperNouns();
        loadAnsweredWords();
        loadDeletedSentences();
        renderSubtitles();
    } catch (error) {
        console.error('Failed to load subtitles:', error);
        subtitleText.innerHTML = '<p>加载字幕失败</p>';
    }
}

function tokenizeText(text) {
    const tokens = [];
    const regex = /(\w+'\w+|\w+|[,.!?;:"""''…—\-]+|\s+)/g;
    let match;

    while ((match = regex.exec(text)) !== null) {
        tokens.push({
            text: match[0],
            isPunctuation: /^[,.!?;:"""''…—\-]+$/.test(match[0]),
            isWhitespace: /^\s+$/.test(match[0])
        });
    }

    return tokens;
}

function getTextWidth(text) {
    const tempSpan = document.createElement('span');
    tempSpan.style.visibility = 'hidden';
    tempSpan.style.position = 'absolute';
    tempSpan.style.whiteSpace = 'nowrap';
    tempSpan.style.fontSize = '1.1em';
    tempSpan.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
    tempSpan.textContent = text;
    document.body.appendChild(tempSpan);
    const width = tempSpan.offsetWidth;
    document.body.removeChild(tempSpan);
    return width;
}

function renderSubtitles() {
    const scrollTop = subtitleText.scrollTop;

    subtitleText.innerHTML = '';
    allInputs = [];
    totalWords = 0;

    const previousActiveIndex = currentSubtitleIndex;

    subtitles.forEach((subtitle, sentenceIndex) => {
        if (deletedSentences.has(sentenceIndex)) {
            return;
        }

        const sentenceDiv = document.createElement('div');
        sentenceDiv.className = 'subtitle-line';
        sentenceDiv.dataset.index = sentenceIndex;
        sentenceDiv.dataset.sentenceIndex = sentenceIndex;

        const textContentDiv = document.createElement('div');
        textContentDiv.className = 'sentence-content';

        const tokens = tokenizeText(subtitle.text);

        tokens.forEach((token, tokenIndex) => {
            if (token.isWhitespace) {
                const spaceSpan = document.createElement('span');
                spaceSpan.textContent = token.text;
                textContentDiv.appendChild(spaceSpan);
            } else if (token.isPunctuation) {
                const punctSpan = document.createElement('span');
                punctSpan.className = 'punctuation';
                punctSpan.textContent = token.text;
                textContentDiv.appendChild(punctSpan);
            } else {
                const isAnswered = isWordAnswered(sentenceIndex, tokenIndex);

                if (properNouns.has(token.text)) {
                    const properNounSpan = document.createElement('span');
                    properNounSpan.className = 'proper-noun';
                    properNounSpan.textContent = token.text;
                    properNounSpan.dataset.word = token.text;
                    properNounSpan.addEventListener('contextmenu', (e) => {
                        e.preventDefault();
                        showContextMenu(e, token.text, true);
                    });
                    textContentDiv.appendChild(properNounSpan);
                } else if (isAnswered) {
                    const answeredSpan = document.createElement('span');
                    answeredSpan.className = 'answered-word';
                    answeredSpan.textContent = token.text;
                    answeredSpan.dataset.word = token.text;
                    answeredSpan.addEventListener('contextmenu', (e) => {
                        e.preventDefault();
                        showContextMenu(e, token.text, false);
                    });
                    textContentDiv.appendChild(answeredSpan);
                    totalWords++;
                } else {
                    const inputWrapper = document.createElement('span');
                    inputWrapper.className = 'word-input-wrapper';

                    const input = document.createElement('input');
                    input.type = 'text';
                    input.className = 'word-input';
                    input.dataset.answer = token.text;
                    input.dataset.sentenceIndex = sentenceIndex;
                    input.dataset.tokenIndex = tokenIndex;

                    const textWidth = getTextWidth(token.text);
                    const inputWidth = Math.max(textWidth + 30, 50);
                    input.style.width = `${inputWidth}px`;
                    input.placeholder = '_'.repeat(token.text.length);

                    input.addEventListener('keydown', handleKeydown);
                    input.addEventListener('focus', () => {
                        input.parentElement.classList.add('focused');
                    });
                    input.addEventListener('blur', () => {
                        input.parentElement.classList.remove('focused');
                    });
                    input.addEventListener('contextmenu', (e) => {
                        e.preventDefault();
                        currentContextInput = input;
                        showContextMenu(e, token.text, false);
                    });

                    inputWrapper.appendChild(input);
                    textContentDiv.appendChild(inputWrapper);
                    allInputs.push(input);
                    totalWords++;
                }
            }
        });

        sentenceDiv.appendChild(textContentDiv);

        if (isSentenceCompleted(sentenceIndex)) {
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'btn-delete-sentence';
            deleteBtn.textContent = '删除句子';
            deleteBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteSentence(sentenceIndex);
            });
            sentenceDiv.appendChild(deleteBtn);
        }

        sentenceDiv.addEventListener('click', (e) => {
            if (e.target.tagName !== 'INPUT' && e.target.tagName !== 'BUTTON') {
                jumpToSubtitle(sentenceIndex);
            }
        });

        subtitleText.appendChild(sentenceDiv);
    });

    createContextMenu();

    subtitleText.scrollTop = scrollTop;

    if (previousActiveIndex >= 0 && !deletedSentences.has(previousActiveIndex)) {
        setTimeout(() => {
            updateActiveSubtitleWithoutScroll(previousActiveIndex);
        }, 0);
    }
}

function createContextMenu() {
    if (contextMenu) {
        contextMenu.remove();
    }

    contextMenu = document.createElement('div');
    contextMenu.className = 'context-menu';
    contextMenu.id = 'contextMenu';
    document.body.appendChild(contextMenu);

    document.addEventListener('click', () => {
        hideContextMenu();
    });
}

function showContextMenu(e, word, isProperNoun) {
    hideContextMenu();

    contextMenu.innerHTML = '';

    if (isProperNoun) {
        const removeItem = document.createElement('div');
        removeItem.className = 'context-menu-item danger';
        removeItem.textContent = '取消专有名词';
        removeItem.addEventListener('click', () => {
            removeProperNoun(word);
            hideContextMenu();
        });
        contextMenu.appendChild(removeItem);
    } else {
        const markItem = document.createElement('div');
        markItem.className = 'context-menu-item';
        markItem.textContent = '标记为专有名词';
        markItem.addEventListener('click', () => {
            addProperNoun(word);
            hideContextMenu();
        });
        contextMenu.appendChild(markItem);
    }

    contextMenu.style.left = `${e.pageX}px`;
    contextMenu.style.top = `${e.pageY}px`;
    contextMenu.classList.add('show');
}

function hideContextMenu() {
    if (contextMenu) {
        contextMenu.classList.remove('show');
    }
}

function handleKeydown(e) {
    const input = e.target;
    const answer = input.dataset.answer;
    const sentenceIndex = parseInt(input.dataset.sentenceIndex);
    const tokenIndex = parseInt(input.dataset.tokenIndex);

    if (e.key === 'Enter') {
        const userInput = input.value;

        if (userInput === answer) {
            input.classList.remove('incorrect');
            input.classList.add('correct');
            input.disabled = true;

            markWordAsAnswered(sentenceIndex, tokenIndex, answer);

            setTimeout(() => {
                focusNextInput(input);
            }, 300);
        } else {
            input.classList.add('incorrect');
            input.value = '';

            setTimeout(() => {
                input.classList.remove('incorrect');
            }, 500);
        }
    }
}

function focusNextInput(currentInput) {
    const currentIndex = allInputs.indexOf(currentInput);
    const currentSentenceIndex = parseInt(currentInput.dataset.sentenceIndex);

    for (let i = currentIndex + 1; i < allInputs.length; i++) {
        const nextInput = allInputs[i];
        const nextSentenceIndex = parseInt(nextInput.dataset.sentenceIndex);

        if (nextSentenceIndex !== currentSentenceIndex) {
            return;
        }

        if (!nextInput.disabled) {
            nextInput.focus();
            return;
        }
    }
}

function jumpToSubtitle(index) {
    if (index < 0 || index >= subtitles.length) return;
    if (deletedSentences.has(index)) return;

    const subtitle = subtitles[index];
    mediaPlayer.currentTime = subtitle.start;

    if (loopMode) {
        loopingSubtitle = subtitle;
    }

    mediaPlayer.play();
    updateActiveSubtitle(index);

    setTimeout(() => {
        focusFirstInputInSentence(index);
    }, 100);
}

function focusFirstInputInSentence(sentenceIndex) {
    for (let i = 0; i < allInputs.length; i++) {
        const input = allInputs[i];
        const inputSentenceIndex = parseInt(input.dataset.sentenceIndex);

        if (inputSentenceIndex === sentenceIndex && !input.disabled) {
            input.focus();
            return;
        }
    }
}

function updateActiveSubtitle(index) {
    const allLines = document.querySelectorAll('.subtitle-line');
    allLines.forEach(line => line.classList.remove('active'));

    if (index >= 0 && index < subtitles.length) {
        for (let i = 0; i < allLines.length; i++) {
            const line = allLines[i];
            const lineSentenceIndex = parseInt(line.dataset.sentenceIndex);

            if (lineSentenceIndex === index) {
                line.classList.add('active');
                line.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center'
                });
                break;
            }
        }
    }

    currentSubtitleIndex = index;
}

function updateActiveSubtitleWithoutScroll(index) {
    const allLines = document.querySelectorAll('.subtitle-line');
    allLines.forEach(line => line.classList.remove('active'));

    if (index >= 0 && index < subtitles.length) {
        for (let i = 0; i < allLines.length; i++) {
            const line = allLines[i];
            const lineSentenceIndex = parseInt(line.dataset.sentenceIndex);

            if (lineSentenceIndex === index) {
                line.classList.add('active');
                break;
            }
        }
    }

    currentSubtitleIndex = index;
}

function findCurrentSubtitle(currentTime) {
    for (let i = 0; i < subtitles.length; i++) {
        if (deletedSentences.has(i)) {
            continue;
        }

        if (currentTime >= subtitles[i].start && currentTime <= subtitles[i].end) {
            return i;
        }
    }
    return -1;
}

mediaPlayer.addEventListener('timeupdate', () => {
    const currentTime = mediaPlayer.currentTime;
    const newIndex = findCurrentSubtitle(currentTime);

    if (newIndex !== currentSubtitleIndex) {
        updateActiveSubtitle(newIndex);
    }

    if (loopMode && loopingSubtitle) {
        if (currentTime >= loopingSubtitle.end) {
            mediaPlayer.currentTime = loopingSubtitle.start;
        }
    }
});

mediaPlayer.addEventListener('ended', () => {
    if (!loopMode) {
        updateActiveSubtitle(-1);
    }
});

loopBtn.addEventListener('click', () => {
    loopMode = !loopMode;

    if (loopMode) {
        loopBtn.textContent = '单句循环：开';
        loopBtn.classList.add('active');

        if (currentSubtitleIndex >= 0) {
            loopingSubtitle = subtitles[currentSubtitleIndex];
        }
    } else {
        loopBtn.textContent = '单句循环：关';
        loopBtn.classList.remove('active');
        loopingSubtitle = null;
    }
});

playBtn.addEventListener('click', () => {
    mediaPlayer.play();
});

pauseBtn.addEventListener('click', () => {
    mediaPlayer.pause();
});

listBtn.addEventListener('click', () => {
    window.location.href = '/list';
});

const mediaExtension = mediaFile.split('.').pop().toLowerCase();
const audioExtensions = ['mp3', 'wav', 'aac', 'ogg', 'flac', 'm4a'];

if (audioExtensions.includes(mediaExtension)) {
    const audioElement = document.createElement('audio');
    audioElement.id = 'mediaPlayer';
    audioElement.controls = true;
    audioElement.innerHTML = `<source src="/uploads/${mediaFile}">您的浏览器不支持音频播放。`;

    const oldPlayer = document.getElementById('mediaPlayer');
    oldPlayer.parentNode.replaceChild(audioElement, oldPlayer);
}

loopBtn.textContent = '单句循环：开';
loopBtn.classList.add('active');

loadSubtitles();
