const clips = {
  historia: { source: 'media/historia.mp4', poster: 'media/programa.webp' },
  salto: { source: 'media/salto.mp4', poster: 'media/salto.webp' },
  capum: { source: 'media/capum.mp4', poster: 'media/capum.webp' },
};

const dialog = document.querySelector('#reproductor');
const video = dialog.querySelector('video');
const videoTitle = dialog.querySelector('#video-titulo');
const download = dialog.querySelector('#video-descarga');
const videoError = dialog.querySelector('#video-error');
const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
const confetti = document.querySelector('.confetti');
let lastFilmTrigger = null;

const mobileNav = document.querySelector('.mobile-nav');
mobileNav.addEventListener('click', (event) => {
  if (event.target.closest('nav a')) mobileNav.open = false;
});
mobileNav.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !mobileNav.open) return;
  mobileNav.open = false;
  mobileNav.querySelector('summary').focus();
});

if (typeof dialog.showModal === 'function') {
  document.querySelectorAll('[data-film]').forEach((trigger) => {
    trigger.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const clip = clips[trigger.dataset.film];
      lastFilmTrigger = trigger;
      videoError.hidden = true;
      videoTitle.textContent = trigger.dataset.title;
      video.poster = clip.poster;
      video.src = clip.source;
      download.href = clip.source;
      dialog.showModal();
      video.play().catch(() => {});
    });
  });

  dialog.querySelector('.modal-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    video.pause();
    video.removeAttribute('src');
    video.load();
    lastFilmTrigger?.focus();
  });
  video.addEventListener('error', () => {
    if (dialog.open && video.hasAttribute('src')) videoError.hidden = false;
  });
}

function shower(element, count, characters) {
  if (motion.matches) return;
  const origin = element.getBoundingClientRect();
  const sparkles = document.createDocumentFragment();
  const colors = ['#ff7aa9', '#fbc566', '#d3b9ff', '#dcf68e', '#fff2dd', '#ff9a6f'];
  for (let i = 0; i < count; i += 1) {
    const particle = document.createElement('span');
    const distance = window.innerWidth < 550 ? 115 : 195;
    particle.className = 'particle';
    particle.textContent = characters[i % characters.length];
    particle.style.setProperty('--x', (origin.left + origin.width / 2) + 'px');
    particle.style.setProperty('--y', (origin.top + origin.height / 2) + 'px');
    particle.style.setProperty('--dx', ((Math.random() - 0.5) * distance * 2) + 'px');
    particle.style.setProperty('--dy', (-42 - Math.random() * distance) + 'px');
    particle.style.setProperty('--turn', (Math.random() * 380 - 190) + 'deg');
    particle.style.setProperty('--size', (14 + Math.random() * 22) + 'px');
    particle.style.setProperty('--delay', (Math.random() * 110) + 'ms');
    particle.style.setProperty('--color', colors[i % colors.length]);
    particle.addEventListener('animationend', () => particle.remove(), { once: true });
    window.setTimeout(() => particle.remove(), 1500);
    sparkles.append(particle);
  }
  confetti.append(sparkles);
}

document.querySelectorAll('.letter-card').forEach((card) => {
  card.addEventListener('toggle', () => {
    if (card.open) shower(card.querySelector('summary'), 12, [card.dataset.symbol, '♥', '✦']);
  });
});

const kissButton = document.querySelector('#beso');
const kissStatus = document.querySelector('#beso-aviso');
const kissMessages = ['¡Mua! Otro más', '¡Mua, mua! ¿Otro?', '¡Todos para ti!'];
let kissCount = 0;

function bounce(pig) {
  if (!motion.matches && typeof pig.animate === 'function') {
    pig.getAnimations().filter((animation) => animation.id === 'cartoon-hop').forEach((animation) => animation.cancel());
    const jump = pig.animate([
      { translate: '0 0', scale: '1.12 .83', rotate: '-8deg', offset: 0 },
      { translate: '0 -35px', scale: '.91 1.15', rotate: '9deg', offset: 0.32 },
      { translate: '0 -49px', scale: '1.04 .96', rotate: '-6deg', offset: 0.55 },
      { translate: '0 0', scale: '1.16 .82', rotate: '2deg', offset: 0.83 },
      { translate: '0 0', scale: '1', rotate: '0deg', offset: 1 },
    ], { duration: 710, easing: 'cubic-bezier(.22,.7,.3,1)' });
    jump.id = 'cartoon-hop';
  }
}

const hopButton = document.querySelector('.hero-hop');
hopButton.addEventListener('click', () => {
  bounce(hopButton.querySelector('img'));
  shower(hopButton, 16, ['✿', '♥', '✦']);
});

kissButton.addEventListener('click', () => {
  shower(kissButton, 26, ['♥', '✿', '♡', '✦']);
  bounce(document.querySelector('.finale-cuy'));
  kissButton.lastChild.textContent = ' ' + kissMessages[kissCount % kissMessages.length];
  kissStatus.textContent = 'Tu cuycito te mandó ' + (++kissCount === 1 ? 'un beso.' : kissCount + ' besitos.');
});
