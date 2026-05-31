# CLAUDE.md · Pretty Card 项目上下文

> 这个文件帮助 Claude 在未来的对话中快速理解项目背景、已有决策和迭代方向。

---

## 项目是什么

**Pretty Card** 是一个本地 AI 可视化卡片生成工具，核心流程：

```
用户输入文字 → Claude 设计排版 → 生成 HTML → shot-scraper 截图 → 输出 PNG
```

目标用户：内容创作者（主要发小红书），希望把知识/笔记/概念快速做成好看的卡片图。

---

## 技术架构

### 整体结构

```
用户界面（网页 or 插件弹窗）
        ↓ HTTP POST /api/generate
Flask 后端服务（tool/server.py, localhost:8080）
        ↓ subprocess stdin pipe
claude --print（本地 Claude Code CLI，复用现有认证）
        ↓ HTML 文本输出
shot-scraper（Playwright 无头浏览器）
        ↓ base64 PNG
用户界面展示 + 下载
```

### 关键技术决策

1. **用 `claude --print` 而非 Anthropic SDK**：用户通过 Claude.ai 账号登录，没有独立 ANTHROPIC_API_KEY。`claude --print` 复用 Claude Code 的 OAuth 认证，零配置。

2. **prompt 通过 stdin 传入，不作为命令行参数**：`claude -p "超长prompt"` 作为参数时会失败（格式问题），改为 `subprocess.run([claude, '--print'], input=prompt)` 稳定可靠。

3. **prompt 中明确禁止工具调用**：Claude Code 会把"生成 HTML"理解为需要调用 Write 工具，触发权限拦截，输出权限消息而不是 HTML。必须在 prompt 开头注明「禁止调用任何工具，直接输出 HTML 文本」。

4. **输出校验防止灰图**：如果 Claude 返回的不是 `<!DOCTYPE html>` 开头的内容，服务器直接报错，不把无效内容喂给 shot-scraper。

5. **Chrome 插件 = 薄 UI 层**：插件本身不包含任何 AI 逻辑，仅作为浏览器弹窗调用 localhost:8080 的 REST API。这样架构最简单，所有逻辑维护在 server.py 里。

---

## 文件清单

| 文件 | 说明 |
|------|------|
| `tool/server.py` | Flask 后端，/api/generate 端点，调用 claude + shot-scraper |
| `tool/index.html` | 网页版界面（Bento Grid 深色主题） |
| `extension/manifest.json` | Chrome 插件 Manifest V3 配置 |
| `extension/popup.html` | 插件弹窗界面（紧凑版，含所有 CSS/JS） |
| `extension/background.js` | Service Worker（最小化，MV3 必须） |
| `extension/icons/` | 插件图标（16/48/128px，用 shot-scraper 生成）|
| `.claude/skills/pretty-card/SKILL.md` | AI 卡片设计规范（风格模板、视觉系统、参数说明） |
| `README.md` | 用户使用说明 |

---

## 设计系统（卡片视觉规范）

详见 `.claude/skills/pretty-card/SKILL.md`，摘要如下：

**四种风格：**
- `magazine`：米色 #ece7de · 橙 #e8682a · 深墨 #1e1812，衬线大字，杂志感
- `xhs`：珊瑚红 #ff6b6b · 粉橙渐变，圆角卡片，emoji icon
- `morandi`：灰蓝 #b8c4c8 · 灰玫 #c4a8a0 · 米白 #f0ede8，低饱和
- `minimal`：纯白纯黑，大量留白，超大字号

**三种尺寸：**
- `portrait` 1080×1350（默认，小红书竖版）
- `square` 1080×1080（方版）
- `landscape` 1920×1080（横版）

**字体栈：**
- 英文大标题：Playfair Display 900
- 中文大标题：Noto Serif SC 900
- 正文：Noto Sans SC 300
- 均通过 Google Fonts CDN 加载

---

## 已知问题 & 修复历史

| 问题 | 根因 | 修复方式 |
|------|------|----------|
| 生成灰色图片 | Claude 尝试调 Write 工具，权限消息被渲染成图 | prompt 开头强制声明"禁止工具调用" + 输出格式校验 |
| 错误信息塞满布局 | `claude -p "超长prompt"` 失败，完整 prompt 出现在 stderr | 改用 stdin 管道；JS 层截断错误到 80 字符 |
| API Key 不存在 | 用户用 claude.ai 账号，无独立 key | 改用 `claude --print` CLI，复用现有认证 |
| CORS 跨域 | 插件的 `chrome-extension://` 来源被 Flask 拒绝 | `after_request` 钩子，检测 origin 后动态添加 CORS 头 |

---

## 下一步迭代方向（待做）

- [ ] **右键菜单**：在浏览器任意页面选中文字 → 右键 → 「用 Pretty Card 生成」，自动填入插件
- [ ] **流式进度**：生成期间实时显示进度（Claude 思考中 / 渲染中）
- [ ] **历史记录**：保存最近 N 张卡片，可重新下载
- [ ] **自定义风格**：允许用户在 SKILL.md 里添加新风格后，界面自动出现新选项
- [ ] **批量模式**：一次输入多个主题，批量生成
- [ ] **网页内容抓取**：直接输入 URL，自动提取正文生成卡片

---

## 运行方式

```bash
# 启动后端（每次使用前）
python3 /Users/abby-jiang/小红书海报生成/tool/server.py

# 网页版访问
open http://localhost:8080

# 插件版：chrome://extensions → 加载 extension/ 文件夹
```

---

## 依赖版本

| 依赖 | 版本 | 用途 |
|------|------|------|
| Python | 3.14.x | 运行环境 |
| Flask | 3.1.3 | HTTP 服务 |
| shot-scraper | 1.9.1 | HTML → PNG 渲染 |
| Playwright | 1.60.0（shot-scraper 依赖）| 无头浏览器 |
| Claude Code CLI | 2.1.116 | 调用 AI 模型 |
| Chrome | 114+（推荐最新）| 运行插件 |
