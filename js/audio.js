export function initAudio(songs) {
    if (!songs || songs.length === 0) return;

    const audio = document.getElementById('audioPlayer');
    const playBtn = document.getElementById('btnPlay');
    const playIcon = document.getElementById('playIcon');
    const prevBtn = document.getElementById('btnPrev');
    const nextBtn = document.getElementById('btnNext');
    const shuffleBtn = document.getElementById('btnShuffle');
    const repeatBtn = document.getElementById('btnRepeat');
    const progressBar = document.getElementById('progressBar');
    const progressContainer = document.getElementById('progressBarContainer');
    const songTitleEl = document.getElementById('songTitle');
    const songArtistEl = document.getElementById('songArtist');
    const currentTimeEl = document.getElementById('currentTime');
    const totalDurationEl = document.getElementById('totalDuration');

    if (!audio || !playBtn || !playIcon) return;

    let songIndex = parseInt(localStorage.getItem('mylove_songIndex'), 10);
    if (isNaN(songIndex) || songIndex < 0 || songIndex >= songs.length) {
        songIndex = 0;
    }

    let isShuffle = localStorage.getItem('mylove_shuffle') === 'true';
    let isRepeat = localStorage.getItem('mylove_repeat') === 'true';
    let lastStorageSave = 0;
    let isSeeking = false;
    let pendingLoadedHandler = null;

    // Aplica estado visual inicial de shuffle/repeat
    if (shuffleBtn) {
        shuffleBtn.classList.toggle('text-pink-500', isShuffle);
        shuffleBtn.classList.toggle('text-gray-400', !isShuffle);
    }
    if (repeatBtn) {
        audio.loop = isRepeat;
        repeatBtn.classList.toggle('text-pink-500', isRepeat);
        repeatBtn.classList.toggle('text-gray-400', !isRepeat);
    }

    function restoreTime() {
        const savedTime = parseFloat(localStorage.getItem('mylove_currentTime'));
        if (!isNaN(savedTime) && isFinite(audio.duration) && savedTime >= 0 && savedTime < audio.duration) {
            audio.currentTime = savedTime;
        }
    }

    function updateMediaSession(song) {
        if ('mediaSession' in navigator) {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: song.title,
                artist: song.artist,
                album: 'MyLove',
                artwork: [
                    { src: 'tela-inicial/nova.jpg', sizes: '512x512', type: 'image/jpeg' }
                ]
            });
        }
    }

    function updatePositionState() {
        if ('mediaSession' in navigator && 'setPositionState' in navigator.mediaSession) {
            if (isFinite(audio.duration) && audio.duration > 0) {
                try {
                    navigator.mediaSession.setPositionState({
                        duration: audio.duration,
                        playbackRate: audio.playbackRate,
                        position: Math.min(audio.currentTime, audio.duration)
                    });
                } catch (_) {
                    // Ignora se navegador não aceitar o estado atual
                }
            }
        }
    }

    function emitSongChange(song) {
        window.__myloveCurrentSong = song;
        document.dispatchEvent(new CustomEvent('mylove:songchange', {
            detail: { song, index: songIndex }
        }));
    }

    function emitTimeUpdate() {
        document.dispatchEvent(new CustomEvent('mylove:timeupdate', {
            detail: {
                currentTime: audio.currentTime,
                duration: audio.duration
            }
        }));
    }

    function emitPlayState(isPlaying) {
        document.dispatchEvent(new CustomEvent('mylove:playstate', {
            detail: { isPlaying }
        }));
    }

    function loadSong(index, shouldRestore = false) {
        const song = songs[index];
        if (!song) return;

        // Evita leak de listener caso o usuário troque de faixa rapidamente
        if (pendingLoadedHandler) {
            audio.removeEventListener('loadedmetadata', pendingLoadedHandler);
            pendingLoadedHandler = null;
        }

        audio.src = song.src;
        if (songTitleEl) songTitleEl.innerText = song.title;
        if (songArtistEl) songArtistEl.innerText = song.artist;
        if (progressBar) progressBar.style.width = '0%';
        if (currentTimeEl) currentTimeEl.innerText = '0:00';
        if (totalDurationEl) totalDurationEl.innerText = '0:00';

        localStorage.setItem('mylove_songIndex', index.toString());
        updateMediaSession(song);
        emitSongChange(song);

        if (shouldRestore) {
            if (audio.readyState >= 1) {
                restoreTime();
                emitTimeUpdate();
            } else {
                pendingLoadedHandler = () => {
                    restoreTime();
                    emitTimeUpdate();
                    updatePositionState();
                    audio.removeEventListener('loadedmetadata', pendingLoadedHandler);
                    pendingLoadedHandler = null;
                };
                audio.addEventListener('loadedmetadata', pendingLoadedHandler);
            }
        } else {
            pendingLoadedHandler = () => {
                if (totalDurationEl && isFinite(audio.duration)) {
                    totalDurationEl.innerText = formatTime(audio.duration);
                }
                emitTimeUpdate();
                updatePositionState();
                audio.removeEventListener('loadedmetadata', pendingLoadedHandler);
                pendingLoadedHandler = null;
            };
            audio.addEventListener('loadedmetadata', pendingLoadedHandler);
        }
    }

    function togglePlay() {
        if (audio.paused) {
            audio.play().catch(e => console.error('Erro ao tocar áudio:', e));
        } else {
            audio.pause();
        }
    }

    function nextSong() {
        if (isShuffle && songs.length > 1) {
            let newIndex = songIndex;
            while (newIndex === songIndex) {
                newIndex = Math.floor(Math.random() * songs.length);
            }
            songIndex = newIndex;
        } else {
            songIndex = (songIndex + 1) % songs.length;
        }
        localStorage.setItem('mylove_currentTime', '0');
        loadSong(songIndex, false);
        audio.play().catch(e => console.error(e));
    }

    function prevSong() {
        // Se a música já tocou por mais de 3 segundos, reinicia a atual
        if (audio.currentTime > 3) {
            audio.currentTime = 0;
            audio.play().catch(e => console.error(e));
            return;
        }
        songIndex = (songIndex - 1 + songs.length) % songs.length;
        localStorage.setItem('mylove_currentTime', '0');
        loadSong(songIndex, false);
        audio.play().catch(e => console.error(e));
    }

    playBtn.addEventListener('click', togglePlay);
    if (nextBtn) nextBtn.addEventListener('click', nextSong);
    if (prevBtn) prevBtn.addEventListener('click', prevSong);

    audio.addEventListener('ended', () => {
        if (!isRepeat) {
            nextSong();
        }
    });

    audio.addEventListener('error', () => {
        console.warn('Erro ao carregar faixa:', songs[songIndex]?.src);
        if (songArtistEl) {
            songArtistEl.innerText = 'Erro ao reproduzir faixa';
        }
    });

    if (shuffleBtn) {
        shuffleBtn.addEventListener('click', () => {
            isShuffle = !isShuffle;
            localStorage.setItem('mylove_shuffle', String(isShuffle));
            shuffleBtn.classList.toggle('text-pink-500', isShuffle);
            shuffleBtn.classList.toggle('text-gray-400', !isShuffle);
        });
    }

    if (repeatBtn) {
        repeatBtn.addEventListener('click', () => {
            isRepeat = !isRepeat;
            audio.loop = isRepeat;
            localStorage.setItem('mylove_repeat', String(isRepeat));
            repeatBtn.classList.toggle('text-pink-500', isRepeat);
            repeatBtn.classList.toggle('text-gray-400', !isRepeat);
        });
    }

    audio.addEventListener('play', () => {
        playIcon.classList.replace('fa-play', 'fa-pause');
        playIcon.classList.remove('ml-1');
        if ('mediaSession' in navigator) {
            navigator.mediaSession.playbackState = 'playing';
        }
        emitPlayState(true);
    });

    audio.addEventListener('pause', () => {
        playIcon.classList.replace('fa-pause', 'fa-play');
        playIcon.classList.add('ml-1');
        if ('mediaSession' in navigator) {
            navigator.mediaSession.playbackState = 'paused';
        }
        emitPlayState(false);
    });

    audio.addEventListener('seeked', () => {
        emitTimeUpdate();
        updatePositionState();
    });

    audio.addEventListener('timeupdate', () => {
        const current = audio.currentTime;
        const duration = audio.duration;
        if (isFinite(duration) && duration > 0) {
            const percent = (current / duration) * 100;
            if (!isSeeking && progressBar) {
                progressBar.style.width = `${percent}%`;
            }
            if (progressContainer) {
                progressContainer.setAttribute('aria-valuenow', Math.round(percent).toString());
            }
            if (currentTimeEl) currentTimeEl.innerText = formatTime(current);
            if (totalDurationEl) totalDurationEl.innerText = formatTime(duration);

            emitTimeUpdate();

            // Gravação no localStorage com throttle (a cada 2 segundos)
            const now = Date.now();
            if (now - lastStorageSave > 2000) {
                localStorage.setItem('mylove_currentTime', current.toString());
                updatePositionState();
                lastStorageSave = now;
            }
        }
    });

    function seekFromClientX(clientX) {
        if (!progressContainer || !isFinite(audio.duration) || audio.duration <= 0) return;
        const rect = progressContainer.getBoundingClientRect();
        const clickX = clientX - rect.left;
        const percent = Math.max(0, Math.min(1, clickX / rect.width));
        audio.currentTime = percent * audio.duration;
        if (progressBar) progressBar.style.width = `${percent * 100}%`;
        if (currentTimeEl) currentTimeEl.innerText = formatTime(audio.currentTime);
        localStorage.setItem('mylove_currentTime', audio.currentTime.toString());
        emitTimeUpdate();
        updatePositionState();
    }

    if (progressContainer) {
        progressContainer.addEventListener('click', (e) => {
            seekFromClientX(e.clientX);
        });

        progressContainer.addEventListener('pointerdown', (e) => {
            isSeeking = true;
            progressContainer.setPointerCapture?.(e.pointerId);
            seekFromClientX(e.clientX);
        });

        progressContainer.addEventListener('pointermove', (e) => {
            if (!isSeeking) return;
            seekFromClientX(e.clientX);
        });

        const endSeek = () => { isSeeking = false; };
        progressContainer.addEventListener('pointerup', endSeek);
        progressContainer.addEventListener('pointercancel', endSeek);
    }

    function formatTime(sec) {
        if (!isFinite(sec) || isNaN(sec)) return '0:00';
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    }

    // Suporte aos controles da barra de notificação/tela de bloqueio (MediaSession)
    if ('mediaSession' in navigator) {
        try {
            navigator.mediaSession.setActionHandler('play', togglePlay);
            navigator.mediaSession.setActionHandler('pause', togglePlay);
            navigator.mediaSession.setActionHandler('previoustrack', prevSong);
            navigator.mediaSession.setActionHandler('nexttrack', nextSong);
        } catch (e) {
            // Ignora navegadores que não suportam certas ações
        }
    }

    loadSong(songIndex, true);
}
