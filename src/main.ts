import '@fontsource-variable/inter';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import './ui/styles.css';
import { App } from './ui/app';
import { translate } from './ui/i18n';
import { decodeState } from './ui/url-state';

/** Attesa massima dei font prima di mostrare l'app (poi arrivano comunque, con lo scambio). */
const FONT_WAIT_MS = 1000;

const root = document.documentElement;
try {
  new App();
  // l'app è costruita e impaginata (invisibile): si mostra al primo fotogramma con i font pronti
  const fonts = Promise.race([
    document.fonts.ready,
    new Promise((resolve) => setTimeout(resolve, FONT_WAIT_MS)),
  ]);
  void fonts.then(() =>
    requestAnimationFrame(() => {
      root.classList.remove('booting');
      document.querySelector('.app')?.removeAttribute('aria-busy');
    }),
  );
} catch (error) {
  // al posto della pagina vuota, la schermata di caricamento con il messaggio
  root.classList.add('boot-failed');
  const message = document.getElementById('boot-error');
  if (message) {
    message.textContent = translate(decodeState(location.hash).lang, 'boot.error');
    message.hidden = false;
  }
  throw error;
}
