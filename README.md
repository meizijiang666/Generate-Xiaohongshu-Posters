# Pretty Card · 可视化卡片生成器

输入任意文字，AI 自动提炼要点、设计排版，生成可直接发小红书的卡片 PNG。

---

## 项目结构

```
小红书海报生成/
├── tool/
│   ├── server.py          # 本地后端服务（Flask）
│   └── index.html         # 网页版界面
├── extension/
│   ├── manifest.json      # Chrome 插件配置
│   ├── popup.html         # 插件弹窗界面
│   ├── background.js      # Service Worker（最小化）
│   └── icons/             # 插件图标
└── .claude/
    └── skills/pretty-card/SKILL.md   # AI 卡片设计规范
```

---

## 使用前提

确保已安装（首次配置时已完成）：

```bash
pip3 install shot-scraper flask anthropic
shot-scraper install   # 安装 Chromium 无头浏览器
```

---

## 方式一：网页版

**第一步：启动服务器**

```bash
cd /Users/abby-jiang/小红书海报生成
python3 tool/server.py
```

终端显示 `http://localhost:8080` 即启动成功。

**第二步：打开浏览器**

访问 [http://localhost:8080](http://localhost:8080)

**第三步：生成卡片**

1. 在左侧文本框输入主题或粘贴内容
2. 选择风格（杂志风 / 小红书 / 莫兰迪 / 极简）
3. 选择尺寸和张数
4. 点击「生成卡片」（约 30–60 秒）
5. 结果图片出现后，点击下载

---

## 方式二：Chrome 插件

### 安装步骤（只需做一次）

**1. 启动本地服务器**（每次使用前都要先启动）

```bash
python3 /Users/abby-jiang/小红书海报生成/tool/server.py
```

**2. 打开 Chrome 扩展管理页**

在地址栏输入：
```
chrome://extensions
```

**3. 开启「开发者模式」**

页面右上角有一个开关，打开「开发者模式」。

**4. 加载插件**

点击「加载已解压的扩展程序」→ 选择文件夹：
```
/Users/abby-jiang/小红书海报生成/extension
```

**5. 完成！**

浏览器右上角工具栏会出现橙色的 **PC** 图标，点击即可使用。

> 提示：如果图标没有显示，点击工具栏右侧的「拼图」图标，找到 Pretty Card，点击「固定」。

---

### 每次使用流程

```
① 启动服务器：python3 tool/server.py
② 点击浏览器右上角的 PC 图标
③ 输入主题 → 选风格 → 点「生成卡片」
④ 下载 PNG 或直接复制图片
```

---

## 支持的风格

| 风格 | 特点 | 适合场景 |
|------|------|----------|
| 杂志风 | 米色背景、衬线大字、橙色点缀 | 知识干货、课程笔记 |
| 小红书 | 粉橙渐变、圆角卡片、活泼 emoji | 日常分享、生活记录 |
| 莫兰迪 | 低饱和雾感、灰蓝灰玫色调 | 读书笔记、美学内容 |
| 极简 | 纯白黑白、大量留白 | 金句摘录、品牌内容 |

## 支持的尺寸

| 尺寸 | 像素 | 用途 |
|------|------|------|
| 竖版（默认）| 1080×1350 | 小红书、朋友圈 |
| 方版 | 1080×1080 | Instagram、微博 |
| 横版 | 1920×1080 | 公众号封面、PPT |

> 实际输出为 2× Retina 分辨率，文字和图形都非常清晰。

---

## 停止服务器

```bash
# 方法一：在运行的终端按 Ctrl+C
# 方法二：
pkill -f "python3 tool/server.py"
```

---

## 常见问题

**Q：生成卡片很慢？**
正常，Claude 思考约 15–30 秒，shot-scraper 渲染约 5–10 秒，总共 30–60 秒属于正常范围。

**Q：插件显示「未检测到服务器」？**
先运行 `python3 tool/server.py`，再点击插件里的「重新检测」按钮。

**Q：生成出来是灰色图片？**
这是 Claude 请求了权限导致的旧 bug，已修复（版本 ≥ 1.0.0）。如果还遇到，重启服务器再试。

**Q：想修改卡片设计规范？**
编辑 `.claude/skills/pretty-card/SKILL.md`，里面有完整的设计系统文档。
