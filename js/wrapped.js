import { loveExplosion } from './ui.js?v=44';

const VIDEO_MP4_FALLBACKS = {
    'tela-wrapped/video1.webm': 'tela-wrapped/video1.mp4',
    'tela-wrapped/Video2.webm': 'tela-wrapped/Video2.mp4'
};

function computeRelationshipStats(startDateString) {
    const start = startDateString ? new Date(startDateString) : null;
    if (!start || isNaN(start.getTime())) {
        return { totalDays: 0, totalHours: 0, totalMonths: 0, daysToNext9: 0 };
    }
    const now = new Date();
    const diffMs = Math.max(0, now - start);
    const totalDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
    let totalMonths = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
    if (now.getDate() < start.getDate()) totalMonths = Math.max(0, totalMonths - 1);

    // Próximo dia 9 (mesversário)
    const next9 = new Date(now.getFullYear(), now.getMonth(), 9, 0, 0, 0);
    if (now.getDate() >= 9) {
        next9.setMonth(next9.getMonth() + 1);
    }
    const daysToNext9 = Math.max(0, Math.ceil((next9 - now) / (1000 * 60 * 60 * 24)));

    return { totalDays, totalHours, totalMonths, daysToNext9 };
}

function buildWrappedDeck(configOrStories) {
    const isArray = Array.isArray(configOrStories);
    const stories = isArray ? configOrStories : (configOrStories?.stories || []);
    const songs = isArray ? [] : (configOrStories?.songs || []);
    const coupleNames = isArray ? 'Nós dois' : (configOrStories?.coupleNames || 'Nós dois');
    const startDate = isArray ? null : (configOrStories?.startDate || null);

    const photoCount = stories.filter((s) => s.type === 'image').length;
    const videoCount = stories.filter((s) => s.type === 'video').length;
    const stats = computeRelationshipStats(startDate);
    const topSongs = songs.slice(0, 3);

    const daysLabel = stats.totalDays === 1 ? 'dia juntos' : 'dias juntos';
    const monthsLabel = stats.totalMonths === 1 ? 'Mês junto' : 'Meses juntos';
    const next9Text = stats.daysToNext9 === 0
        ? 'Hoje é dia 9 — Feliz nosso dia! 🎉'
        : (stats.daysToNext9 === 1 ? 'Falta 1 dia para o próximo dia 9 ❤️' : `Faltam ${stats.daysToNext9} dias para o próximo dia 9 ❤️`);
    const photosLabel = photoCount === 1 ? '1 foto' : `${photoCount} fotos`;
    const videosLabel = videoCount === 1 ? '1 vídeo' : `${videoCount} vídeos`;

    const introSlides = [
        {
            type: 'card',
            duration: 5000,
            bg: 'linear-gradient(155deg, #db2777 0%, #6d28d9 55%, #09090b 100%)',
            render: () => `
                <div class="wrapped-card-anim flex flex-col items-center gap-5">
                    <span class="px-3.5 py-1 rounded-full bg-white/15 border border-white/25 text-[11px] font-bold uppercase tracking-[0.22em] text-pink-100">Wrapped Especial</span>
                    <h2 class="text-4xl font-black tracking-tight leading-tight text-white drop-shadow-lg">A nossa história em um só lugar ✨</h2>
                    <p class="text-lg font-semibold text-white/90">${escapeHtml(coupleNames)}</p>
                    <p class="text-xs text-white/70 mt-4">Toque para avançar • Segure para pausar</p>
                </div>
            `
        },
        {
            type: 'card',
            duration: 5500,
            bg: 'linear-gradient(155deg, #0f766e 0%, #1e3a8a 60%, #09090b 100%)',
            render: () => `
                <div class="wrapped-card-anim flex flex-col items-center gap-4 w-full">
                    <span class="text-xs font-bold uppercase tracking-[0.22em] text-cyan-200">Nosso Tempo</span>
                    <div class="text-6xl font-black text-white drop-shadow-xl leading-none">${stats.totalDays.toLocaleString('pt-BR')}</div>
                    <p class="text-xl font-bold text-white/95">${daysLabel}</p>
                    <div class="grid grid-cols-2 gap-3 w-full mt-4">
                        <div class="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4">
                            <div class="text-2xl font-black text-white">${stats.totalHours.toLocaleString('pt-BR')}</div>
                            <div class="text-[10px] uppercase tracking-wider text-white/75 mt-1">Horas vividas</div>
                        </div>
                        <div class="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-4">
                            <div class="text-2xl font-black text-white">${stats.totalMonths}</div>
                            <div class="text-[10px] uppercase tracking-wider text-white/75 mt-1">${monthsLabel}</div>
                        </div>
                    </div>
                    <p class="text-xs font-semibold text-cyan-100/90 mt-2">${next9Text}</p>
                </div>
            `
        }
    ];

    if (songs.length > 0) {
        introSlides.push({
            type: 'card',
            duration: 5500,
            bg: 'linear-gradient(155deg, #7c3aed 0%, #9b2242 58%, #09090b 100%)',
            render: () => `
                <div class="wrapped-card-anim flex flex-col items-center gap-4 w-full">
                    <span class="text-xs font-bold uppercase tracking-[0.22em] text-pink-200">Trilha Sonora</span>
                    <div class="text-5xl font-black text-white leading-none">${songs.length}</div>
                    <p class="text-lg font-bold text-white/90">músicas que lembram nós dois 🎶</p>
                    <div class="w-full space-y-2.5 mt-3 text-left">
                        ${topSongs.map((s, idx) => `
                            <div class="flex items-center gap-3 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-4 py-3">
                                <span class="text-lg font-black text-pink-200 w-5 text-center">${idx + 1}</span>
                                <div class="min-w-0 flex-1">
                                    <div class="text-sm font-bold text-white truncate">${escapeHtml(s.title)}</div>
                                    <div class="text-xs text-white/70 truncate">${escapeHtml(s.artist)}</div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `
        });
    }

    introSlides.push({
        type: 'card',
        duration: 4500,
        bg: 'linear-gradient(155deg, #b45309 0%, #be185d 60%, #09090b 100%)',
        render: () => `
            <div class="wrapped-card-anim flex flex-col items-center gap-4">
                <span class="text-xs font-bold uppercase tracking-[0.22em] text-amber-200">Memórias</span>
                <div class="text-6xl font-black text-white leading-none">${stories.length}</div>
                <p class="text-xl font-bold text-white/95">momentos guardados</p>
                <p class="text-sm text-white/80 font-medium">${photosLabel} e ${videosLabel} dos nossos melhores dias 💖</p>
            </div>
        `
    });

    const outroSlide = {
        type: 'outro',
        duration: 9000,
        bg: 'linear-gradient(155deg, #be185d 0%, #4c1d95 55%, #09090b 100%)',
        render: () => `
            <div class="wrapped-card-anim flex flex-col items-center gap-5 relative z-30">
                <i class="fas fa-heart text-5xl text-pink-300 drop-shadow-lg animate-pulse"></i>
                <h2 class="text-3xl font-black text-white leading-tight">E a nossa história continua...</h2>
                <p class="text-sm text-white/85 max-w-[260px] leading-relaxed">Obrigado por cada sorriso, cada música e cada momento ao meu lado, ${escapeHtml(coupleNames)}.</p>
                <div class="flex flex-col gap-3 w-full max-w-[220px] mt-3 pointer-events-auto">
                    <button id="btnReplayWrapped" type="button" class="bg-white text-black font-bold py-3 px-6 rounded-full shadow-lg hover:scale-105 transition-transform">Rever tudo ✨</button>
                    <button id="btnFinishWrapped" type="button" class="bg-white/15 border border-white/30 text-white font-semibold py-2.5 px-6 rounded-full hover:bg-white/25 transition-colors">Voltar ao início</button>
                </div>
            </div>
        `
    };

    return [...introSlides, ...stories, outroSlide];
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

export function initWrapped(configOrStories) {
    const rawStories = Array.isArray(configOrStories) ? configOrStories : (configOrStories?.stories || []);
    if (!rawStories || rawStories.length === 0) return;

    const wrappedScreen = document.getElementById('wrappedScreen');
    const mainScreen = document.getElementById('mainScreen');
    const storyImage = document.getElementById('storyImage');
    const storyImageBg = document.getElementById('storyImageBg');
    const storyVideo = document.getElementById('storyVideo');
    const storyCardSlide = document.getElementById('storyCardSlide');
    const storyCaptionWrap = document.getElementById('storyCaptionWrap');
    const storyPauseBadge = document.getElementById('storyPauseBadge');
    const progressContainer = document.getElementById('progressContainer');
    const captionText = document.getElementById('captionText');
    const storyCounter = document.getElementById('storyCounter');
    const btnMuteStory = document.getElementById('btnMuteStory');
    const btnStartWrapped = document.getElementById('btnStartWrapped');
    const btnCloseWrapped = document.getElementById('btnCloseWrapped');
    const leftZone = document.getElementById('leftZone');
    const rightZone = document.getElementById('rightZone');

    if (!wrappedScreen || !mainScreen || !btnStartWrapped || !btnCloseWrapped) return;

    let slides = [];
    let currentIndex = 0;
    let isOpen = false;
    let storyTimer = null;
    let animationDelayTimer = null;
    let isPaused = false;
    let storyStartTime = 0;
    let storyRemainingTime = 0;
    let holdTimer = null;
    let isHolding = false;
    let videoPlayPromise = null;
    let wasAudioPlayingBefore = false;
    let isMuted = false;

    btnStartWrapped.addEventListener('click', startWrapped);
    btnCloseWrapped.addEventListener('click', closeWrapped);

    if (btnMuteStory && storyVideo) {
        btnMuteStory.addEventListener('click', (e) => {
            e.stopPropagation();
            isMuted = !isMuted;
            storyVideo.muted = isMuted;
            const icon = btnMuteStory.querySelector('i');
            if (icon) {
                icon.className = isMuted ? 'fas fa-volume-mute' : 'fas fa-volume-up';
            }
        });
    }

    function setTapZonesEnabled(enabled) {
        if (leftZone) leftZone.style.pointerEvents = enabled ? '' : 'none';
        if (rightZone) rightZone.style.pointerEvents = enabled ? '' : 'none';
    }

    function handlePointerDown() {
        isHolding = false;
        holdTimer = setTimeout(() => {
            isHolding = true;
            pauseStory();
        }, 200);
    }

    function handlePointerUp(action) {
        clearTimeout(holdTimer);
        if (isHolding) {
            resumeStory();
        } else {
            if (action === 'next') nextStory();
            else prevStory();
        }
        isHolding = false;
    }

    function handlePointerCancelOrLeave() {
        clearTimeout(holdTimer);
        if (isHolding) {
            resumeStory();
        }
        isHolding = false;
    }

    if (leftZone) {
        leftZone.addEventListener('pointerdown', handlePointerDown);
        leftZone.addEventListener('pointerup', () => handlePointerUp('prev'));
        leftZone.addEventListener('pointercancel', handlePointerCancelOrLeave);
        leftZone.addEventListener('pointerleave', handlePointerCancelOrLeave);
    }

    if (rightZone) {
        rightZone.addEventListener('pointerdown', handlePointerDown);
        rightZone.addEventListener('pointerup', () => handlePointerUp('next'));
        rightZone.addEventListener('pointercancel', handlePointerCancelOrLeave);
        rightZone.addEventListener('pointerleave', handlePointerCancelOrLeave);
    }

    document.addEventListener('keydown', (e) => {
        if (!isOpen) return;
        if (e.key === 'Escape') {
            closeWrapped();
        } else if (e.key === 'ArrowRight') {
            nextStory();
        } else if (e.key === 'ArrowLeft') {
            prevStory();
        } else if (e.key === ' ') {
            e.preventDefault();
            if (isPaused) resumeStory();
            else pauseStory();
        }
    });

    function startWrapped() {
        slides = buildWrappedDeck(configOrStories);
        isOpen = true;
        mainScreen.style.display = 'none';
        wrappedScreen.classList.remove('hidden');
        wrappedScreen.classList.add('flex');

        const audio = document.getElementById('audioPlayer');
        if (audio && !audio.paused) {
            wasAudioPlayingBefore = true;
            audio.pause();
        } else {
            wasAudioPlayingBefore = false;
        }

        initProgressBars();
        showStory(0);
    }

    function closeWrapped() {
        isOpen = false;
        clearTimeout(storyTimer);
        clearTimeout(animationDelayTimer);
        clearTimeout(holdTimer);
        isPaused = false;
        isHolding = false;
        if (storyPauseBadge) storyPauseBadge.classList.add('hidden');
        setTapZonesEnabled(true);

        if (storyVideo) {
            storyVideo.onended = null;
            storyVideo.onplaying = null;
            storyVideo.onerror = null;
            if (videoPlayPromise !== undefined && videoPlayPromise !== null) {
                videoPlayPromise.then(() => {
                    storyVideo.pause();
                    storyVideo.removeAttribute('src');
                    storyVideo.load();
                }).catch(() => {
                    storyVideo.removeAttribute('src');
                    storyVideo.load();
                });
            } else {
                storyVideo.pause();
                storyVideo.removeAttribute('src');
                storyVideo.load();
            }
        }

        if (storyImage) {
            storyImage.onload = null;
            storyImage.onerror = null;
            storyImage.classList.remove('story-ken-burns', 'paused', 'object-contain');
            storyImage.classList.add('object-cover');
            storyImage.src = '';
        }
        if (storyImageBg) {
            storyImageBg.classList.add('hidden');
            storyImageBg.src = '';
        }

        if (storyCardSlide) {
            storyCardSlide.classList.add('hidden');
            storyCardSlide.classList.remove('flex');
            storyCardSlide.innerHTML = '';
        }

        wrappedScreen.classList.add('hidden');
        wrappedScreen.classList.remove('flex');
        mainScreen.style.display = '';

        const audio = document.getElementById('audioPlayer');
        if (audio && wasAudioPlayingBefore) {
            audio.play().catch(() => {});
        }
    }

    function initProgressBars() {
        if (!progressContainer) return;
        progressContainer.innerHTML = '';
        slides.forEach((_, index) => {
            const bar = document.createElement('div');
            bar.className = 'progress-bar';
            const fill = document.createElement('div');
            fill.className = 'progress-fill';
            fill.id = `progress-${index}`;
            bar.appendChild(fill);
            progressContainer.appendChild(bar);
        });
    }

    function preloadNextImage(index) {
        const next = slides[index + 1];
        if (next && next.type === 'image' && next.src) {
            const img = new Image();
            img.src = next.src;
        }
    }

    function showStory(index) {
        if (index >= slides.length) {
            closeWrapped();
            return;
        }
        if (index < 0) index = 0;

        clearTimeout(storyTimer);
        clearTimeout(animationDelayTimer);
        isPaused = false;
        currentIndex = index;
        if (storyPauseBadge) storyPauseBadge.classList.add('hidden');

        const slide = slides[index];
        const fallbackDuration = (slide.duration && slide.duration > 0) ? slide.duration : 5000;

        if (storyCounter) {
            storyCounter.textContent = `${index + 1} / ${slides.length}`;
        }

        slides.forEach((_, i) => {
            const fill = document.getElementById(`progress-${i}`);
            if (fill) {
                fill.style.transition = 'none';
                fill.style.width = (i < index) ? '100%' : '0%';
            }
        });

        // Limpa estados anteriores
        if (storyImage) {
            storyImage.onload = null;
            storyImage.onerror = null;
            storyImage.classList.remove('story-ken-burns', 'paused');
        }
        if (storyImageBg) {
            storyImageBg.classList.add('hidden');
        }
        if (storyVideo) {
            storyVideo.onended = null;
            storyVideo.onplaying = null;
            storyVideo.onerror = null;
        }

        preloadNextImage(index);

        if (slide.type === 'card' || slide.type === 'outro') {
            setTapZonesEnabled(slide.type !== 'outro');
            if (btnMuteStory) btnMuteStory.classList.add('hidden');
            if (storyCaptionWrap) storyCaptionWrap.classList.add('hidden');
            if (storyImage) storyImage.classList.add('hidden');
            if (storyVideo) {
                storyVideo.classList.add('hidden');
                storyVideo.pause();
            }

            if (storyCardSlide) {
                storyCardSlide.style.background = slide.bg || '#111';
                storyCardSlide.innerHTML = slide.render();
                storyCardSlide.classList.remove('hidden');
                storyCardSlide.classList.add('flex');
            }

            if (slide.type === 'outro') {
                loveExplosion();
                document.getElementById('btnReplayWrapped')?.addEventListener('click', () => {
                    showStory(0);
                });
                document.getElementById('btnFinishWrapped')?.addEventListener('click', () => {
                    closeWrapped();
                });
            }

            animateBar(fallbackDuration);
            return;
        }

        // Story normal (imagem ou vídeo)
        setTapZonesEnabled(true);
        if (storyCardSlide) {
            storyCardSlide.classList.add('hidden');
            storyCardSlide.classList.remove('flex');
        }
        if (storyCaptionWrap) storyCaptionWrap.classList.remove('hidden');
        if (captionText) {
            captionText.innerText = slide.caption || '';
        }

        if (slide.type === 'image') {
            if (btnMuteStory) btnMuteStory.classList.add('hidden');
            storyVideo.classList.add('hidden');

            if (videoPlayPromise !== undefined && videoPlayPromise !== null) {
                videoPlayPromise.then(() => storyVideo.pause()).catch(() => {});
            } else {
                storyVideo.pause();
            }

            storyImage.classList.remove('hidden');

            const startImageAnim = () => {
                // Fotos horizontais usam object-contain + fundo borrado para não cortar rostos
                const ratio = storyImage.naturalHeight > 0
                    ? (storyImage.naturalWidth / storyImage.naturalHeight)
                    : 0;
                const isLandscape = ratio > 1.08;

                storyImage.classList.toggle('object-contain', isLandscape);
                storyImage.classList.toggle('object-cover', !isLandscape);

                if (storyImageBg) {
                    if (isLandscape) {
                        storyImageBg.src = slide.src;
                        storyImageBg.classList.remove('hidden');
                    } else {
                        storyImageBg.classList.add('hidden');
                        storyImageBg.src = '';
                    }
                }

                void storyImage.offsetWidth;
                if (!isLandscape) {
                    storyImage.classList.add('story-ken-burns');
                }
                animateBar(fallbackDuration);
            };

            storyImage.onload = () => {
                if (currentIndex === index && isOpen) startImageAnim();
            };
            storyImage.onerror = () => {
                console.warn('Erro ao carregar imagem do story:', slide.src);
                if (currentIndex === index && isOpen) animateBar(2500);
            };
            storyImage.src = slide.src;

            if (storyImage.complete && storyImage.naturalWidth > 0) {
                storyImage.onload = null;
                startImageAnim();
            }
        } else {
            if (btnMuteStory) {
                btnMuteStory.classList.remove('hidden');
                btnMuteStory.classList.add('flex');
            }
            storyImage.classList.add('hidden');
            storyVideo.classList.remove('hidden');
            storyVideo.muted = isMuted;

            let barStarted = false;
            let triedFallback = false;

            const tryPlayVideo = (src) => {
                storyVideo.src = src;
                storyVideo.currentTime = 0;
                videoPlayPromise = storyVideo.play();
                if (videoPlayPromise !== undefined && videoPlayPromise !== null) {
                    videoPlayPromise.catch(e => {
                        if (e.name !== 'AbortError' && !barStarted && currentIndex === index && isOpen) {
                            const fallbackSrc = VIDEO_MP4_FALLBACKS[slide.src];
                            if (fallbackSrc && !triedFallback) {
                                triedFallback = true;
                                tryPlayVideo(fallbackSrc);
                            } else {
                                barStarted = true;
                                animateBar(fallbackDuration);
                            }
                        }
                    });
                }
            };

            storyVideo.onended = () => {
                if (currentIndex === index && isOpen) nextStory();
            };

            storyVideo.onplaying = () => {
                if (barStarted || currentIndex !== index || !isOpen) return;
                barStarted = true;
                const duration = (slide.duration && slide.duration > 0)
                    ? slide.duration
                    : (storyVideo.duration && isFinite(storyVideo.duration) ? storyVideo.duration * 1000 : 5000);
                animateBar(duration);
            };

            storyVideo.onerror = () => {
                const fallbackSrc = VIDEO_MP4_FALLBACKS[slide.src];
                if (fallbackSrc && !triedFallback && currentIndex === index && isOpen) {
                    triedFallback = true;
                    tryPlayVideo(fallbackSrc);
                    return;
                }
                console.warn('Erro ao carregar vídeo do story:', slide.src);
                if (currentIndex === index && isOpen && !barStarted) {
                    barStarted = true;
                    animateBar(2500);
                }
            };

            tryPlayVideo(slide.src);
        }
    }

    function animateBar(duration) {
        clearTimeout(storyTimer);
        clearTimeout(animationDelayTimer);

        const fill = document.getElementById(`progress-${currentIndex}`);
        storyRemainingTime = duration;
        storyStartTime = Date.now();

        if (fill) {
            fill.style.transition = 'none';
            fill.style.width = '0%';
            animationDelayTimer = setTimeout(() => {
                if (isPaused) return;
                fill.style.transition = `width ${storyRemainingTime}ms linear`;
                fill.style.width = '100%';
            }, 50);
        }

        storyTimer = setTimeout(() => {
            nextStory();
        }, storyRemainingTime);
    }

    function pauseStory() {
        if (isPaused || slides[currentIndex]?.type === 'outro') return;
        isPaused = true;
        clearTimeout(storyTimer);
        clearTimeout(animationDelayTimer);
        if (storyPauseBadge) storyPauseBadge.classList.remove('hidden');

        const elapsed = Date.now() - storyStartTime;
        storyRemainingTime = Math.max(0, storyRemainingTime - elapsed);

        if (slides[currentIndex].type === 'image') {
            storyImage?.classList.add('paused');
        } else if (slides[currentIndex].type === 'video' && !storyVideo.paused) {
            if (videoPlayPromise !== undefined && videoPlayPromise !== null) {
                videoPlayPromise.then(() => storyVideo.pause()).catch(() => {});
            } else {
                storyVideo.pause();
            }
        }

        const fill = document.getElementById(`progress-${currentIndex}`);
        if (fill) {
            const computedWidth = window.getComputedStyle(fill).width;
            fill.style.transition = 'none';
            fill.style.width = computedWidth;
        }
    }

    function resumeStory() {
        if (!isPaused) return;
        isPaused = false;
        if (storyPauseBadge) storyPauseBadge.classList.add('hidden');

        if (slides[currentIndex].type === 'image') {
            storyImage?.classList.remove('paused');
        } else if (slides[currentIndex].type === 'video') {
            videoPlayPromise = storyVideo.play();
            if (videoPlayPromise !== undefined && videoPlayPromise !== null) {
                videoPlayPromise.catch(e => {
                    if (e.name !== 'AbortError') console.log("Erro ao retomar vídeo:", e);
                });
            }
        }

        const fill = document.getElementById(`progress-${currentIndex}`);
        if (fill) {
            fill.style.transition = `width ${storyRemainingTime}ms linear`;
            fill.style.width = '100%';
        }
        storyStartTime = Date.now();
        storyTimer = setTimeout(() => {
            nextStory();
        }, storyRemainingTime);
    }

    function nextStory() {
        showStory(currentIndex + 1);
    }

    function prevStory() {
        showStory(currentIndex - 1);
    }
}
