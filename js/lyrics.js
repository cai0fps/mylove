export function initLyrics(lyricsData) {
    const audio = document.getElementById('audioPlayer');
    const card = document.getElementById('lyricsCard');
    const previewContainer = document.getElementById('lyricsPreview');
    const btnExpand = document.getElementById('btnExpandLyrics');
    const modal = document.getElementById('lyricsModal');
    const btnClose = document.getElementById('btnCloseLyrics');
    const modalBg = document.getElementById('lyricsModalBg');
    const fullContainer = document.getElementById('lyricsFullContainer');
    const modalTitle = document.getElementById('lyricsModalTitle');
    const modalArtist = document.getElementById('lyricsModalArtist');

    // Controles do mini-player dentro da tela cheia de letras
    const modalPlayBtn = document.getElementById('btnLyricsPlay');
    const modalPlayIcon = document.getElementById('lyricsPlayIcon');
    const modalProgressBar = document.getElementById('lyricsProgressBar');
    const modalProgressContainer = document.getElementById('lyricsProgressContainer');
    const modalCurrentTime = document.getElementById('lyricsCurrentTime');
    const modalTotalDuration = document.getElementById('lyricsTotalDuration');
    const modalPrevBtn = document.getElementById('btnLyricsPrev');
    const modalNextBtn = document.getElementById('btnLyricsNext');

    if (!card || !previewContainer || !modal || !fullContainer) return;

    let currentSong = null;
    let currentLines = [];
    let activeLineIndex = -1;
    let isModalOpen = false;
    let userScrolling = false;
    let scrollTimeout = null;

    function formatTime(sec) {
        if (!isFinite(sec) || isNaN(sec)) return '0:00';
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    }

    function getSongLyrics(song) {
        if (!song || !lyricsData) return null;
        return lyricsData[song.src] || null;
    }

    function applyAccentColor(color) {
        const bg = color || '#8b1e3f';
        card.style.background = `linear-gradient(160deg, ${bg} 0%, #121212 140%)`;
        if (modalBg) {
            modalBg.style.background = `linear-gradient(180deg, ${bg} 0%, #0d0d0d 120%)`;
        }
    }

    function createLineElement(line, index, isFull) {
        const el = document.createElement('button');
        el.type = 'button';
        el.dataset.index = String(index);
        el.textContent = line.text;
        el.className = isFull
            ? 'lyric-line lyric-line-full text-left w-full block transition-all duration-300 ease-out origin-left'
            : 'lyric-line lyric-line-preview text-left w-full block transition-all duration-300 ease-out origin-left';

        el.addEventListener('click', (e) => {
            e.stopPropagation();
            if (typeof line.time === 'number' && isFinite(line.time) && audio) {
                audio.currentTime = line.time;
                if (audio.paused) {
                    audio.play().catch(() => {});
                }
                userScrolling = false;
                syncActiveLine(line.time);
            }
        });

        return el;
    }

    function renderLyricsForSong(song) {
        currentSong = song;
        activeLineIndex = -1;
        const entry = getSongLyrics(song);
        currentLines = Array.isArray(entry?.lines) ? entry.lines : [];

        applyAccentColor(entry?.color);

        if (modalTitle) modalTitle.textContent = song?.title || 'Letras';
        if (modalArtist) modalArtist.textContent = song?.artist || '';

        previewContainer.innerHTML = '';
        fullContainer.innerHTML = '';

        if (currentLines.length === 0) {
            const emptyMsg = '<p class="text-white/75 text-base font-medium">Ainda não há letra cadastrada para esta música.</p>';
            previewContainer.innerHTML = emptyMsg;
            fullContainer.innerHTML = emptyMsg;
            return;
        }

        const previewFragment = document.createDocumentFragment();
        const fullFragment = document.createDocumentFragment();

        currentLines.forEach((line, idx) => {
            previewFragment.appendChild(createLineElement(line, idx, false));
            fullFragment.appendChild(createLineElement(line, idx, true));
        });

        previewContainer.appendChild(previewFragment);
        fullContainer.appendChild(fullFragment);

        syncActiveLine(audio ? audio.currentTime : 0);
    }

    function findActiveIndex(currentTime) {
        if (currentLines.length === 0) return -1;
        let idx = -1;
        for (let i = 0; i < currentLines.length; i++) {
            const t = currentLines[i].time;
            if (typeof t === 'number' && currentTime + 0.15 >= t) {
                idx = i;
            }
        }
        return idx;
    }

    function updateLineClasses(container, newIndex) {
        const children = container.children;
        for (let i = 0; i < children.length; i++) {
            const el = children[i];
            if (!el.classList || !el.classList.contains('lyric-line')) continue;
            el.classList.remove('active', 'past', 'upcoming');
            if (newIndex === -1) {
                el.classList.add('upcoming');
            } else if (i === newIndex) {
                el.classList.add('active');
            } else if (i < newIndex) {
                el.classList.add('past');
            } else {
                el.classList.add('upcoming');
            }
        }
    }

    function scrollActiveIntoView(container, index, isFull) {
        if (index < 0 || !container.children[index]) return;
        if (isFull && userScrolling) return;

        const activeEl = container.children[index];
        const targetTop = activeEl.offsetTop - (container.clientHeight * (isFull ? 0.35 : 0.30));
        container.scrollTo({
            top: Math.max(0, targetTop),
            behavior: 'smooth'
        });
    }

    function syncActiveLine(currentTime) {
        const newIndex = findActiveIndex(currentTime);
        if (newIndex === activeLineIndex) return;
        activeLineIndex = newIndex;

        updateLineClasses(previewContainer, newIndex);
        updateLineClasses(fullContainer, newIndex);

        if (isModalOpen) {
            scrollActiveIntoView(fullContainer, newIndex, true);
        }
        scrollActiveIntoView(previewContainer, newIndex, false);
    }

    function updateModalProgress(current, duration) {
        if (isFinite(duration) && duration > 0) {
            if (modalProgressBar) modalProgressBar.style.width = `${(current / duration) * 100}%`;
            if (modalCurrentTime) modalCurrentTime.textContent = formatTime(current);
            if (modalTotalDuration) modalTotalDuration.textContent = formatTime(duration);
        }
    }

    function updatePlayIcon(isPlaying) {
        if (!modalPlayIcon) return;
        if (isPlaying) {
            modalPlayIcon.classList.replace('fa-play', 'fa-pause');
            modalPlayIcon.classList.remove('ml-1');
        } else {
            modalPlayIcon.classList.replace('fa-pause', 'fa-play');
            modalPlayIcon.classList.add('ml-1');
        }
    }

    function openModal() {
        isModalOpen = true;
        userScrolling = false;
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        document.body.style.overflow = 'hidden';

        // Pequeno atraso para garantir transição de opacidade e altura antes do scroll
        requestAnimationFrame(() => {
            modal.classList.remove('opacity-0');
            modal.classList.add('opacity-100');
            if (activeLineIndex >= 0) {
                scrollActiveIntoView(fullContainer, activeLineIndex, true);
            }
        });
    }

    function closeModal() {
        isModalOpen = false;
        modal.classList.remove('opacity-100');
        modal.classList.add('opacity-0');
        document.body.style.overflow = '';
        setTimeout(() => {
            if (!isModalOpen) {
                modal.classList.add('hidden');
                modal.classList.remove('flex');
            }
        }, 300);
    }

    // Eventos de UI
    if (btnExpand) {
        btnExpand.addEventListener('click', (e) => {
            e.stopPropagation();
            openModal();
        });
    }

    // Tocar no card (fora de uma linha) também abre tela cheia estilo Spotify
    card.addEventListener('click', (e) => {
        if (!e.target.closest('.lyric-line')) {
            openModal();
        }
    });

    if (btnClose) {
        btnClose.addEventListener('click', closeModal);
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && isModalOpen) {
            closeModal();
        }
    });

    // Pausa auto-scroll temporariamente quando o usuário rola manualmente
    fullContainer.addEventListener('scroll', () => {
        if (!isModalOpen) return;
        userScrolling = true;
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
            userScrolling = false;
        }, 3500);
    }, { passive: true });

    // Controles do player no modal de letras
    if (modalPlayBtn) {
        modalPlayBtn.addEventListener('click', () => {
            document.getElementById('btnPlay')?.click();
        });
    }
    if (modalPrevBtn) {
        modalPrevBtn.addEventListener('click', () => {
            document.getElementById('btnPrev')?.click();
        });
    }
    if (modalNextBtn) {
        modalNextBtn.addEventListener('click', () => {
            document.getElementById('btnNext')?.click();
        });
    }
    if (modalProgressContainer && audio) {
        modalProgressContainer.addEventListener('click', (e) => {
            if (!isFinite(audio.duration) || audio.duration <= 0) return;
            const rect = modalProgressContainer.getBoundingClientRect();
            const percent = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            audio.currentTime = percent * audio.duration;
            syncActiveLine(audio.currentTime);
        });
    }

    // Sincroniza com eventos emitidos pelo audio.js
    document.addEventListener('mylove:songchange', (e) => {
        renderLyricsForSong(e.detail?.song || null);
    });

    document.addEventListener('mylove:timeupdate', (e) => {
        const current = e.detail?.currentTime ?? 0;
        const duration = e.detail?.duration ?? 0;
        syncActiveLine(current);
        updateModalProgress(current, duration);
    });

    document.addEventListener('mylove:playstate', (e) => {
        updatePlayIcon(Boolean(e.detail?.isPlaying));
    });

    // Estado inicial caso o áudio já tenha carregado antes do listener
    if (audio) {
        updatePlayIcon(!audio.paused);
        if (window.__myloveCurrentSong) {
            renderLyricsForSong(window.__myloveCurrentSong);
        }
    }
}
