import os
import re
import json
import base64
import tempfile
import subprocess
from pathlib import Path
from flask import Flask, request, jsonify, send_from_directory, Response, stream_with_context

HERE = Path(__file__).parent
app = Flask(__name__, static_folder=str(HERE))

@app.after_request
def add_cors(response):
    origin = request.headers.get('Origin', '')
    # Allow web UI (localhost) and Chrome extension
    if origin.startswith('chrome-extension://') or 'localhost' in origin or '127.0.0.1' in origin:
        response.headers['Access-Control-Allow-Origin'] = origin
        response.headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS'
        response.headers['Access-Control-Allow-Headers'] = 'Content-Type'
    return response

@app.route('/api/generate', methods=['OPTIONS'])
def generate_options():
    return '', 204

SKILL_PATH = Path(__file__).parent.parent / '.claude' / 'skills' / 'pretty-card' / 'SKILL.md'
SHOT_SCRAPER = '/Library/Frameworks/Python.framework/Versions/3.14/bin/shot-scraper'
CLAUDE_CLI = '/usr/local/bin/claude'

SIZE_MAP = {
    'portrait':  (1080, 1350),
    'square':    (1080, 1080),
    'landscape': (1920, 1080),
}

def skill_content():
    return SKILL_PATH.read_text() if SKILL_PATH.exists() else ''

def call_claude(prompt: str) -> str:
    """Pipe prompt via stdin to `claude --print` (uses existing Claude Code auth)."""
    api_key = os.environ.get('ANTHROPIC_API_KEY')
    if api_key:
        import anthropic
        client = anthropic.Anthropic(api_key=api_key)
        msg = client.messages.create(
            model='claude-sonnet-4-6',
            max_tokens=8192,
            messages=[{'role': 'user', 'content': prompt}]
        )
        return msg.content[0].text.strip()

    r = subprocess.run(
        [CLAUDE_CLI, '--print'],
        input=prompt,
        capture_output=True, text=True, timeout=180,
        env=os.environ.copy()
    )
    if r.returncode != 0:
        err = (r.stderr or r.stdout or 'claude --print failed').strip()
        raise RuntimeError(err[:400])   # 截断，不暴露完整 prompt
    output = r.stdout.strip()
    if not output:
        raise RuntimeError('claude 返回空内容，请重试')
    return output

@app.route('/')
def index():
    return send_from_directory(str(HERE), 'index.html')

