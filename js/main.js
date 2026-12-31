(function () {
  'use strict';

  var doc = document;
  var html = doc.documentElement;
  var $ = function (sel, root) { return (root || doc).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); };

  /* ---------- i18n (strings injected by theme from languages/*.yml) ---------- */
  var I18N = window.APHO_I18N || {};
  function t(key, arg) {
    var s = I18N[key];
    if (s === undefined || s === null) return key;
    s = String(s);
    return arg === undefined ? s : s.replace('%s', arg);
  }
  function escapeText(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* ---------- Theme toggle ---------- */
  var themeBtn = $('#theme-toggle');
  function syncThemeButton() {
    if (!themeBtn) return;
    var isDark = html.getAttribute('data-theme') === 'dark';
    themeBtn.setAttribute('aria-label', isDark ? t('site.theme_to_light') : t('site.theme_to_dark'));
  }
  if (themeBtn) {
    syncThemeButton();
    themeBtn.addEventListener('click', function () {
      var next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      html.setAttribute('data-theme', next);
      try { localStorage.setItem('apho-theme', next); } catch (e) {}
      var meta = doc.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', next === 'dark' ? '#07080d' : '#f5f6fb');
      syncThemeButton();
    });
  }

  /* ---------- Header + back-to-top + reading progress ---------- */
  var header = $('#site-header');
  var toTop = $('#to-top');
  var progressBar = $('#reading-progress-bar');
  var postContent = $('#post-content');
  var ticking = false;

  function updateProgress() {
    if (!progressBar || !postContent) return;
    var rect = postContent.getBoundingClientRect();
    var docTop = rect.top + window.pageYOffset;
    var start = docTop - 120;
    var end = docTop + postContent.offsetHeight - window.innerHeight + 120;
    var span = Math.max(end - start, 1);
    var pct = Math.min(Math.max((window.pageYOffset - start) / span, 0), 1);
    progressBar.style.width = (pct * 100).toFixed(1) + '%';
  }

  function onScroll() {
    var y = window.pageYOffset || doc.documentElement.scrollTop;
    if (header) header.classList.toggle('is-scrolled', y > 10);
    if (toTop) toTop.classList.toggle('is-visible', y > 520);
    updateProgress();
    ticking = false;
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(onScroll); }
  }, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ---------- Mobile nav ---------- */
  var navToggle = $('#nav-toggle');
  var mobileNav = $('#mobile-nav');
  function closeNav() {
    if (!header) return;
    header.classList.remove('nav-open');
    if (navToggle) navToggle.setAttribute('aria-expanded', 'false');
  }
  if (navToggle && header) {
    navToggle.addEventListener('click', function () {
      var open = header.classList.toggle('nav-open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    window.addEventListener('resize', function () { if (window.innerWidth > 900) closeNav(); }, { passive: true });
    if (mobileNav) {
      mobileNav.addEventListener('click', function (e) {
        if (e.target.closest('a')) closeNav();
      });
    }
    doc.addEventListener('click', function (e) {
      if (!header.classList.contains('nav-open')) return;
      if (!header.contains(e.target)) closeNav();
    });
  }

  /* ---------- Reveal on scroll ---------- */
  var revealEls = $$('.reveal');
  if (revealEls.length) {
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
      revealEls.forEach(function (el) { io.observe(el); });
    } else {
      revealEls.forEach(function (el) { el.classList.add('is-visible'); });
    }
  }

  /* ---------- Code blocks: language label + copy ---------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    var ta = doc.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    doc.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = doc.execCommand('copy'); } catch (e) {}
    doc.body.removeChild(ta);
    return ok;
  }

  var codeToolsEnabled = doc.body.getAttribute('data-code-tools') !== 'false';
  if (codeToolsEnabled) $$('.post-body figure.highlight').forEach(function (fig) {
    if (fig.querySelector('.code-head')) return;
    var lang = Array.prototype.slice.call(fig.classList).filter(function (c) { return c !== 'highlight'; })[0] || 'code';
    var head = doc.createElement('div');
    head.className = 'code-head';
    var label = doc.createElement('span');
    label.className = 'code-lang';
    label.textContent = lang;
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy';
    btn.textContent = t('code.copy');
    head.appendChild(label);
    head.appendChild(btn);
    fig.insertBefore(head, fig.firstChild);
    btn.addEventListener('click', function () {
      var codeEl = fig.querySelector('.code pre') || fig.querySelector('pre');
      var text = codeEl ? codeEl.innerText : '';
      copyText(text).then(function (ok) {
        btn.textContent = ok ? t('code.copied') : t('code.copy_failed');
        btn.classList.toggle('is-copied', ok);
        setTimeout(function () { btn.textContent = t('code.copy'); btn.classList.remove('is-copied'); }, 1800);
      });
    });
  });

  /* ---------- TOC scroll spy ---------- */
  var tocLinks = $$('.toc-link');
  if (tocLinks.length && postContent) {
    var headings = tocLinks.map(function (a) {
      var id = decodeURIComponent((a.getAttribute('href') || '').replace(/^#/, ''));
      var el = id ? doc.getElementById(id) : null;
      return { id: id, el: el, links: [] };
    }).filter(function (h) { return h.el; });
    tocLinks.forEach(function (a) {
      var id = decodeURIComponent((a.getAttribute('href') || '').replace(/^#/, ''));
      headings.forEach(function (h) { if (h.id === id) h.links.push(a); });
    });
    var spyTicking = false;
    function updateSpy() {
      spyTicking = false;
      var offset = (header ? header.offsetHeight : 68) + 120;
      var current = null;
      for (var i = 0; i < headings.length; i++) {
        if (headings[i].el.getBoundingClientRect().top <= offset) current = headings[i];
        else break;
      }
      headings.forEach(function (h) {
        var on = h === current;
        h.links.forEach(function (a) { a.classList.toggle('active', on); });
      });
    }
    window.addEventListener('scroll', function () {
      if (!spyTicking) { spyTicking = true; window.requestAnimationFrame(updateSpy); }
    }, { passive: true });
    updateSpy();
  }

  /* ---------- Image lightbox ---------- */
  var lightbox = $('#lightbox');
  var lightboxImg = lightbox ? $('img', lightbox) : null;
  function closeLightbox() {
    if (!lightbox || !lightbox.classList.contains('is-open')) return;
    lightbox.classList.remove('is-open');
    doc.body.style.overflow = '';
  }
  if (lightbox && lightboxImg) {
    $$('.post-body img').forEach(function (img) {
      if (img.closest('a')) return;
      img.addEventListener('click', function () {
        lightboxImg.src = img.currentSrc || img.src;
        lightboxImg.alt = img.alt || '';
        lightbox.classList.add('is-open');
        doc.body.style.overflow = 'hidden';
      });
    });
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox || e.target === lightboxImg) closeLightbox();
    });
  }

  /* ---------- Comments (Waline, lazy) ---------- */
  var walineMount = $('#waline');
  if (walineMount) {
    var loadBtn = $('#comments-load', walineMount);
    var walineStarted = false;

    var startWaline = function () {
      if (walineStarted) return;
      walineStarted = true;
      if (loadBtn) loadBtn.textContent = t('post.comments_loading');
      var version = walineMount.getAttribute('data-version') || '3';
      var base = 'https://cdn.jsdelivr.net/npm/@waline/client@v' + version + '/dist/';
      var css = doc.createElement('link');
      css.rel = 'stylesheet';
      css.href = base + 'waline.css';
      doc.head.appendChild(css);
      walineMount.innerHTML = '<div id="waline-container"></div>';
      import(base + 'waline.js').then(function (mod) {
        var init = mod.init || (mod.default && mod.default.init);
        if (typeof init !== 'function') throw new Error('Waline init not found');
        init({
          el: '#waline-container',
          serverURL: walineMount.getAttribute('data-server'),
          path: walineMount.getAttribute('data-path'),
          reaction: walineMount.getAttribute('data-reaction') === 'true',
          dark: 'html[data-theme="dark"]'
        });
      }).catch(function (err) {
        console.error('[apho] Waline load failed:', err);
        walineMount.innerHTML = '<p class="search-empty">' + escapeText(t('post.comments_failed')) + '</p>';
      });
    };

    if (loadBtn) loadBtn.addEventListener('click', startWaline);
    if ('IntersectionObserver' in window) {
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { cio.disconnect(); startWaline(); }
        });
      }, { rootMargin: '500px 0px' });
      cio.observe(walineMount);
    }
  }

  /* ---------- Search ---------- */
  var searchModal = $('#search-modal');
  if (searchModal) {
    var searchInput = $('#search-input');
    var searchResults = $('#search-results');
    var searchPath = searchModal.getAttribute('data-search-path') || '/search.json';
    var searchData = null;
    var activeIndex = -1;
    var debounceTimer = null;

    var escapeHtml = function (s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    };
    var escapeRe = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };

    var loadData = function () {
      if (!searchData) {
        searchData = fetch(searchPath).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
      }
      return searchData;
    };

    var lastOpener = null;
    var openSearch = function () {
      lastOpener = doc.activeElement;
      searchModal.classList.add('is-open');
      searchModal.setAttribute('aria-hidden', 'false');
      searchInput.setAttribute('aria-expanded', 'true');
      doc.body.style.overflow = 'hidden';
      loadData();
      setTimeout(function () { searchInput.focus(); }, 30);
    };
    var closeSearch = function () {
      if (!searchModal.classList.contains('is-open')) return;
      searchModal.classList.remove('is-open');
      searchModal.setAttribute('aria-hidden', 'true');
      searchInput.setAttribute('aria-expanded', 'false');
      doc.body.style.overflow = '';
      if (lastOpener && typeof lastOpener.focus === 'function') lastOpener.focus();
    };

    var openBtn = $('#search-open');
    if (openBtn) openBtn.addEventListener('click', openSearch);
    searchModal.addEventListener('click', function (e) {
      if (e.target.hasAttribute && e.target.hasAttribute('data-search-close')) closeSearch();
    });

    var highlightText = function (text, terms) {
      var out = escapeHtml(text);
      if (!terms.length) return out;
      try {
        var re = new RegExp('(' + terms.map(escapeRe).join('|') + ')', 'gi');
        return out.replace(re, '<mark>$1</mark>');
      } catch (e) { return out; }
    };

    var renderResults = function (list, terms) {
      activeIndex = -1;
      if (!list.length) {
        searchResults.innerHTML = '<div class="search-empty">' + escapeText(t('search.empty')) + '</div>';
        return;
      }
      var htmlStr = list.map(function (entry) {
        var item = entry.item;
        var content = String(item.content || '');
        var lower = content.toLowerCase();
        var pos = -1;
        terms.forEach(function (t) { var p = lower.indexOf(t); if (p !== -1 && (pos === -1 || p < pos)) pos = p; });
        var start = Math.max(pos - 40, 0);
        var snippet = (start > 0 ? '…' : '') + content.slice(start, start + 150).replace(/\s+/g, ' ') + '…';
        var year = (String(item.url || '').match(/^\/(\d{4})\//) || [])[1] || '';
        return '<a class="search-item" href="' + escapeHtml(item.url || '/') + '">' +
          '<h4><span>' + highlightText(item.title || '', terms) + '</span>' + (year ? '<time>' + year + '</time>' : '') + '</h4>' +
          '<p>' + highlightText(snippet, terms) + '</p>' +
          '</a>';
      }).join('');
      searchResults.innerHTML = htmlStr;
    };

    var runSearch = function () {
      var q = searchInput.value.trim().toLowerCase();
      if (!q) {
        searchResults.innerHTML = '<div class="search-tip">' + escapeText(t('search.tip')) + '</div>';
        return;
      }
      var terms = q.split(/\s+/).filter(Boolean);
      loadData().then(function (data) {
        if (!Array.isArray(data)) data = [];
        var scored = [];
        for (var i = 0; i < data.length; i++) {
          var item = data[i];
          var title = String(item.title || '').toLowerCase();
          var content = String(item.content || '').toLowerCase();
          var tags = [].concat(item.tags || [], item.categories || []).join(' ').toLowerCase();
          var score = 0;
          var allMatch = true;
          for (var k = 0; k < terms.length; k++) {
            var t = terms[k];
            var s = 0;
            if (title.indexOf(t) !== -1) s += 12;
            if (tags.indexOf(t) !== -1) s += 6;
            var idx = content.indexOf(t);
            if (idx !== -1) s += 2 + Math.max(0, 3 - idx / 500);
            if (!s) { allMatch = false; break; }
            score += s;
          }
          if (allMatch) scored.push({ item: item, score: score });
        }
        scored.sort(function (a, b) { return b.score - a.score; });
        renderResults(scored.slice(0, 12), terms);
      });
    };

    var setActive = function (idx) {
      var items = $$('.search-item', searchResults);
      if (!items.length) return;
      activeIndex = (idx + items.length) % items.length;
      items.forEach(function (el, i) { el.classList.toggle('is-active', i === activeIndex); });
      items[activeIndex].scrollIntoView({ block: 'nearest' });
    };

    searchInput.addEventListener('input', function () {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(runSearch, 120);
    });

    doc.addEventListener('keydown', function (e) {
      var isOpen = searchModal.classList.contains('is-open');
      var tag = (e.target.tagName || '').toLowerCase();
      var typing = tag === 'input' || tag === 'textarea' || e.target.isContentEditable;

      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        if (isOpen) closeSearch(); else openSearch();
        return;
      }
      if (e.key === '/' && !typing && !isOpen) {
        e.preventDefault();
        openSearch();
        return;
      }
      if (e.key === 'Escape') {
        if (isOpen) closeSearch();
        return;
      }
      if (isOpen) {
        if (e.key === 'ArrowDown') { e.preventDefault(); setActive(activeIndex + 1); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(activeIndex - 1); }
        else if (e.key === 'Enter') {
          var target = searchResults.querySelector('.search-item.is-active') || searchResults.querySelector('.search-item');
          if (target) { e.preventDefault(); window.location.href = target.getAttribute('href'); }
        }
      }
    });
  }

  /* ---------- Home: per-page selector & client-side pagination ---------- */
  var perBar = $('.per-page-bar');
  if (perBar) {
    var gridEl = $('#home-post-grid');
    var pagSlot = $('#pagination-slot');
    var postsJsonUrl = perBar.getAttribute('data-posts-json') || '/apho-posts.json';
    var homeUrl = perBar.getAttribute('data-home-url') || '/';
    var defaultPer = Number(perBar.getAttribute('data-default-per')) || 12;
    var optionBtns = $$('.per-option', perBar);
    var perOptions = optionBtns.map(function (b) { return Number(b.getAttribute('data-per')); });
    var listData = null;
    var dataPromise = null;
    var pageState = { per: defaultPer, page: Number(perBar.getAttribute('data-current-page')) || 1 };

    var escHtml = function (s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    };
    var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };

    var loadPostsData = function () {
      if (listData) return Promise.resolve(listData);
      if (!dataPromise) {
        dataPromise = fetch(postsJsonUrl).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        }).then(function (d) { listData = d; return d; }).catch(function (err) {
          console.warn('[apho] posts data load failed:', err);
          dataPromise = null;
          return null;
        });
      }
      return dataPromise;
    };

    var clientCardHtml = function (p, idx) {
      var settings = (listData && listData.settings) || {};
      var showCategory = settings.showCategory !== false;
      var showTags = settings.showTags !== false;
      var tags = showTags ? (p.tags || []).map(function (t) {
        return '<a class="tag" href="' + escHtml(t.url) + '">#' + escHtml(t.name) + '</a>';
      }).join('') : '';
      var cover = p.cover
        ? '<img class="cover-photo" src="' + escHtml(p.cover) + '" alt="" loading="lazy" decoding="async"><span class="cover-grid"></span><span class="cover-orb"></span>'
        : '<span class="cover-orb"></span><span class="cover-grid"></span><span class="cover-glyph">' + escHtml(p.glyph || '·') + '</span>';
      return '<article class="post-card reveal is-visible" style="--hue:' + p.hue + '">' +
        '<a class="card-cover' + (p.cover ? ' has-photo' : '') + '" href="' + escHtml(p.url) + '" tabindex="-1" aria-hidden="true">' +
        cover +
        (showCategory ? '<span class="cover-cat">' + escHtml(p.catName) + '</span>' : '') +
        '<span class="cover-index">' + pad2(idx + 1) + '</span>' +
        '</a>' +
        '<div class="card-body">' +
        '<div class="card-meta">' +
        '<span class="meta-item"><svg width="14" height="14" aria-hidden="true"><use href="#i-calendar"/></svg><time datetime="' + escHtml(p.dateXml) + '">' + escHtml(p.dateText) + '</time></span>' +
        '<span class="meta-dot"></span>' +
        '<span class="meta-item"><svg width="14" height="14" aria-hidden="true"><use href="#i-clock"/></svg>' + escapeText(t('post.minute_read', p.readTime)) + '</span>' +
        (p.pinned ? '<span class="pin-badge">' + escapeText(t('post.pinned')) + '</span>' : '') +
        '</div>' +
        '<h3 class="card-title"><a href="' + escHtml(p.url) + '">' + escHtml(p.title) + '</a></h3>' +
        (p.excerpt ? '<p class="card-excerpt">' + escHtml(p.excerpt) + '</p>' : '') +
        '<div class="card-foot"><div class="tag-list">' + tags + '</div>' +
        '<span class="card-arrow" aria-hidden="true"><svg width="16" height="16"><use href="#i-arrow-right"/></svg></span></div>' +
        '</div>' +
        '</article>';
    };

    var buildListUrl = function (page) {
      if (pageState.per === defaultPer) {
        return page > 1 ? homeUrl + 'page/' + page + '/' : homeUrl;
      }
      return homeUrl + '?per=' + pageState.per + (page > 1 ? '&page=' + page : '');
    };

    var syncPerButtons = function () {
      optionBtns.forEach(function (b) {
        var on = Number(b.getAttribute('data-per')) === pageState.per;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    };

    var renderPagination = function (totalPages) {
      if (!pagSlot) return;
      if (totalPages <= 1) { pagSlot.innerHTML = ''; return; }
      var cur = pageState.page;
      var prevBtn = cur > 1
        ? '<a class="page-btn page-nav" href="' + escHtml(buildListUrl(cur - 1)) + '" data-page="' + (cur - 1) + '" rel="prev"><svg width="16" height="16" aria-hidden="true"><use href="#i-chevron-left"/></svg><span>' + escapeText(t('pagination.prev')) + '</span></a>'
        : '<span class="page-btn page-nav is-disabled" aria-disabled="true"><svg width="16" height="16" aria-hidden="true"><use href="#i-chevron-left"/></svg><span>' + escapeText(t('pagination.prev')) + '</span></span>';
      var nextBtn = cur < totalPages
        ? '<a class="page-btn page-nav" href="' + escHtml(buildListUrl(cur + 1)) + '" data-page="' + (cur + 1) + '" rel="next"><span>' + escapeText(t('pagination.next')) + '</span><svg width="16" height="16" aria-hidden="true"><use href="#i-chevron-right"/></svg></a>'
        : '<span class="page-btn page-nav is-disabled" aria-disabled="true"><span>' + escapeText(t('pagination.next')) + '</span><svg width="16" height="16" aria-hidden="true"><use href="#i-chevron-right"/></svg></span>';
      pagSlot.innerHTML = '<nav class="pagination" aria-label="' + escapeText(t('pagination.aria')) + '">' + prevBtn +
        '<span class="page-info"><b>' + cur + '</b><span>/</span>' + totalPages + '</span>' + nextBtn + '</nav>';
    };

    var renderListPage = function (pushUrl) {
      if (!gridEl || !listData) return;
      var totalPages = Math.max(1, Math.ceil(listData.posts.length / pageState.per));
      if (pageState.page > totalPages) pageState.page = totalPages;
      if (pageState.page < 1) pageState.page = 1;
      var start = (pageState.page - 1) * pageState.per;
      var items = listData.posts.slice(start, start + pageState.per);
      gridEl.innerHTML = items.map(function (p, i) { return clientCardHtml(p, start + i); }).join('');
      renderPagination(totalPages);
      syncPerButtons();
      if (pushUrl) {
        try { history.pushState({ page: pageState.page, per: pageState.per }, '', buildListUrl(pageState.page)); } catch (e) {}
      }
    };

    var qs = new URLSearchParams(window.location.search);
    var qPer = Number(qs.get('per'));
    var storedPer = 0;
    try { storedPer = Number(localStorage.getItem('apho-per-page')) || 0; } catch (e) {}
    var initialPer = defaultPer;
    if (perOptions.indexOf(qPer) !== -1) initialPer = qPer;
    else if (perOptions.indexOf(storedPer) !== -1) initialPer = storedPer;

    pageState.per = initialPer;
    if (initialPer === defaultPer) {
      syncPerButtons();
    } else {
      var qPage = Number(qs.get('page'));
      pageState.page = qPage > 0 ? qPage : 1;
      loadPostsData().then(function (data) {
        if (data) {
          renderListPage(false);
        } else {
          pageState.per = defaultPer;
          syncPerButtons();
        }
      });
    }

    optionBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var n = Number(btn.getAttribute('data-per'));
        if (!n || n === pageState.per) return;
        pageState.per = n;
        pageState.page = 1;
        try { localStorage.setItem('apho-per-page', String(n)); } catch (e) {}
        loadPostsData().then(function (data) {
          if (data) renderListPage(true);
        });
      });
    });

    if (pagSlot) {
      pagSlot.addEventListener('click', function (e) {
        var link = e.target.closest ? e.target.closest('a[data-page]') : null;
        if (!link) return;
        e.preventDefault();
        var n = Number(link.getAttribute('data-page'));
        if (!n || !listData) return;
        pageState.page = n;
        renderListPage(true);
        if (gridEl) {
          var top = gridEl.getBoundingClientRect().top + window.pageYOffset - (header ? header.offsetHeight : 68) - 20;
          window.scrollTo({ top: top, behavior: 'smooth' });
        }
      });
    }

    window.addEventListener('popstate', function () {
      var p = new URLSearchParams(window.location.search);
      var per = Number(p.get('per')) || defaultPer;
      var pg = Number(p.get('page')) || 1;
      if (perOptions.indexOf(per) === -1 || per === defaultPer) return;
      pageState.per = per;
      pageState.page = pg;
      loadPostsData().then(function (data) { if (data) renderListPage(false); });
    });
  }

  /* ---------- Global Escape fallback (nav / lightbox) ---------- */
  doc.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    closeNav();
    closeLightbox();
  });
})();
