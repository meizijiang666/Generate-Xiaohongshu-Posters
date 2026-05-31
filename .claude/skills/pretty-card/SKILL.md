# pretty-card

将任意文本渲染成可视化卡片 PNG，使用 shot-scraper + Playwright 完成截图。

## 触发方式

用户输入 `/pretty-card` 后跟内容描述，或直接粘贴文本并说"做成卡片"、"生成海报"。特定用来小红书卡片生成使用。

## 工具依赖

- **Write / Edit**：生成 HTML 文件
- **Bash**：调用 `shot-scraper` 截图
- CLI：`shot-scraper`（已安装，路径 `/Library/Frameworks/Python.framework/Versions/3.14/bin/shot-scraper`）

---

## 参数说明

### --style（默认 magazine）

| 值 | 风格 | 配色 |
|---|---|---|
| `magazine` | 杂志感，衬线大字，克制留白 | 米色 #ece7de · 橙 #e8682a · 深墨 #1e1812 |
| `xhs` | 小红书活泼风，圆角卡片，渐变背景 | 珊瑚红 #ff6b6b · 暖白 · 粉橙渐变 |
| `morandi` | 莫兰迪，低饱和雾感 | 灰蓝 #b8c4c8 · 灰玫 #c4a8a0 · 米白 #f0ede8 |
| `minimal` | 极简，黑白，大量留白 | 纯白 #ffffff · 纯黑 #111111 |

### --size（默认 portrait）

| 值 | 尺寸 | 用途 |
|---|---|---|
| `portrait` | 1080×1350 | 小红书竖版（默认） |
| `square` | 1080×1080 | 方版，适合 Instagram |
| `landscape` | 1920×1080 | 横版，适合公众号封面 |

---

## 执行流程

1. **解析输入**：提取主题、核心要点（3~5 条）、副标题
2. **生成 HTML**：按所选风格和尺寸，从下方模板生成完整 HTML
3. **写入文件**：保存为 `<slug>.html`（slug 用主题关键词，英文小写+连字符）
4. **截图渲染**：
   ```bash
   shot-scraper <slug>.html --width <W> --height <H> --retina --wait 2000 -o <slug>.png
   ```
5. **报告路径**：告知用户 PNG 文件的绝对路径

---

## 视觉规范（magazine 风格基准）

基于 `vibe-card.html` 沉淀的设计系统：

```
字体层级：
  大标题英文  Playfair Display 900  80~90px
  大标题中文  Noto Serif SC 900     48~56px
  小标签      Noto Sans SC 500      11~13px  letter-spacing: 3~4px
  正文        Noto Sans SC 300      15~18px  line-height: 1.8
  数字装饰    Playfair Display 900  60~80px  opacity: 0.15

布局节奏：
  外边距      72px 上下 / 88px 左右
  顶部栏      序号方块 + 横线 + 标签
  标题区      CONCEPT 徽章 → 英文大标题 → 中文标题 → 副标题行
  分割线      细线 + 菱形 + 说明文字 + 菱形 + 细线
  要点列表    序号淡色装饰 / 标题+英文子标题 / 正文 / 右侧橙竖线
  底部        左：课程信息  右：品牌角标

装饰元素：
  - 右上角两个同心虚圆（border only，极低透明度）
  - 左下角一个虚圆
  - 橙色小点、菱形、竖线作为视觉锚点
```

---

## HTML 模板

### magazine（杂志风）

