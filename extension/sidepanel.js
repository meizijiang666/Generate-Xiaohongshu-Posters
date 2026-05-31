const SERVER = 'http://127.0.0.1:8080';
let style    = 'magazine';
let size     = 'portrait';
let serverOk = false;
let imgs     = [];
let noteRaw  = '';
let liked    = false;

async function checkServer() {
  const dot = document.getElementById('s-dot');
  const txt = document.getElementById('status-text');
  dot.className = 'dot';
  txt.textContent = '正在检测…';
  try {
    const r = await fetch(SERVER + '/', { method: 'HEAD', signal: AbortSignal.timeout(3000) });
    serverOk = r.ok;
  } catch { serverOk = false; }
  if (serverOk) {
    dot.className = 'dot ok';
    txt.textContent = '服务器运行中 · 127.0.0.1:8080';
  } else {
    dot.className = 'dot err';
    txt.innerHTML = '未检测到服务器 · 请先运行 <code style="color:#e8682a">python3 tool/server.py</code>';
  }
}

function parseNote(text) {
  if (!text) return { title: '精选内容', body: '', tags: [] };
  const titleM = text.match(/【(.+?)】/);
  const title  = titleM ? titleM[1] : text.split('\n')[0].slice(0, 20);
  const tags   = text.match(/#[一-龥\w·]+/g) || [];
  const body   = text.replace(/【.+?】\n?/, '').replace(/#[一-龥\w·]+/g, '').trim();
  return { title, body, tags };
}

function downloadImg(b64, filename) {
  const a = document.createElement('a');
  a.href = 'data:image/png;base64,' + b64;
  a.download = filename;
  a.click();
}

function showErr(msg) {
  const el = document.getElementById('err-bar');
  el.textContent = '⚠ ' + msg.slice(0, 100);
  el.className = 'err-bar on';
}

function renderNote(results, noteText, persona) {
  imgs    = results.map(r => r.image);
  noteRaw = noteText;

  if (persona) {
    const word = persona.match(/[一-龥\w]+/)?.[0] || '我';
    document.getElementById('xhs-avatar').textContent = word[0];
    document.getElementById('xhs-uname').textContent  = word + '的笔记';
  } else {
    document.getElementById('xhs-avatar').textContent = '你';
    document.getElementById('xhs-uname').textContent  = '我的笔记';
  }

  const carousel = document.getElementById('carousel');
  const dots     = document.getElementById('dots');
  carousel.innerHTML = '';
  dots.innerHTML     = '';

  results.forEach((r, i) => {
    const slide = document.createElement('div');
    slide.className = 'c-slide';

    const img = document.createElement('img');
    img.src = 'data:image/png;base64,' + r.image;
    img.alt = '卡片 ' + r.index;

    const dlBtn = document.createElement('button');
    dlBtn.className   = 'slide-dl';
    dlBtn.textContent = '↓ 保存';
    dlBtn.addEventListener('click', () => downloadImg(r.image, 'pretty-card-' + r.index + '.png'));

    slide.append(img, dlBtn);
    carousel.appendChild(slide);

    const dot = document.createElement('div');
    dot.className = 'dots-dot' + (i === 0 ? ' active' : '');
    dots.appendChild(dot);
  });

  dots.style.display = results.length > 1 ? 'flex' : 'none';

  carousel.addEventListener('scroll', () => {
    const idx = Math.round(carousel.scrollLeft / carousel.offsetWidth);
    document.querySelectorAll('.dots-dot').forEach((d, i) => d.classList.toggle('active', i === idx));
  }, { passive: true });

  const { title, body, tags } = parseNote(noteText);
  document.getElementById('note-title').textContent = title;
  document.getElementById('note-text').textContent  = body;

  const tagsEl = document.getElementById('note-tags');
  tagsEl.innerHTML = '';
  tags.forEach(t => {
    const s = document.createElement('span');
    s.className   = 'note-tag';
    s.textContent = t;
    tagsEl.appendChild(s);
  });

  liked = false;
  document.querySelector('#like-btn .ico').textContent = '🤍';
  document.getElementById('like-lbl').textContent      = '收藏';

  document.getElementById('view-form').classList.add('hidden');
  const noteView = document.getElementById('view-note');
  noteView.classList.remove('hidden');
  noteView.scrollTop = 0;
}

document.addEventListener('DOMContentLoaded', () => {
  checkServer();

  document.getElementById('retry-btn').addEventListener('click', checkServer);

  document.querySelectorAll('.style-opt').forEach(el =>
    el.addEventListener('click', () => {
      document.querySelectorAll('.style-opt').forEach(e => e.classList.remove('active'));
      el.classList.add('active');
      style = el.dataset.style;
    })
  );

  document.querySelectorAll('[data-size]').forEach(el =>
    el.addEventListener('click', () => {
      document.querySelectorAll('[data-size]').forEach(e => e.classList.remove('active'));
      el.classList.add('active');
      size = el.dataset.size;
    })
  );

  document.getElementById('persona-hd').addEventListener('click', () => {
    document.getElementById('persona-bd').classList.toggle('open');
    document.getElementById('persona-hd').classList.toggle('open');
  });

  document.getElementById('gen-btn').addEventListener('click', async () => {
    const text    = document.getElementById('text-input').value.trim();
    const persona = document.getElementById('persona-input').value.trim();
    const btn     = document.getElementById('gen-btn');

    document.getElementById('err-bar').className = 'err-bar';
    if (!text)     { showErr('请先输入主题或文字内容'); return; }
    if (!serverOk) { showErr('本地服务器未启动，请先运行 python3 tool/server.py'); return; }

    const btnTxt = document.getElementById('btn-txt');
    btn.disabled = true;
    btn.classList.add('loading');
    document.getElementById('btn-icon').textContent = '⏳';
    btnTxt.textContent = 'AI 正在创作…';

    // 设计阶段最慢，配个秒表让用户知道没卡死
    let elapsed = 0, designing = true;
    const timer = setInterval(() => {
      elapsed++;
      if (designing) btnTxt.textContent = `AI 正在设计排版… ${elapsed}s`;
    }, 1000);

    try {
      const res = await fetch(SERVER + '/api/generate/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, style, size, persona })
      });
      if (!res.ok || !res.body) throw new Error('HTTP ' + res.status);

      const reader  = res.body.getReader();
      const decoder = new TextDecoder();
      let   buf = '', done = null, errMsg = null;

      while (true) {
        const { value, done: streamEnd } = await reader.read();
        if (streamEnd) break;
        buf += decoder.decode(value, { stream: true });

        // 按 SSE 帧（空行分隔）解析
        let sep;
        while ((sep = buf.indexOf('\n\n')) !== -1) {
          const frame = buf.slice(0, sep); buf = buf.slice(sep + 2);
          let ev = 'message', payload = '';
          for (const line of frame.split('\n')) {
            if (line.startsWith('event:')) ev = line.slice(6).trim();
            else if (line.startsWith('data:')) payload += line.slice(5).trim();
          }
          if (!payload) continue;
          const d = JSON.parse(payload);

          if (ev === 'progress') {
            if (d.stage !== 'design') designing = false;
            btnTxt.textContent = d.msg || '处理中…';
          } else if (ev === 'done') {
            done = d;
          } else if (ev === 'error') {
            errMsg = d.error;
          }
        }
      }

      if (errMsg)   { showErr(errMsg); return; }
      if (!done)    { showErr('生成未完成，请重试'); return; }
      renderNote(done.results, done.note || '', persona);
    } catch (e) {
      showErr('请求失败：' + (e.message || '').slice(0, 80));
    } finally {
      clearInterval(timer);
      btn.disabled = false;
      btn.classList.remove('loading');
      document.getElementById('btn-icon').textContent = '✦';
      btnTxt.textContent = '重新生成';
    }
  });

  document.getElementById('back-btn').addEventListener('click', () => {
    document.getElementById('view-note').classList.add('hidden');
    document.getElementById('view-form').classList.remove('hidden');
  });

  document.getElementById('dl-all-btn').addEventListener('click', async () => {
    for (let i = 0; i < imgs.length; i++) {
      await new Promise(r => setTimeout(r, 200));
      downloadImg(imgs[i], 'pretty-card-' + (i + 1) + '.png');
    }
  });

  document.getElementById('copy-note-btn').addEventListener('click', async () => {
    const btn = document.getElementById('copy-note-btn');
    try {
      await navigator.clipboard.writeText(noteRaw);
      btn.textContent = '✓ 已复制';
      setTimeout(() => { btn.textContent = '📋 复制文案'; }, 2000);
    } catch {
      btn.textContent = '❌ 失败';
      setTimeout(() => { btn.textContent = '📋 复制文案'; }, 2000);
    }
  });

  document.getElementById('like-btn').addEventListener('click', () => {
    liked = !liked;
    document.querySelector('#like-btn .ico').textContent = liked ? '❤️' : '🤍';
    document.getElementById('like-lbl').textContent      = liked ? '已收藏' : '收藏';
  });
});
