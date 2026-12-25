'use strict';
(() => {
  const one = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const nav = one('#nav');
  const toggle = one('.navtoggle');
  const theme = one('.theme');
  const dark = () => document.documentElement.dataset.theme === 'dark';
  function labelTheme() {
    theme.setAttribute('aria-label', dark() ? '切换浅色模式' : '切换深色模式');
  }
  labelTheme();
  theme.addEventListener('click', () => {
    const value = dark() ? 'light' : 'dark';
    document.documentElement.dataset.theme = value;
    labelTheme();
    try {
      localStorage.setItem('vps-theme', value);
    } catch {
      theme.title = '浏览器未允许保存偏好，仅在本页切换主题';
    }
  });

  function showNav(open) {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.addEventListener('click', () => showNav(!nav.classList.contains('open')));
  document.addEventListener('click', event => {
    if (!toggle.contains(event.target)) showNav(false);
  });
  function route() {
    const id = location.hash.slice(1);
    const target = document.getElementById(id);
    if (target?.matches('details')) {
      target.open = true;
      target.scrollIntoView();
    }
    const isHelp = document.body.classList.contains('help');
    if (!isHelp && !document.body.classList.contains('index')) return;
    const current = isHelp ? (id.startsWith('faq') ? 4 : 3) : (id === 'video' ? 2 : 0);
    all('a',nav).forEach((link,i) => {
      if (i === current) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }
  window.addEventListener('hashchange',route);
  route();

  const finder = one('.finder');
  const query = one('#query');
  const results = one('.results');
  const normalize = value => value.toLowerCase().replace(/[\s-]/g, '');
  function showResults() {
    const term = normalize(query.value);
    const items = window.guideIndex.filter(item => normalize(item[0]+item[1]+item[3]).includes(term));
    results.replaceChildren();
    for (const [title,kind,href] of items) {
      const link = one('#result').content.firstElementChild.cloneNode(true);
      link.href = href;
      one('span',link).textContent = title;
      one('small',link).textContent = kind;
      results.append(link);
    }
    if (!items.length) {
      const p = document.createElement('p');
      p.textContent = '没有找到相关内容，试试“安装”“链接”或“DNS”。';
      results.append(p);
    }
    results.scrollTop = 0;
  }
  function openSearch() {
    showNav(false);
    query.value = '';
    showResults();
    finder.showModal();
    query.focus();
  }
  one('.search').addEventListener('click', openSearch);
  query.addEventListener('input', showResults);
  query.addEventListener('keydown', e => {
    if (e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      finder.close();
    }
    if (e.key === 'Enter') one('a',results)?.click();
    if (e.key === 'ArrowDown') one('a',results)?.focus();
  });
  document.addEventListener('keydown',e => {
    if (e.key === 'Escape') showNav(false);
    if (one('dialog[open]') || e.target.matches('input,textarea,select') || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === '/') {
      e.preventDefault();
      openSearch();
    }
  });
  results.addEventListener('click',e => {
    const link = e.target.closest('a');
    if (!link) return;
    finder.close();
    if (link.href === location.href) route();
  });
  for (const dialog of all('dialog')) {
    one('.close',dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => {
      if (e.target === dialog) dialog.close();
    });
  }

  const demo = one('#demo');
  if (demo) {
    const cover = one('.poster');
    const chapters = all('.chapter');
    const hint = one('.video-hint span');
    const errorBox = one('.video-err');
    const offset = new URLSearchParams(location.search).get('time');
    let selected = 0;
    function highlight(t) {
      const current = chapters.findLastIndex(button => Number(button.dataset.offset) <= t);
      chapters.forEach((button,i) => {
        button.classList.toggle('active', i === current);
        button.setAttribute('aria-pressed',String(i === current));
      });
    }
    function videoError() {
      hint.hidden = true;
      errorBox.hidden = false;
    }
    function start(t) {
      selected = t;
      highlight(t);
      hint.hidden = false;
      hint.textContent = '正在加载视频，缓冲期间可以先阅读图文版。';
      errorBox.hidden = true;
      cover.hidden = true;
      demo.hidden = false;
      if (!demo.hasAttribute('src') || demo.error) {
        demo.src = demo.dataset.url;
        demo.load();
      }
      if (demo.readyState >= 1) demo.currentTime = t;
      demo.play().catch(err => {
        if (err.name === 'NotAllowedError') {
          hint.textContent = '已定位至本节，请按播放器中的播放键。';
        } else if (err.name === 'AbortError') {
          hint.textContent = '播放已中断，可使用播放器继续。';
        } else videoError();
      });
    }
    demo.addEventListener('loadedmetadata', () => {
      if (selected > 0) demo.currentTime = selected;
    });
    demo.addEventListener('error',videoError);
    demo.addEventListener('waiting', () => {
      hint.textContent = '正在缓冲，跨章节跳转可能需要一些时间。';
    });
    demo.addEventListener('playing', () => {
      hint.textContent = '点击章节可跳转到对应的操作步骤。';
    });
    demo.addEventListener('timeupdate', () => highlight(demo.currentTime));
    all('[data-play]').forEach(link => link.addEventListener('click', () => start(Number(link.dataset.play))));
    chapters.forEach(btn => btn.addEventListener('click', () => {
      start(Number(btn.dataset.offset));
      if (matchMedia('(max-width:780px)').matches) one('.theater').scrollIntoView({block:'center'});
    }));
    one('#retry').addEventListener('click', () => start(selected));
    if (offset !== null && chapters.some(b => b.dataset.offset === offset)) {
      start(Number(offset));
    }
  }

  const clips = all('.manual-video');
  for (const clip of clips) {
    const player = one('video', clip);
    const cover = one('.clip-play', clip);
    const error = one('.clip-error', clip);
    const status = one('.clip-status', clip);
    const retry = one('.clip-retry', clip);
    cover.hidden = false;
    function failed() {
      status.textContent = '也可在新窗口尝试播放。';
      error.hidden = false;
    }
    function play() {
      cover.hidden = true;
      error.hidden = true;
      status.textContent = '正在加载视频…';
      if (player.error) player.load();
      player.focus({preventScroll:true});
      player.play().catch(reason => {
        if (reason.name === 'AbortError') return;
        if (reason.name === 'NotAllowedError') {
          status.textContent = '请点击播放器内的播放键。';
          return;
        }
        failed();
      });
    }
    cover.addEventListener('click', play);
    retry.addEventListener('click', play);
    player.addEventListener('play', () => {
      cover.hidden = true;
      for (const other of clips) {
        if (other !== clip) one('video',other).pause();
      }
    });
    player.addEventListener('waiting', () => {
      status.textContent = '正在缓冲…';
    });
    player.addEventListener('playing', () => {
      error.hidden = true;
      status.textContent = '正在播放，可拖动进度条。';
    });
    player.addEventListener('pause', () => {
      if (!player.error && !player.ended) status.textContent = '已暂停，点击继续播放。';
    });
    player.addEventListener('ended', () => {
      status.textContent = '播放完毕，可以重播。';
      cover.hidden = false;
    });
    player.addEventListener('error', failed);
  }

  const toc = one('.side nav');
  if (!toc) return;
  const jump = one('#jump');
  jump.addEventListener('change', () => {
    if (!jump.value) return;
    const link = '#'+jump.value;
    if (location.hash === link) one(link).scrollIntoView();
    else location.hash = link;
  });
  const links = all('a',toc);
  const lessons = all('.lesson');
  let lastStep = -1;
  let scheduled = false;
  function markStep() {
    scheduled = false;
    const edge = one('.top').offsetHeight + one('.mobile-toc').offsetHeight + 56;
    const i = Math.max(0,lessons.findLastIndex(el => el.getBoundingClientRect().top <= edge));
    if (lastStep === i && jump.value === lessons[i].id) return;
    lastStep = i;
    links.forEach((link,j) => {
      link.classList.toggle('active', i === j);
      if (i === j) link.setAttribute('aria-current','location');
      else link.removeAttribute('aria-current');
    });
    jump.value = lessons[i].id;
  }
  function scheduleStep() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(markStep);
  }
  window.addEventListener('scroll',scheduleStep,{passive:true});
  window.addEventListener('resize',scheduleStep);
  window.addEventListener('pageshow',scheduleStep);
  scheduleStep();
  const checks = all('.checks input');
  function updateChecks() {
    one('#tally').textContent = '已确认 '+ checks.filter(box => box.checked).length + ' / ' + checks.length;
  }
  checks.forEach(check => check.addEventListener('change',updateChecks));
  if (checks.length) updateChecks();
  const zoom = one('.zoom');
  const zoomImage = one('img',zoom);
  for(const shot of all('.shot')) {
    shot.addEventListener('click', () => {
      const img = one('img',shot);
      zoomImage.src = img.src;
      zoomImage.alt = img.alt;
      one('span',zoom).textContent = img.alt;
      zoomImage.classList.remove('enlarged');
      zoom.showModal();
    });
  }
  zoomImage.addEventListener('click', () => zoomImage.classList.toggle('enlarged'));
  for (const button of all('.copy')) {
    button.addEventListener('click',async () => {
      const parent = button.closest('.cmd');
      const code = one('code',parent);
      const message = one('.copy-message',parent);
      try {
        await navigator.clipboard.writeText(code.textContent);
        message.textContent = parent.closest('.prompt-block') ? '提示词已复制，可以粘贴使用。' : '已复制到剪贴板，未执行任何命令。';
      } catch {
        const r = document.createRange();
        r.selectNodeContents(code);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(r);
        message.textContent = '浏览器禁止自动复制，已选中命令，请手动复制。';
      }
    });
  }
})();
