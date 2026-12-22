import { initUI } from './ui.js?v=42';
import { initAudio } from './audio.js?v=42';
import { initTimer } from './timer.js?v=42';
import { initWrapped } from './wrapped.js?v=42';
import { initLyrics } from './lyrics.js?v=42';

const APP_VERSION = '42';

document.addEventListener('DOMContentLoaded', async () => {
    try {
        const [configRes, lyricsRes] = await Promise.all([
            fetch(`config.json?v=${APP_VERSION}`, { cache: 'no-cache' }),
            fetch(`lyrics.json?v=${APP_VERSION}`, { cache: 'no-cache' }).catch(() => null)
        ]);

        if (!configRes.ok) throw new Error('Erro ao carregar o arquivo config.json');

        const config = await configRes.json();
        const lyricsData = (lyricsRes && lyricsRes.ok) ? await lyricsRes.json() : {};

        // Inicializa os módulos passando os dados dos arquivos JSON
        initUI(config);
        initLyrics(lyricsData, config.songs || []);

        if (config.songs && config.songs.length > 0) {
            initAudio(config.songs);
        }

        if (config.startDate) {
            initTimer(config.startDate);
        }

        if (config.stories && config.stories.length > 0) {
            initWrapped(config.stories);
        }

    } catch (error) {
        console.error('Falha crítica na inicialização do MyLove:', error);
    }
});

// Registra Service Worker para funcionamento offline e atualização automática imediata
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        const hadController = Boolean(navigator.serviceWorker.controller);
        let refreshing = false;

        navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (!hadController || refreshing) return;
            refreshing = true;
            window.location.reload();
        });

        navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
            .then((registration) => {
                registration.update().catch(() => {});
            })
            .catch(err => {
                console.log('Falha ao registrar Service Worker:', err);
            });
    });
}
