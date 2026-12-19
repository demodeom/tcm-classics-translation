# 《黄帝内经》逐篇翻译任务

## 目标

把 `content/books/huangdi-neijing/chapters/` 下的 162 篇正文按篇序逐篇译为现代简体中文，每篇完成后在 [翻译进度](translation-progress.md) 中标记，直到全部完成。

- 篇序：先《素问》`suwen-01`～`suwen-81`，再《灵枢》`lingshu-01`～`lingshu-81`，以章节 JSON 的 `order` 为准。
- 现状：`suwen-01` 已完成；其余 161 篇、2280 段待译。
- 翻译依据：[古文翻译技能](../.opencode/skills/classical-chinese-translation/SKILL.md)、[内容与 AI 翻译](content.md) 和 [项目开发指南](../AGENTS.md)。

## 每篇的交付内容

1. 章级 `introduction`：交代本篇主题、行文脉络和阅读重点。
2. 章级 `sections`：`{ "startParagraphId", "title" }`，按底本段序排列，标题概括所辖段落。
3. 章级 `summary`：概括中心议题、论述脉络和段落关联。
4. 每个段落的 `translation`：只写整段译文。
5. 每个段落的 `modernExplanation`：只写通俗说明，例子只能放在这里。
6. 每个段落的 `annotations`：`{ quote, explanation }`，按原文出现顺序，`quote` 必须是该段 `original` 中连续且字形、标点完全一致的文字。

## 不可改动的底本内容

- 章节 `id`、`title`、`order`、`partId`、`locator`、`reference`。
- 段落 `id`、`original`、`heading`（如有）、顺序与分段。
- 不修改标题格式相关代码（`shared/utils/chapter-title.ts` 及页面）。

回填时用临时脚本读取 JSON、只写入译文相关字段，避免重抄原文。`npm run content:check` 会通过分部的 `originalSha256` 检查底本是否被改动。

## 每篇的验收流程

1. 结构自检：段落数、ID 顺序、`sections` 起始段落顺序与归属、注释 `quote` 能在对应 `original` 中找到、段内按出现顺序且不重复。
2. 内容自检：逐段对照原文，确认无漏译、误译，译文与通俗说明未混写，中医概念按古籍语境解释。
3. `npm run content:check` 通过。
4. 在 [翻译进度](translation-progress.md) 把该篇从 `[ ]` 改为 `[x]`，并更新统计。
5. 阶段性（如每 10 篇或每卷）执行 `npm run typecheck` 与静态构建，并抽查静态页面。

## 标记约定

- `[ ]`：待译。
- `[x]`：该篇所有段落均有非空 `translation`，且 `introduction`、`summary`、`sections` 已填写并通过验收。
- 进度文件只记录状态，不写入章节 JSON，避免污染内容数据。
- 翻译过程不执行 `git commit`，除非另有要求。