```html
<!DOCTYPE html>
<html lang="zh">
<head>
<meta charset="UTF-8">
<style>
/* ===== RESET ===== */
* { margin:0; padding:0; box-sizing:border-box; }

/* ===== CANVAS ===== */
body {
  width: {{WIDTH}}px; height: {{HEIGHT}}px;
  background: #ece7de;
  font-family: 'Noto Sans SC', sans-serif;
  overflow: hidden; position: relative;
}
.card {
  width: {{WIDTH}}px; height: {{HEIGHT}}px;
  background: #ece7de;
  display: flex; flex-direction: column;
  padding: {{PAD_V}}px {{PAD_H}}px;
  position: relative;
}

/* ===== BG DECORATION ===== */
.bg-c1 {
  position:absolute; width:520px; height:520px; border-radius:50%;
  border:1.5px solid rgba(232,104,42,.12); top:-120px; right:-100px;
}
.bg-c2 {
  position:absolute; width:320px; height:320px; border-radius:50%;
  border:1px solid rgba(232,104,42,.08); top:60px; right:60px;
}
.bg-c3 {
  position:absolute; width:400px; height:400px; border-radius:50%;
  border:1px solid rgba(30,24,18,.06); bottom:-80px; left:-100px;
}

/* ===== TOP BAR ===== */
.top-bar { display:flex; align-items:center; justify-content:space-between; margin-bottom:{{GAP_TOP}}px; }
.series-num {
  width:48px; height:48px; background:#1e1812; color:#ece7de;
  display:flex; align-items:center; justify-content:center;
  font-family:'Playfair Display',serif; font-size:20px; font-weight:700;
}
.series-txt { font-size:13px; font-weight:500; color:#7a6e62; letter-spacing:3px; margin-left:14px; }
.top-line { flex:1; height:1px; background:rgba(30,24,18,.15); margin:0 28px; }
.course-lbl { font-size:12px; color:#7a6e62; letter-spacing:2.5px; }

/* ===== TITLE SECTION ===== */
.title-sec { margin-bottom:{{GAP_TITLE}}px; }
.concept-badge { display:flex; align-items:center; gap:8px; margin-bottom:20px; }
.c-dot { width:6px; height:6px; background:#e8682a; border-radius:50%; }
.c-txt { font-size:12px; font-weight:500; color:#e8682a; letter-spacing:4px; }
.title-en {
  display:block; font-family:'Playfair Display',serif;
  font-size:{{T_EN}}px; font-weight:900; color:#1e1812;
  line-height:.95; letter-spacing:-2px; margin-bottom:6px;
}
.title-zh {
  display:block; font-family:'Noto Serif SC',serif;
  font-size:{{T_ZH}}px; font-weight:900; color:#1e1812;
  line-height:1.1; letter-spacing:4px; margin-bottom:28px;
}
.accent { color:#e8682a; }
.sub-line { display:flex; align-items:center; gap:20px; }
.sub-bar { width:40px; height:3px; background:#e8682a; flex-shrink:0; }
.sub-txt { font-size:18px; font-weight:300; color:#4a4038; letter-spacing:.5px; }

/* ===== DIVIDER ===== */
.divider { display:flex; align-items:center; gap:16px; margin-bottom:{{GAP_DIV}}px; }
.div-line { flex:1; height:1px; background:rgba(30,24,18,.12); }
.div-dia { width:6px; height:6px; background:#e8682a; transform:rotate(45deg); }
.div-txt { font-size:11px; font-weight:500; color:#7a6e62; letter-spacing:3px; }

/* ===== POINTS ===== */
.points { flex:1; display:flex; flex-direction:column; }
.pt { display:flex; gap:32px; padding:{{PT_PAD}}px 0; border-bottom:1px solid rgba(30,24,18,.1); position:relative; }
.pt:first-child { border-top:1px solid rgba(30,24,18,.1); }
.pt-num {
  font-family:'Playfair Display',serif; font-size:{{PT_NUM}}px; font-weight:900;
  color:rgba(232,104,42,.15); line-height:1; width:80px; text-align:right; flex-shrink:0; margin-top:-8px;
}
.pt-body { flex:1; padding-top:4px; }
.pt-title {
  font-family:'Noto Serif SC',serif; font-size:{{PT_TITLE}}px; font-weight:700;
  color:#1e1812; letter-spacing:1px; margin-bottom:10px;
  display:flex; align-items:center; gap:12px;
}
.pt-en { font-family:'Playfair Display',serif; font-size:13px; font-style:italic; color:#e8682a; }
.pt-desc { font-size:{{PT_DESC}}px; font-weight:300; color:#5a5048; line-height:1.8; letter-spacing:.5px; }
.pt-bar { position:absolute; right:0; top:{{PT_PAD}}px; width:3px; height:32px; background:#e8682a; }

/* ===== BOTTOM ===== */
.bottom { margin-top:{{GAP_BOT}}px; display:flex; align-items:flex-end; justify-content:space-between; }
.c-name { font-family:'Noto Serif SC',serif; font-size:16px; font-weight:700; color:#1e1812; letter-spacing:2px; }
.c-sub { font-size:13px; color:#7a6e62; letter-spacing:1.5px; margin-top:6px; }
.brand { background:#1e1812; color:#ece7de; padding:10px 20px; display:flex; align-items:center; gap:8px; }
.brand-n { font-family:'Playfair Display',serif; font-size:14px; font-weight:700; letter-spacing:2px; }
.brand-sl { width:1px; height:16px; background:rgba(236,231,222,.4); }
.brand-s { font-size:11px; letter-spacing:1.5px; opacity:.7; }
.copy { font-size:11px; color:#9a8e82; letter-spacing:1px; margin-top:6px; text-align:right; }
</style>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,900;1,400&family=Noto+Serif+SC:wght@700;900&family=Noto+Sans+SC:wght@300;400;500&display=swap" rel="stylesheet">
</head>
<body>
<div class="card">
  <div class="bg-c1"></div><div class="bg-c2"></div><div class="bg-c3"></div>

  <!-- TOP BAR -->
  <div class="top-bar">
    <div style="display:flex;align-items:center">
      <div class="series-num">{{SERIES_NO}}</div>
      <div class="series-txt">{{SERIES_NAME}}</div>
    </div>
    <div class="top-line"></div>
    <div class="course-lbl">{{COURSE_LABEL}}</div>
  </div>

  <!-- TITLE -->
  <div class="title-sec">
    <div class="concept-badge"><div class="c-dot"></div><div class="c-txt">{{BADGE_TEXT}}</div></div>
    <span class="title-en">{{TITLE_EN}}</span>
    <span class="title-zh">{{TITLE_ZH}}</span>
    <div class="sub-line">
      <div class="sub-bar"></div>
      <div class="sub-txt">{{SUBTITLE}}</div>
    </div>
  </div>

  <!-- DIVIDER -->
  <div class="divider">
    <div class="div-line"></div><div class="div-dia"></div>
    <div class="div-txt">{{DIVIDER_TEXT}}</div>
    <div class="div-dia"></div><div class="div-line"></div>
  </div>

  <!-- POINTS -->
  <div class="points">
    {{POINTS_HTML}}
  </div>

  <!-- BOTTOM -->
  <div class="bottom">
    <div><div class="c-name">{{BOTTOM_TITLE}}</div><div class="c-sub">{{BOTTOM_SUB}}</div></div>
    <div>
      <div class="brand">
        <span class="brand-n">{{BRAND_NAME}}</span>
        <div class="brand-sl"></div>
        <span class="brand-s">{{BRAND_SUB}}</span>
      </div>
      <div class="copy">{{COPYRIGHT}}</div>
    </div>
  </div>
</div>
</body>
</html>
```

