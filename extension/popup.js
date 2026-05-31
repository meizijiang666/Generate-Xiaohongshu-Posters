const SERVER = 'http://127.0.0.1:8080';
let style = 'magazine', size = 'portrait', count = 1;
let serverOk = false;

async function checkServer() {
  const dot = document.getElementById('dot');
  const txt = document.getElementById('status-text');
  dot.className = 'status-dot';
  txt.textContent = '正在检测…';
  try {
    const r = await fetch(SERVER + '/', { method: 'HEAD', signal: AbortSignal.timeout(3000) });
    serverOk = r.ok;
  } catch { serverOk = false; }
  if (serverOk) {
    dot.className = 'status-dot ok';
    txt.textContent = '本地服务器运行中 · localhost:8080';
  } else {
    dot.className = 'status-dot err';
    txt.innerHTML = '未检测到服务器 &nbsp;·&nbsp; 请先运行 <code style="color:#e8682a">python3 tool/server.py</code>';
  }
}

function showErr(msg) {
  const el = document.getElementById('err-bar');
  el.textContent = '⚠ ' + msg.slice(0, 100);
  el.className = 'err-bar visible';
}

function showResults(results) {
  const imgs  = document.getElementById('result-imgs');
  const wrap  = document.getElementById('result-wrap');
  const count = document.getElementById('result-count');

  imgs.innerHTML = '';
  results.forEach(r => {
    const src  = 'data:image/png;base64,' + r.image;
    const item = document.createElement('div');
    item.className = 'result-item';

    const img = document.createElement('img');
    img.src = src;

    const row = document.createElement('div');
    row.className = 'dl-row';

    const dl = document.createElement('a');
    dl.className = 'dl-btn';
    dl.href = src;
    dl.download = 'pretty-card-' + r.index + '.png';
    dl.innerHTML = '↓ 下载 PNG';

    const copy = document.createElement('button');
    copy.className = 'dl-btn';
    copy.innerHTML = '⎘ 复制图片';
    copy.addEventListener('click', async () => {
      try {
        const blob = await fetch(src).then(res => res.blob());
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        copy.innerHTML = '✓ 已复制';
        setTimeout(() => { copy.innerHTML = '⎘ 复制图片'; }, 2000);
      } catch {
        copy.innerHTML = '❌ 失败';
        setTimeout(() => { copy.innerHTML = '⎘ 复制图片'; }, 2000);
      }
    });

    row.append(dl, copy);
    item.append(img, row);
    imgs.append(item);
  });

  count.textContent = results.length + ' 张';
  wrap.classList.add('visible');
  wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

document.addEventListener('DOMContentLoaded', () => {
  checkServer();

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

  document.querySelectorAll('[data-count]').forEach(el =>
    el.addEventListener('click', () => {
      document.querySelectorAll('[data-count]').forEach(e => e.classList.remove('active'));
      el.classList.add('active');
      count = parseInt(el.dataset.count);
    })
  );

  document.getElementById('gen-btn').addEventListener('click', async () => {
    const text = document.getElementById('text-input').value.trim();
    const btn  = document.getElementById('gen-btn');
    const err  = document.getElementById('err-bar');

    err.className = 'err-bar';

    if (!text)     { showErr('请先输入主题或文字内容'); return; }
    if (!serverOk) { showErr('本地服务器未启动，请先运行 python3 tool/server.py'); return; }

    btn.disabled = true;
    btn.classList.add('loading');
    document.getElementById('btn-text').textContent = '生成中…';

    try {
      const res  = await fetch(SERVER + '/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, style, size, count })
      });
      const data = await res.json();
      if (data.error) { showErr(data.error); return; }
      showResults(data.results);
    } catch (e) {
      showErr('请求失败：' + e.message);
    } finally {
      btn.disabled = false;
      btn.classList.remove('loading');
      document.getElementById('btn-text').textContent = '生成卡片';
    }
  });
});