def run_generation(text, style, size, persona):
    """生成卡片的核心流程，逐阶段 yield 进度事件。

    yield 形式：('progress', {...})  过程进度
                ('done',     {...})  最终结果（results + note）
    出错时直接 raise，由调用方决定如何呈现。
    """
    w, h = SIZE_MAP.get(size, (1080, 1350))
    persona_line = f"\n内容人设：{persona}" if persona else ""

    base_prompt = f"""你是专业的可视化卡片设计师。根据主题复杂度，自动判断生成 1~3 张小红书卡片（简单主题 1 张，内容丰富 2~3 张）。{persona_line}

⚠️ 最高优先级规则（不可违反）：
- 禁止使用任何工具（Write / Edit / Bash / 任何工具调用）
- 禁止写入任何文件
- 每张卡片输出完整 HTML，多张时用 <!-- NEXT_CARD --> 分隔
- 整个回复只含 HTML，不含 markdown 代码块或任何说明文字
- 第一张直接以 <!DOCTYPE html> 开头

=== 设计规范 ===
{skill_content()}

=== 技术要求 ===
- 内联所有 CSS，通过 Google Fonts CDN 引入字体
- 严格按照 {style} 风格
- body 和 .card 固定 {w}px × {h}px，不得溢出
- 文字内容基于用户主题创作，禁止照搬占位符
- 多张卡片各有侧重，形成完整叙事（如：概念→原理→实践）

主题：{text}
风格：{style}，尺寸：{w}×{h}"""

    results = []

    yield ('progress', {'stage': 'design', 'msg': 'AI 正在设计排版…'})
    html_output = call_claude(base_prompt)

    # Strip markdown fences if present
    if '```' in html_output:
        html_output = re.sub(r'```[\w]*\n?', '', html_output)

    # Split multi-card output
    raw_parts = re.split(r'<!--\s*NEXT_CARD\s*-->', html_output)
    card_htmls = []
    for p in raw_parts:
        p = p.strip()
        if p.startswith('<!DOCTYPE') or '<html' in p[:500].lower():
            card_htmls.append(p)

    if not card_htmls:
        preview = html_output[:120].replace('\n', ' ')
        raise RuntimeError(f'模型返回了非 HTML 内容：{preview}…')

    total = len(card_htmls)
    yield ('progress', {'stage': 'parsed', 'msg': f'已设计 {total} 张卡片，开始渲染', 'total': total})

    for i, html in enumerate(card_htmls):
        yield ('progress', {'stage': 'render', 'msg': f'渲染第 {i + 1}/{total} 张…',
                            'current': i + 1, 'total': total})
        with tempfile.NamedTemporaryFile(suffix='.html', delete=False, mode='w', encoding='utf-8') as f:
            f.write(html)
            html_path = f.name
        png_path = html_path.replace('.html', '.png')

        try:
            r = subprocess.run(
                [SHOT_SCRAPER, html_path,
                 '--width', str(w), '--height', str(h),
                 '--retina', '--wait', '2000', '-o', png_path],
                capture_output=True, text=True, timeout=90
            )
            if r.returncode != 0:
                raise RuntimeError(f'渲染失败: {(r.stderr or "")[:200]}')
            with open(png_path, 'rb') as f:
                results.append({'image': base64.b64encode(f.read()).decode(), 'index': i + 1})
        finally:
            for p_path in (html_path, png_path):
                if os.path.exists(p_path): os.unlink(p_path)

    # Generate XHS note text
    yield ('progress', {'stage': 'note', 'msg': '正在撰写小红书文案…'})
    persona_note = f"作者人设：{persona}。" if persona else ""
    note_prompt = f"""你是小红书爆款内容创作者。{persona_note}基于主题「{text}」，写一篇配合视觉卡片的笔记文案。

格式（严格遵守）：
第 1 行：【标题，15字以内，吸引眼球】
空一行
正文：2-3 段，每段 50-80 字，适量 emoji 增加活泼感
最后段落以互动问句结尾（如：你最认同哪一点？/ 试过了吗？）
最后一行：5-7 个话题标签，格式 #话题名称

只输出内容本身，不要任何前缀说明。"""

    try:
        note = call_claude(note_prompt)
    except Exception:
        note = ''

    yield ('done', {'results': results, 'note': note})


def _drain(text, style, size, persona):
    """跑完整个 generator，只取最终结果（供非流式端点用）。"""
    final = None
    for event, payload in run_generation(text, style, size, persona):
        if event == 'done':
            final = payload
    return final


@app.route('/api/generate', methods=['POST'])
def generate():
    data    = request.json or {}
    text    = data.get('text', '').strip()
    style   = data.get('style', 'magazine')
    size    = data.get('size', 'portrait')
    persona = data.get('persona', '').strip()

    if not text:
        return jsonify({'error': '请输入文本内容'}), 400

    try:
        final = _drain(text, style, size, persona)
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    return jsonify(final or {'results': [], 'note': ''})


def _sse(event, data):
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


@app.route('/api/generate/stream', methods=['OPTIONS'])
def generate_stream_options():
    return '', 204


@app.route('/api/generate/stream', methods=['POST'])
def generate_stream():
    data    = request.json or {}
    text    = data.get('text', '').strip()
    style   = data.get('style', 'magazine')
    size    = data.get('size', 'portrait')
    persona = data.get('persona', '').strip()

    if not text:
        return jsonify({'error': '请输入文本内容'}), 400

    def event_stream():
        try:
            for event, payload in run_generation(text, style, size, persona):
                yield _sse(event, payload)
        except Exception as e:
            yield _sse('error', {'error': str(e)})

    return Response(
        stream_with_context(event_stream()),
        mimetype='text/event-stream',
        headers={'Cache-Control': 'no-cache', 'X-Accel-Buffering': 'no', 'Connection': 'keep-alive'},
    )


if __name__ == '__main__':
    print('\n🎨  Pretty Card Tool')
    print('📍  http://localhost:8080\n')
    app.run(host='0.0.0.0', port=8080, debug=False)
