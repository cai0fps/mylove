import { initUI } from './ui.js';
import { initAudio } from './audio.js';
import { initTimer } from './timer.js';
import { initWrapped } from './wrapped.js';
import { initLyrics } from './lyrics.js';

document.addEventListener('DOMContentLoaded', async () => {
    try {
        const [configRes, lyricsRes] = await Promise.all([
            fetch('config.json'),
            fetch('lyrics.json').catch(() => null)
        ]);

        if (!configRes.ok) throw new Error('Erro ao carregar o arquivo config.json');

        const config = await configRes.json();
        const lyricsData = (lyricsRes && lyricsRes.ok) ? await lyricsRes.json() : {};

        // Inicializa os módulos passando os dados dos arquivos JSON
        initUI(config);
        initLyrics(lyricsData);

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

// Registra Service Worker para funcionamento offline e PWA
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(err => {
            console.log('Falha ao registrar Service Worker:', err);
        });
    });
}
