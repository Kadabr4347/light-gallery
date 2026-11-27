(() => {
  'use strict';

  const IMAGE_RE = /\.(jpe?g|png|gif|webp|avif|bmp|svg)(\?|#|$)/i;
  let uid = 0;

  const ICONS = {
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'
  };

  class Gallery {
    constructor() {
      this.selectors = [
        'a[data-gallery]',
        '[data-gallery-container] a[href]',
        'a.lg-item[href]'
      ];
      this.overlay = null;
      this.el = {};
      this.items = [];
      this.index = 0;
      this.dragId = null;
      this.dragStartX = 0;
      this.dragStartY = 0;
      this.dragDX = 0;
      this.dragAxis = null;
      this.returnFocus = null;
      this.onKey = this.onKey.bind(this);
      this.onPointerDown = this.onPointerDown.bind(this);
      this.onPointerMove = this.onPointerMove.bind(this);
      this.onPointerUp = this.onPointerUp.bind(this);
      this.onPointerCancel = this.onPointerCancel.bind(this);
      this.onOverlayClick = this.onOverlayClick.bind(this);
    }

    init(root = document) {
      const links = new Set();
      this.selectors.forEach(selector => {
        root.querySelectorAll(selector).forEach(link => links.add(link));
      });
      links.forEach(link => {
        if (link.dataset.lgBound || !IMAGE_RE.test(link.getAttribute('href') || '')) return;
        link.dataset.lgBound = '1';
        link.addEventListener('click', event => {
          event.preventDefault();
          this.open(link);
        });
      });
    }

    groupKey(link) {
      if (link.dataset.gallery) return 'attr:' + link.dataset.gallery;
      const container = link.closest('[data-gallery-container]');
      if (container) {
        if (!container.dataset.lgId) container.dataset.lgId = 'c' + (++uid);
        return 'container:' + container.dataset.lgId;
      }
      if (!link.dataset.lgId) link.dataset.lgId = 's' + (++uid);
      return 'single:' + link.dataset.lgId;
    }

    collect(link) {
      const key = this.groupKey(link);
      return Array.from(document.querySelectorAll('a[data-lg-bound]'))
        .filter(item => this.groupKey(item) === key);
    }

    open(link) {
      this.items = this.collect(link);
      this.index = Math.max(0, this.items.indexOf(link));
      this.build();
      this.renderThumbs();
      this.render();
      this.show();
    }

    build() {
      if (this.overlay) return;
      const overlay = document.createElement('div');
      overlay.className = 'lg-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.innerHTML =
        '<div class="lg-counter"></div>' +
        '<button type="button" class="lg-btn lg-close" aria-label="Закрыть">' + ICONS.close + '</button>' +
        '<button type="button" class="lg-btn lg-prev" aria-label="Предыдущее">' + ICONS.prev + '</button>' +
        '<button type="button" class="lg-btn lg-next" aria-label="Следующее">' + ICONS.next + '</button>' +
        '<figure class="lg-stage">' +
        '<img class="lg-image" alt="" draggable="false">' +
        '<figcaption class="lg-caption"></figcaption>' +
        '</figure>' +
        '<div class="lg-thumbs"></div>';
      document.body.appendChild(overlay);
      this.overlay = overlay;
      this.el = {
        counter: overlay.querySelector('.lg-counter'),
        close: overlay.querySelector('.lg-close'),
        prev: overlay.querySelector('.lg-prev'),
        next: overlay.querySelector('.lg-next'),
        image: overlay.querySelector('.lg-image'),
        caption: overlay.querySelector('.lg-caption'),
        thumbs: overlay.querySelector('.lg-thumbs')
      };
      this.el.close.addEventListener('click', () => this.hide());
      this.el.prev.addEventListener('click', () => this.go(-1));
      this.el.next.addEventListener('click', () => this.go(1));
      this.el.thumbs.addEventListener('click', event => {
        const thumb = event.target.closest('.lg-thumb');
        if (thumb) this.jump(Number(thumb.dataset.index));
      });
      overlay.addEventListener('click', this.onOverlayClick);
      overlay.addEventListener('pointerdown', this.onPointerDown);
      overlay.addEventListener('pointermove', this.onPointerMove);
      overlay.addEventListener('pointerup', this.onPointerUp);
      overlay.addEventListener('pointercancel', this.onPointerCancel);
    }

    render() {
      const link = this.items[this.index];
      const href = link.getAttribute('href');
      const preview = link.querySelector('img');
      const caption = link.dataset.caption || '';
      const alt = caption || (preview ? preview.alt : '');
      this.setImage(href, alt);
      this.el.caption.textContent = caption;
      this.el.counter.textContent = (this.index + 1) + ' / ' + this.items.length;
      const single = this.items.length < 2;
      this.el.prev.classList.toggle('lg-hidden', single);
      this.el.next.classList.toggle('lg-hidden', single);
      this.el.thumbs.classList.toggle('lg-hidden', single);
      this.highlightThumb();
      this.preload();
    }

    setImage(href, alt) {
      const img = this.el.image;
      const full = new URL(href, document.baseURI).href;
      img.alt = alt;
      if (img.src === full) {
        img.classList.remove('lg-loading');
        return;
      }
      img.classList.add('lg-loading');
      const onLoad = () => {
        img.removeEventListener('load', onLoad);
        requestAnimationFrame(() => img.classList.remove('lg-loading'));
      };
      img.addEventListener('load', onLoad);
      img.src = href;
    }

    renderThumbs() {
      const thumbs = this.el.thumbs;
      thumbs.innerHTML = '';
      this.items.forEach((item, i) => {
        const thumb = document.createElement('button');
        thumb.type = 'button';
        thumb.className = 'lg-thumb';
        thumb.dataset.index = String(i);
        const img = document.createElement('img');
        const preview = item.querySelector('img');
        img.src = preview ? preview.currentSrc || preview.src : item.getAttribute('href');
        img.alt = '';
        img.draggable = false;
        thumb.appendChild(img);
        thumbs.appendChild(thumb);
      });
    }

    highlightThumb() {
      const thumbs = this.el.thumbs.children;
      for (let i = 0; i < thumbs.length; i++) {
        thumbs[i].classList.toggle('lg-active', i === this.index);
      }
      const active = thumbs[this.index];
      if (active) {
        const container = this.el.thumbs;
        const target = active.offsetLeft - (container.clientWidth - active.offsetWidth) / 2;
        container.scrollTo({ left: target, behavior: 'smooth' });
      }
    }

    preload() {
      const total = this.items.length;
      [this.index + 1, this.index - 1].forEach(i => {
        const item = this.items[((i % total) + total) % total];
        if (item) new Image().src = item.getAttribute('href');
      });
    }

    go(step) {
      const total = this.items.length;
      if (total < 2) return;
      this.jump(this.index + step);
    }

    jump(index) {
      const total = this.items.length;
      this.index = ((index % total) + total) % total;
      this.render();
    }

    show() {
      this.returnFocus = document.activeElement;
      document.documentElement.classList.add('lg-lock');
      this.overlay.classList.add('lg-open');
      document.addEventListener('keydown', this.onKey);
      this.el.close.focus();
    }

    hide() {
      this.overlay.classList.remove('lg-open');
      document.documentElement.classList.remove('lg-lock');
      document.removeEventListener('keydown', this.onKey);
      if (this.returnFocus && this.returnFocus.focus) this.returnFocus.focus();
    }

    onKey(event) {
      if (event.key === 'Escape') this.hide();
      else if (event.key === 'ArrowLeft') this.go(-1);
      else if (event.key === 'ArrowRight') this.go(1);
    }

    onOverlayClick(event) {
      if (event.target === this.overlay) this.hide();
    }

    onPointerDown(event) {
      if (this.items.length < 2) return;
      if (this.dragId !== null) return;
      if (!event.target.closest('.lg-stage')) return;
      this.dragId = event.pointerId;
      this.dragStartX = event.clientX;
      this.dragStartY = event.clientY;
      this.dragDX = 0;
      this.dragAxis = null;
    }

    onPointerMove(event) {
      if (event.pointerId !== this.dragId) return;
      const dx = event.clientX - this.dragStartX;
      const dy = event.clientY - this.dragStartY;
      if (!this.dragAxis) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        this.dragAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
        if (this.dragAxis === 'x') {
          this.el.image.classList.add('lg-dragging');
          try {
            this.el.image.setPointerCapture(this.dragId);
          } catch (error) {}
        }
      }
      if (this.dragAxis !== 'x') return;
      this.dragDX = dx;
      this.el.image.style.transform = 'translateX(' + dx + 'px)';
    }

    onPointerUp(event) {
      if (event.pointerId !== this.dragId) return;
      this.dragId = null;
      if (this.dragAxis !== 'x') {
        this.dragAxis = null;
        return;
      }
      this.dragAxis = null;
      const img = this.el.image;
      img.classList.remove('lg-dragging');
      img.style.transform = '';
      const threshold = Math.max(50, window.innerWidth * 0.15);
      if (Math.abs(this.dragDX) > threshold) this.go(this.dragDX < 0 ? 1 : -1);
      this.dragDX = 0;
    }

    onPointerCancel(event) {
      if (event.pointerId !== this.dragId) return;
      this.dragId = null;
      this.dragAxis = null;
      this.dragDX = 0;
      const img = this.el.image;
      img.classList.remove('lg-dragging');
      img.style.transform = '';
    }
  }

  window.LightGallery = new Gallery();
})();
