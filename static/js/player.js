let subtitles = [];
let currentSubtitleIndex = -1;
let loopMode = false;
let loopingSubtitle = null;
let allInputs = [];

const mediaPlayer = document.getElementById('mediaPlayer');
const subtitleText = document.getElementById('subtitleText');
const loopBtn = document.getElementById('loopBtn');
const playBtn = document.getElementById('playBtn');
const pauseBtn = document.getElementById('pauseBtn');
const listBtn = document.getElementById('listBtn');

async function loadSubtitles() {
    try {
        const response = await fetch(`/api/subtitles/${subtitleFile}`);
        subtitles = await response.json();
        renderSubtitles();
    } catch (error) {
        console.error('Failed to load subtitles:', error);
        subtitleText.innerHTML = '<p>加载字幕失败</p>';
    }
}

function tokenizeText(text) {
    const tokens = [];
    const regex = /(\S+|\s+)/g;
    let match;

    while ((match = regex.exec(text)) !== null) {
        tokens.push(match[0]);
    }

    return tokens;
}

function renderSubtitles() {
    subtitleText.innerHTML = '';
    allInputs = [];

    subtitles.forEach((subtitle, sentenceIndex) => {
        const sentenceDiv = document.createElement('div');
        sentenceDiv.className = 'subtitle-line';
        sentenceDiv.dataset.index = sentenceIndex;

        const tokens = tokenizeText(subtitle.text);

        tokens.forEach((token, tokenIndex) => {
            if (token.trim() === '') {
                const spaceSpan = document.createElement('span');
                spaceSpan.textContent = token;
                sentenceDiv.appendChild(spaceSpan);
            } else {
                const inputWrapper = document.createElement('span');
                inputWrapper.className = 'word-input-wrapper';

                const input = document.createElement('input');
                input.type = 'text';
                input.className = 'word-input';
                input.dataset.answer = token;
                input.dataset.sentenceIndex = sentenceIndex;
                input.dataset.tokenIndex = tokenIndex;
                input.style.width = `${Math.max(token.length * 0.7, 3)}em`;
                input.placeholder = '_'.repeat(token.length);

                input.addEventListener('input', handleInput);
                input.addEventListener('keydown', handleKeydown);
                input.addEventListener('focus', () => {
                    input.parentElement.classList.add('focused');
                });
                input.addEventListener('blur', () => {
                    input.parentElement.classList.remove('focused');
                });

                inputWrapper.appendChild(input);
                sentenceDiv.appendChild(inputWrapper);
                allInputs.push(input);
            }
        });

        sentenceDiv.addEventListener('click', (e) => {
            if (e.target.tagName !== 'INPUT') {
                jumpToSubtitle(sentenceIndex);
            }
        });

        subtitleText.appendChild(sentenceDiv);
    });
}

function handleInput(e) {
    const input = e.target;
    const answer = input.dataset.answer;
    const userInput = input.value;

    if (userInput === answer) {
        input.classList.remove('incorrect');
        input.classList.add('correct');
        input.disabled = true;

        setTimeout(() => {
            focusNextInput(input);
        }, 100);
    }
}

function handleKeydown(e) {
    const input = e.target;
    const answer = input.dataset.answer;

    if (e.key === 'Enter') {
        const userInput = input.value;

        if (userInput === answer) {
            input.classList.remove('incorrect');
            input.classList.add('correct');
            input.disabled = true;
            focusNextInput(input);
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

    for (let i = currentIndex + 1; i < allInputs.length; i++) {
        if (!allInputs[i].disabled) {
            allInputs[i].focus();
            return;
        }
    }
}

function jumpToSubtitle(index) {
    if (index < 0 || index >= subtitles.length) return;

    const subtitle = subtitles[index];
    mediaPlayer.currentTime = subtitle.start;

    if (loopMode) {
        loopingSubtitle = subtitle;
    }

    mediaPlayer.play();
    updateActiveSubtitle(index);
}

function updateActiveSubtitle(index) {
    const allLines = document.querySelectorAll('.subtitle-line');
    allLines.forEach(line => line.classList.remove('active'));

    if (index >= 0 && index < allLines.length) {
        const activeLine = allLines[index];
        activeLine.classList.add('active');

        activeLine.scrollIntoView({
            behavior: 'smooth',
            block: 'center'
        });
    }

    currentSubtitleIndex = index;
}

function findCurrentSubtitle(currentTime) {
    for (let i = 0; i < subtitles.length; i++) {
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

loadSubtitles();