每个要点的 HTML 片段：
```html
<div class="pt">
  <div class="pt-num">N</div>
  <div class="pt-body">
    <div class="pt-title">中文标题 <span class="pt-en">English Subtitle</span></div>
    <div class="pt-desc">正文说明文字</div>
  </div>
  <div class="pt-bar"></div>
</div>
```

### 尺寸对应参数表（magazine 风格）

| 参数 | portrait 1080×1350 | square 1080×1080 | landscape 1920×1080 |
|---|---|---|---|
| PAD_V | 72 | 64 | 60 |
| PAD_H | 88 | 80 | 120 |
| GAP_TOP | 64 | 48 | 40 |
| GAP_TITLE | 56 | 40 | 36 |
| GAP_DIV | 52 | 36 | 32 |
| GAP_BOT | 48 | 32 | 28 |
| T_EN | 86 | 80 | 72 |
| T_ZH | 52 | 46 | 42 |
| PT_PAD | 36 | 28 | 24 |
| PT_NUM | 72 | 64 | 56 |
| PT_TITLE | 24 | 22 | 20 |
| PT_DESC | 16 | 15 | 15 |

---

### xhs（小红书活泼风）

背景改为粉橙渐变，圆角卡片，emoji 做要点 icon，字体更圆润。

```css
body { background: linear-gradient(135deg, #ffe0d6 0%, #ffd4c2 50%, #ffcab8 100%); }
.card { background: rgba(255,255,255,0.85); border-radius: 32px; margin: 40px; width: calc({{WIDTH}}px - 80px); height: calc({{HEIGHT}}px - 80px); }
/* 主色 #ff6b6b，强调色 #ff9a56，文字 #2d2d2d */
```

要点改为圆形 emoji icon + 白色卡片块：
```html
<div style="background:#fff;border-radius:16px;padding:24px 28px;margin-bottom:12px;display:flex;gap:16px;align-items:flex-start">
  <span style="font-size:28px">{{EMOJI}}</span>
  <div>
    <div style="font-weight:700;font-size:18px;color:#2d2d2d;margin-bottom:6px">{{TITLE}}</div>
    <div style="font-size:15px;color:#666;line-height:1.7">{{DESC}}</div>
  </div>
</div>
```

### morandi（莫兰迪）

```css
body { background: #f0ede8; }
/* 主色块用 #b8c4c8（灰蓝）或 #c4a8a0（灰玫）轮换 */
/* 标题用 Playfair Display italic，颜色 #4a4a4a */
/* 要点左侧用 6px 宽色块代替数字 */
```

### minimal（极简）

```css
body { background: #ffffff; }
/* 全黑白，只用字号/字重做层次 */
/* 要点无装饰线，仅靠 margin 分隔 */
/* 标题超大：font-size: 120px，line-height: 0.9 */
```

