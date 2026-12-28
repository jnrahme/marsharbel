const items = Array.from(document.querySelectorAll('.gallery-item'));
const lightbox = document.getElementById('gallery-lightbox');
const lightboxImage = document.getElementById('lightbox-image');
const lightboxCaption = document.getElementById('lightbox-caption');
const closeButton = document.getElementById('lightbox-close');
const prevButton = document.getElementById('lightbox-prev');
const nextButton = document.getElementById('lightbox-next');
const toolbarPrev = document.getElementById('gallery-prev');
const toolbarNext = document.getElementById('gallery-next');

let currentIndex = 0;
let returnFocus = null;
let previousOverflow = '';

const render = index => {
  if (!items.length) {
    return;
  }

  currentIndex = (index + items.length) % items.length;
  const item = items[currentIndex];
  const img = item.querySelector('img');
  const caption = item.closest('figure')?.querySelector('figcaption')?.textContent || '';
  lightboxImage.src = item.getAttribute('href') || img?.src || '';
  lightboxImage.alt = img?.alt || 'Gallery image';
  lightboxCaption.textContent = caption;
};

const openLightbox = (index, again) => {
  if (lightbox.hidden) {
    returnFocus = document.activeElement;
    previousOverflow = document.body.style.overflow;
  }
  render(index);
  // The picture fills the window, so the way back closes it and does not leave the page.
  if (lightbox.hidden && !again) history.pushState({ ...history.state, galleryPicture: currentIndex + 1 }, '');
  lightbox.hidden = false;
  document.body.style.overflow = 'hidden';
  closeButton.focus();
};

// The step in the history knows which picture is open: Forward and a reload find it again.
const turn = step => {
  render(currentIndex + step);
  if (history.state?.galleryPicture) history.replaceState({ ...history.state, galleryPicture: currentIndex + 1 }, '');
};

const hideLightbox = () => {
  if (lightbox.hidden) return;
  lightbox.hidden = true;
  document.body.style.overflow = previousOverflow;
  returnFocus?.focus({ preventScroll: true });
};

const closeLightbox = () => {
  if (lightbox.hidden) return;
  hideLightbox();
  if (history.state?.galleryPicture) history.back();
};

// Back closes the picture, Forward shows it again.
window.addEventListener('popstate', event => {
  if (!event.state?.galleryPicture && lightbox.hidden) return;
  // Dismiss the search above the photo before either dialog restores focus.
  window.SCSearch?.close();
  if (event.state?.galleryPicture) openLightbox(event.state.galleryPicture - 1, true);
  else hideLightbox();
});
// A reload with an open picture shows the page without it: the extra step goes too.
if (history.state?.galleryPicture) history.back();

window.__closeGallery = closeLightbox;

items.forEach((item, index) => {
  item.addEventListener('click', event => {
    event.preventDefault();
    openLightbox(index);
  });
});

if (toolbarPrev) {
  toolbarPrev.addEventListener('click', () => openLightbox(currentIndex - 1));
}
if (toolbarNext) {
  toolbarNext.addEventListener('click', () => openLightbox(currentIndex + 1));
}

if (prevButton) {
  prevButton.addEventListener('click', () => turn(-1));
}
if (nextButton) {
  nextButton.addEventListener('click', () => turn(1));
}
if (closeButton) {
  closeButton.addEventListener('click', closeLightbox);
}

lightbox?.addEventListener('click', event => {
  if (event.target === lightbox) {
    closeLightbox();
  }
});

// A finger that moves sideways turns to the next picture. Two fingers enlarge it, and that is left alone.
let start = null;
lightbox?.addEventListener('touchstart', event => {
  start = event.touches.length === 1 && !(window.visualViewport?.scale > 1.05) ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
}, { passive: true });
lightbox?.addEventListener('touchend', event => {
  if (!start || event.touches.length) return;
  const x = event.changedTouches[0].clientX - start.x, y = event.changedTouches[0].clientY - start.y;
  start = null;
  if (Math.abs(x) > 45 && Math.abs(x) > 1.6 * Math.abs(y)) turn((x < 0 ? 1 : -1) * (document.documentElement.dir === 'rtl' ? -1 : 1));
}, { passive: true });

document.addEventListener('keydown', event => {
  // Site search can open over a picture. Escape restores the old focus
  // before the same event reaches document, so respect the original target.
  if (!lightbox || lightbox.hidden || event.defaultPrevented || event.isComposing ||
      event.altKey || event.ctrlKey || event.metaKey ||
      document.documentElement.classList.contains('scs-lock') ||
      (event.target !== document.body && !lightbox.contains(event.target))) return;

  if (event.key === 'Tab') {
    const controls = [closeButton, prevButton, nextButton];
    const current = controls.indexOf(document.activeElement);
    event.preventDefault();
    controls[(current + (event.shiftKey ? -1 : 1) + controls.length) % controls.length].focus();
  }

  if (event.key === 'Escape') {
    event.preventDefault();
    closeLightbox();
  }
  if (event.key === 'ArrowRight') {
    event.preventDefault();
    turn(1);
  }
  if (event.key === 'ArrowLeft') {
    event.preventDefault();
    turn(-1);
  }
});
