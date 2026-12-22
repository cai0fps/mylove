export function initWrapped(stories) {
    if (!stories || stories.length === 0) return;

    const wrappedScreen = document.getElementById('wrappedScreen');
    const mainScreen = document.getElementById('mainScreen');
    const storyImage = document.getElementById('storyImage');
    const storyVideo = document.getElementById('storyVideo');
    const progressContainer = document.getElementById('progressContainer');
    const captionText = document.getElementById('captionText');
    const storyCounter = document.getElementById('storyCounter');
    const btnMuteStory = document.getElementById('btnMuteStory');
    const btnStartWrapped = document.getElementById('btnStartWrapped');
    const btnCloseWrapped = document.getElementById('btnCloseWrapped');
    const leftZone = document.getElementById('leftZone');
    const rightZone = document.getElementById('rightZone');

    if (!wrappedScreen || !mainScreen || !btnStartWrapped || !btnCloseWrapped) return;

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

    // Configura controles uma única vez (sem cloneNode repetido)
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

    // Atalhos de teclado no desktop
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
        isOpen = true;
        mainScreen.style.display = 'none';
        wrappedScreen.classList.remove('hidden');
        wrappedScreen.classList.add('flex');

        // Pausar música principal ao abrir stories e lembrar status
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
            storyImage.src = '';
        }

        wrappedScreen.classList.add('hidden');
        wrappedScreen.classList.remove('flex');
        mainScreen.style.display = '';

        // Se a música estava tocando antes dos stories, retoma
        const audio = document.getElementById('audioPlayer');
        if (audio && wasAudioPlayingBefore) {
            audio.play().catch(() => {});
        }
    }

    function initProgressBars() {
        if (!progressContainer) return;
        progressContainer.innerHTML = '';
        stories.forEach((_, index) => {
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
        const next = stories[index + 1];
        if (next && next.type === 'image' && next.src) {
            const img = new Image();
            img.src = next.src;
        }
    }

    function showStory(index) {
        if (index >= stories.length) {
            closeWrapped();
            return;
        }
        if (index < 0) index = 0;

        clearTimeout(storyTimer);
        clearTimeout(animationDelayTimer);
        isPaused = false;
        currentIndex = index;
        const story = stories[index];
        const fallbackDuration = (story.duration && story.duration > 0) ? story.duration : 5000;

        if (storyCounter) {
            storyCounter.textContent = `${index + 1} / ${stories.length}`;
        }

        stories.forEach((_, i) => {
            const fill = document.getElementById(`progress-${i}`);
            if (fill) {
                fill.style.transition = 'none';
                fill.style.width = (i < index) ? '100%' : '0%';
            }
        });

        if (captionText) {
            captionText.innerText = story.caption || '';
        }

        // Limpa callbacks antigos para evitar disparos fora de ordem
        if (storyImage) {
            storyImage.onload = null;
            storyImage.onerror = null;
        }
        if (storyVideo) {
            storyVideo.onended = null;
            storyVideo.onplaying = null;
            storyVideo.onerror = null;
        }

        preloadNextImage(index);

        if (story.type === 'image') {
            if (btnMuteStory) btnMuteStory.classList.add('hidden');
            storyVideo.classList.add('hidden');

            if (videoPlayPromise !== undefined && videoPlayPromise !== null) {
                videoPlayPromise.then(() => storyVideo.pause()).catch(() => {});
            } else {
                storyVideo.pause();
            }

            storyImage.classList.remove('hidden');

            storyImage.onload = () => {
                if (currentIndex === index && isOpen) animateBar(fallbackDuration);
            };
            storyImage.onerror = () => {
                console.warn('Erro ao carregar imagem do story:', story.src);
                if (currentIndex === index && isOpen) animateBar(2500);
            };
            storyImage.src = story.src;

            if (storyImage.complete && storyImage.naturalWidth > 0) {
                storyImage.onload = null;
                animateBar(fallbackDuration);
            }
        } else {
            if (btnMuteStory) btnMuteStory.classList.remove('hidden');
            storyImage.classList.add('hidden');
            storyVideo.classList.remove('hidden');
            storyVideo.muted = isMuted;
            storyVideo.src = story.src;
            storyVideo.currentTime = 0;

            let barStarted = false;

            storyVideo.onended = () => {
                if (currentIndex === index && isOpen) nextStory();
            };

            storyVideo.onplaying = () => {
                if (barStarted || currentIndex !== index || !isOpen) return;
                barStarted = true;
                const duration = (story.duration && story.duration > 0)
                    ? story.duration
                    : (storyVideo.duration && isFinite(storyVideo.duration) ? storyVideo.duration * 1000 : 5000);
                animateBar(duration);
            };

            storyVideo.onerror = () => {
                console.warn('Erro ao carregar vídeo do story:', story.src);
                if (currentIndex === index && isOpen && !barStarted) {
                    barStarted = true;
                    animateBar(2500);
                }
            };

            videoPlayPromise = storyVideo.play();
            if (videoPlayPromise !== undefined && videoPlayPromise !== null) {
                videoPlayPromise.catch(e => {
                    if (e.name !== 'AbortError' && !barStarted && currentIndex === index && isOpen) {
                        console.log("Erro vídeo:", e);
                        barStarted = true;
                        animateBar(fallbackDuration);
                    }
                });
            }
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
        if (isPaused) return;
        isPaused = true;
        clearTimeout(storyTimer);
        clearTimeout(animationDelayTimer);

        const elapsed = Date.now() - storyStartTime;
        storyRemainingTime = Math.max(0, storyRemainingTime - elapsed);

        if (stories[currentIndex].type === 'video' && !storyVideo.paused) {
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

        if (stories[currentIndex].type === 'video') {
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
