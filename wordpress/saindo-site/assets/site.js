/* Menu mobile, lightbox des plans et vidéo de l'accueil — porté depuis les scripts Astro. */
(function () {
  var hamburger = document.getElementById('hamburger');
  var mobileMenu = document.getElementById('mobile-menu');
  if (hamburger && mobileMenu) {
    
    hamburger.addEventListener('click', () => {
      const open = hamburger.classList.toggle('open');
      mobileMenu.classList.toggle('open', open);
      hamburger.setAttribute('aria-expanded', String(open));
      mobileMenu.setAttribute('aria-hidden', String(!open));
    });
    
    mobileMenu.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => {
        hamburger.classList.remove('open');
        mobileMenu.classList.remove('open');
        hamburger.setAttribute('aria-expanded', 'false');
        mobileMenu.setAttribute('aria-hidden', 'true');
      });
    });
  }

  var lightbox = document.getElementById('lightbox');
  if (lightbox) {
    const lightboxImg = document.getElementById('lightbox-img');
    const lightboxClose = document.getElementById('lightbox-close');
    
    function openLightbox(img) {
      lightboxImg.src = img.src;
      lightboxImg.alt = img.alt;
      lightbox.classList.remove('hidden');
    }
    
    function closeLightbox() {
      lightbox.classList.add('hidden');
      lightboxImg.src = '';
    }
    
    document.querySelectorAll('.plan-image').forEach(img => {
      img.addEventListener('click', () => openLightbox(img));
    });
    
    lightboxClose.addEventListener('click', closeLightbox);
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeLightbox();
    });
  }

  var facade = document.getElementById('video-facade');
  var wrapper = document.getElementById('video-wrapper');
  if (facade && wrapper) {
    
    facade.addEventListener('click', () => {
      // Le lecteur intégré de Dailymotion (geo.dailymotion.com) répond 403 et la page de la vidéo
      // refuse l'affichage en iframe : on ouvre la vidéo sur Dailymotion dans un nouvel onglet.
      window.open('https://dai.ly/xalatbu', '_blank', 'noopener');
    });
  }
})();
