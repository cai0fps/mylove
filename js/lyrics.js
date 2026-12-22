const LYRICS_CACHE_PREFIX = 'mylove_lyrics_cache_v1_';
const LRCLIB_BASE = 'https://lrclib.net/api';

function isPlaceholderEntry(entry) {
    if (!entry || !Array.isArray(entry.lines) || entry.lines.length === 0) return true;
    return entry.lines.some((line) =>
        typeof line.text === 'string' &&
        line.text.includes('Sincronize os versos desta música em lyrics.json')
    );
}

function parseLrc(lrcText) {
    if (!lrcText || typeof lrcText !== 'string') return [];
    const lines = [];
    const timeTagRegex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

    for (const rawLine of lrcText.split(/\r?\n/)) {
        const trimmed = rawLine.trim();
        if (!trimmed) continue;

        const timestamps = [];
        let match;
        timeTagRegex.lastIndex = 0;
        while ((match = timeTagRegex.exec(trimmed)) !== null) {
            const minutes = parseInt(match[1], 10);
            const seconds = parseInt(match[2], 10);
            const fractionRaw = match[3] || '0';
            const fraction = parseInt(fractionRaw, 10) / Math.pow(10, fractionRaw.length);
            timestamps.push(minutes * 60 + seconds + fraction);
        }

        if (timestamps.length === 0) continue;

        const text = trimmed.replace(timeTagRegex, '').trim();
        if (!text) continue;

        for (const time of timestamps) {
            lines.push({ time, text });
        }
    }

    lines.sort((a, b) => a.time - b.time);
    return lines;
}

function parsePlainLyrics(plainText) {
    if (!plainText || typeof plainText !== 'string') return [];
    return plainText
        .split(/\r?\n/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((text) => ({ time: null, text }));
}

function readOfflineCache(songSrc) {
    try {
        const raw = localStorage.getItem(LYRICS_CACHE_PREFIX + songSrc);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.lines) && parsed.lines.length > 0) {
            return parsed;
        }
    } catch (_) {
        // Ignora cache inválido
    }
    return null;
}

function writeOfflineCache(songSrc, payload) {
    try {
        localStorage.setItem(LYRICS_CACHE_PREFIX + songSrc, JSON.stringify({
            synced: Boolean(payload.synced),
            lines: payload.lines,
            savedAt: Date.now()
        }));
    } catch (_) {
        // Ignora se o storage estiver cheio
    }
}

const inFlightRequests = new Map();

async function fetchFromLrclib(song) {
    if (!song || !song.title) return null;

    if (song.src && inFlightRequests.has(song.src)) {
        return inFlightRequests.get(song.src);
    }

    const promise = fetchFromLrclibUncached(song).finally(() => {
        if (song.src) inFlightRequests.delete(song.src);
    });

    if (song.src) inFlightRequests.set(song.src, promise);
    return promise;
}

async function fetchFromLrclibUncached(song) {
    const cleanArtist = (song.artist || '').split('&')[0].split(',')[0].trim();
    const headers = { 'Lrclib-Client': 'MyLove/1.0' };

    // 1. Tenta busca exata (/api/get)
    try {
        const params = new URLSearchParams({
            track_name: song.title,
            artist_name: song.artist || ''
        });
        const res = await fetch(`${LRCLIB_BASE}/get?${params.toString()}`, { headers });
        if (res.ok) {
            const data = await res.json();
            const syncedLines = parseLrc(data.syncedLyrics);
            if (syncedLines.length > 0) {
                return { synced: true, lines: syncedLines };
            }
            const plainLines = parsePlainLyrics(data.plainLyrics);
            if (plainLines.length > 0) {
                return { synced: false, lines: plainLines };
            }
        }
    } catch (_) {
        // Continua para tentativa de search
    }

    // 2. Fallback: busca flexível (/api/search)
    const queries = [
        new URLSearchParams({ track_name: song.title, artist_name: cleanArtist }),
        new URLSearchParams({ q: `${song.title} ${cleanArtist}`.trim() })
    ];

    for (const params of queries) {
        try {
            const res = await fetch(`${LRCLIB_BASE}/search?${params.toString()}`, { headers });
            if (!res.ok) continue;
            const results = await res.json();
            if (!Array.isArray(results) || results.length === 0) continue;

            // Prioriza resultados com letra sincronizada
            const withSynced = results.find((r) => typeof r.syncedLyrics === 'string' && r.syncedLyrics.trim().length > 0);
            if (withSynced) {
                const syncedLines = parseLrc(withSynced.syncedLyrics);
                if (syncedLines.length > 0) {
                    return { synced: true, lines: syncedLines };
                }
            }

            const withPlain = results.find((r) => typeof r.plainLyrics === 'string' && r.plainLyrics.trim().length > 0);
            if (withPlain) {
                const plainLines = parsePlainLyrics(withPlain.plainLyrics);
                if (plainLines.length > 0) {
                    return { synced: false, lines: plainLines };
                }
            }
        } catch (_) {
            // Sem internet ou falha de CORS/rede
        }
    }

    return null;
}