### poster（大字报）

参考风格：小红书/公众号知识博主的大字封面，强调视觉冲击力和快速传达单一信息。

配色与字体：
- 背景：`linear-gradient(135deg, #ddeeff 0%, #eef4ff 45%, #ffffff 100%)` 或纯白
- 主标题：`Noto Sans SC` 900，颜色 `#0a1628`（深海军蓝）
- 强调词/副标题：亮蓝 `#2563EB`
- 英文/代码元素：`Space Grotesk` 或 `Inter` 900
- 可加少量装饰色块：`#2563EB` 20% 透明度

排版规则：
- **主标题占满视觉重心**，字号 90~130px，行高 1.05
- 顶部左侧放类目徽章（圆角 pill，蓝色填充，白色文字，24px 字号）
- 副标题或说明文字不超过 2 行，字号 30~40px，颜色 `#64748B`
- 底部装饰：一条 60px 宽 6px 高的蓝色线段，或几何点阵
- 允许右下角放 3D 玻璃图形或几何装饰（纯 CSS，不引入外部图）
- 总文字量控制在 30~50 字，让标题呼吸

```html
<!-- poster 卡片骨架示例 -->
<!DOCTYPE html>
<html lang="zh">
<head>
<meta charset="UTF-8">
<style>
* { margin:0; padding:0; box-sizing:border-box; }
body {
  width: {{WIDTH}}px; height: {{HEIGHT}}px;
  background: linear-gradient(135deg,#ddeeff 0%,#eef4ff 45%,#ffffff 100%);
  font-family: 'Noto Sans SC','Inter',sans-serif;
  overflow: hidden;
}
.card {
  width: {{WIDTH}}px; height: {{HEIGHT}}px;
  padding: 90px 100px;
  display: flex; flex-direction: column; justify-content: space-between;
  position: relative;
}
/* 右上角几何装饰 */
.deco {
  position: absolute; top: -60px; right: -60px;
  width: 340px; height: 340px; border-radius: 50%;
  background: linear-gradient(135deg,rgba(37,99,235,.12),rgba(37,99,235,.04));
}
.deco2 {
  position: absolute; top: 40px; right: 40px;
  width: 180px; height: 180px; border-radius: 50%;
  border: 2px solid rgba(37,99,235,.15);
}
/* 类目徽章 */
.badge {
  display: inline-flex; align-items: center;
  background: #2563EB; color: #fff;
  padding: 10px 28px; border-radius: 100px;
  font-size: 26px; font-weight: 600; letter-spacing: 2px;
  width: fit-content;
}
/* 主标题 */
.title {
  font-size: {{T_POSTER}}px; font-weight: 900;
  color: #0a1628; line-height: 1.05;
  letter-spacing: -1px; margin: 50px 0 30px;
}
.title .hl { color: #2563EB; }  /* 高亮词 */
/* 副标题 */
.sub {
  font-size: 36px; font-weight: 400;
  color: #64748B; line-height: 1.5; max-width: 80%;
}
/* 底部 */
.bottom { display: flex; align-items: flex-end; justify-content: space-between; }
.accent-bar { width: 80px; height: 7px; background: #2563EB; border-radius: 4px; }
.author { font-size: 24px; color: #94a3b8; font-weight: 500; }
</style>
<link href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;700;900&family=Space+Grotesk:wght@700;900&display=swap" rel="stylesheet">
</head>
<body>
<div class="card">
  <div class="deco"></div><div class="deco2"></div>
  <div>
    <div class="badge">{{BADGE}}</div>
    <div class="title">{{TITLE_LINE1}}<br><span class="hl">{{TITLE_HL}}</span>{{TITLE_LINE2}}</div>
    <div class="sub">{{SUBTITLE}}</div>
  </div>
  <div class="bottom">
    <div class="accent-bar"></div>
    <div class="author">{{AUTHOR}}</div>
  </div>
</div>
</body>
</html>
```

poster 尺寸参数表：

| 参数 | portrait 1080×1350 | square 1080×1080 | landscape 1920×1080 |
|---|---|---|---|
| T_POSTER | 110 | 100 | 90 |
| PAD_V | 90 | 80 | 70 |
| PAD_H | 100 | 90 | 130 |

---

## 输出命名规则

- HTML：`<slug>.html`（如 `what-is-vibe-coding.html`）
- PNG：`<slug>.png`
- 保存在当前工作目录（项目根目录）

## 完成后必须输出

1. PNG 文件绝对路径
2. 渲染尺寸（实际像素 = 声明尺寸 × 2，因为 `--retina`）
3. 使用的风格和尺寸