export function initLyrics(lyricsData, allSongs = []) {
    const audio = document.getElementById('audioPlayer');
    const card = document.getElementById('lyricsCard');
    const previewContainer = document.getElementById('lyricsPreview');
    const btnExpand = document.getElementById('btnExpandLyrics');
    const statusBadge = document.getElementById('lyricsStatusBadge');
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
    let currentIsSynced = false;
    let activeLineIndex = -1;
    let isModalOpen = false;
    let userScrolling = false;
    let scrollTimeout = null;
    let renderToken = 0;

    function formatTime(sec) {
        if (!isFinite(sec) || isNaN(sec)) return '0:00';
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    }

    function setStatus(text) {
        if (statusBadge) statusBadge.textContent = text;
    }

    function getSongMeta(song) {
        if (!song || !lyricsData) return null;
        return lyricsData[song.src] || null;
    }

    const dynamicBgTint = document.getElementById('dynamicBgTint');

    function applyAccentColor(color) {
        const bg = color || '#8b1e3f';
        card.style.background = `linear-gradient(160deg, ${bg} 0%, #121212 140%)`;
        if (modalBg) {
            modalBg.style.background = `linear-gradient(180deg, ${bg} 0%, #0d0d0d 120%)`;
        }
        if (dynamicBgTint) {
            dynamicBgTint.style.background = `radial-gradient(circle at 50% 18%, ${bg} 0%, transparent 68%)`;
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

    function renderLines(lines, isSynced) {
        currentLines = lines;
        currentIsSynced = isSynced;
        activeLineIndex = -1;

        previewContainer.innerHTML = '';
        fullContainer.innerHTML = '';

        const previewFragment = document.createDocumentFragment();
        const fullFragment = document.createDocumentFragment();

        lines.forEach((line, idx) => {
            previewFragment.appendChild(createLineElement(line, idx, false));
            fullFragment.appendChild(createLineElement(line, idx, true));
        });

        previewContainer.appendChild(previewFragment);
        fullContainer.appendChild(fullFragment);

        if (isSynced) {
            syncActiveLine(audio ? audio.currentTime : 0);
        } else {
            // Letra sem timestamps: todas legíveis em modo leitura
            updateLineClasses(previewContainer, -1, true);
            updateLineClasses(fullContainer, -1, true);
        }
    }

    function showMessage(msg) {
        currentLines = [];
        currentIsSynced = false;
        activeLineIndex = -1;
        const makeMsg = () => {
            const p = document.createElement('p');
            p.className = 'text-white/80 text-base font-medium leading-relaxed';
            p.textContent = msg;
            return p;
        };
        previewContainer.innerHTML = '';
        fullContainer.innerHTML = '';
        previewContainer.appendChild(makeMsg());
        fullContainer.appendChild(makeMsg());
    }

    async function loadLyricsForSong(song) {
        const myToken = ++renderToken;
        currentSong = song;

        const meta = getSongMeta(song);
        applyAccentColor(meta?.color);

        if (modalTitle) modalTitle.textContent = song?.title || 'Letras';
        if (modalArtist) modalArtist.textContent = song?.artist || '';

        if (!song) {
            setStatus('Offline');
            showMessage('Selecione uma música para ver a letra.');
            return;
        }

        // 1. Prioridade: letra manual cadastrada em lyrics.json
        if (meta && !isPlaceholderEntry(meta)) {
            const hasTimes = meta.lines.some((l) => typeof l.time === 'number');
            setStatus(hasTimes ? 'Sincronizada' : 'Letra local');
            renderLines(meta.lines, hasTimes);
            return;
        }

        // 2. Prioridade: cache offline local (instantâneo, sem internet)
        const cached = readOfflineCache(song.src);
        if (cached) {
            setStatus(cached.synced ? 'Offline ✓' : 'Offline (texto)');
            renderLines(cached.lines, cached.synced);
            return;
        }

        // 3. Busca online via LRCLIB e salva offline automaticamente
        setStatus('Buscando...');
        showMessage('Buscando letra sincronizada...');

        const fetched = await fetchFromLrclib(song);
        if (myToken !== renderToken) return;

        if (fetched && fetched.lines.length > 0) {
            writeOfflineCache(song.src, fetched);
            setStatus(fetched.synced ? 'Sincronizada • Offline ✓' : 'Salva offline ✓');
            renderLines(fetched.lines, fetched.synced);
        } else if (!navigator.onLine) {
            setStatus('Sem internet');
            showMessage('Sem conexão no momento. Conecte-se uma vez para salvar esta letra offline.');
        } else {
            setStatus('Não encontrada');
            showMessage('Não encontramos a letra desta faixa na biblioteca online ainda.');
        }
    }

    // Pré-carrega suavemente as letras das demais músicas para funcionar 100% offline depois
    async function prefetchAllForOffline(songs) {
        if (!Array.isArray(songs) || !navigator.onLine) return;
        for (const song of songs) {
            if (!song || !song.src) continue;
            const meta = getSongMeta(song);
            if (meta && !isPlaceholderEntry(meta)) continue;
            if (readOfflineCache(song.src)) continue;

            try {
                const fetched = await fetchFromLrclib(song);
                if (fetched && fetched.lines.length > 0) {
                    writeOfflineCache(song.src, fetched);
                }
            } catch (_) {
                // Ignora falhas individuais no prefetch
            }
            // Pausa educada para não sobrecarregar a API pública
            await new Promise((resolve) => setTimeout(resolve, 650));
        }
    }

    function findActiveIndex(currentTime) {
        if (!currentIsSynced || currentLines.length === 0) return -1;
        let idx = -1;
        for (let i = 0; i < currentLines.length; i++) {
            const t = currentLines[i].time;
            if (typeof t === 'number' && currentTime + 0.15 >= t) {
                idx = i;
            }
        }
        return idx;
    }

    function updateLineClasses(container, newIndex, plainMode = false) {
        const children = container.children;
        for (let i = 0; i < children.length; i++) {
            const el = children[i];
            if (!el.classList || !el.classList.contains('lyric-line')) continue;
            el.classList.remove('active', 'past', 'upcoming');
            if (plainMode) {
                el.classList.add('active');
            } else if (newIndex === -1) {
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
        if (!container) return;
        if (isFull && userScrolling) return;

        if (index < 0 || !container.children[index]) {
            container.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }

        const activeEl = container.children[index];
        const containerRect = container.getBoundingClientRect();
        if (containerRect.height === 0) return;

        const activeRect = activeEl.getBoundingClientRect();
        const relativeTop = (activeRect.top - containerRect.top) + container.scrollTop;
        const targetTop = relativeTop - ((container.clientHeight - activeRect.height) * (isFull ? 0.38 : 0.35));

        container.scrollTo({
            top: Math.max(0, targetTop),
            behavior: 'smooth'
        });
    }

    function syncActiveLine(currentTime) {
        if (!currentIsSynced) return;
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

    fullContainer.addEventListener('scroll', () => {
        if (!isModalOpen) return;
        userScrolling = true;
        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
            userScrolling = false;
        }, 3500);
    }, { passive: true });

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

    document.addEventListener('mylove:songchange', (e) => {
        loadLyricsForSong(e.detail?.song || null);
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

    if (audio) {
        updatePlayIcon(!audio.paused);
        if (window.__myloveCurrentSong) {
            loadLyricsForSong(window.__myloveCurrentSong);
        }
    }

    // Inicia cache offline em segundo plano após 2 segundos
    if (Array.isArray(allSongs) && allSongs.length > 0) {
        setTimeout(() => prefetchAllForOffline(allSongs), 2000);
    }
}
