# 内容数据与 AI 翻译

## 文件布局

```text
content/books/<bookId>/
  book.json
  chapters/
    <chapterId>.json
```

使用 UTF-8 JSON。以下为结构示例，书名、底本和段落均为占位内容。

### `book.json`

```json
{
  "id": "example-book",
  "title": "示例书名",
  "author": "示例作者",
  "era": "示例时代",
  "summary": "简要介绍这本书。",
  "order": 1,
  "source": {
    "citation": "底本版本、出处或馆藏信息",
    "url": "https://example.com/source"
  }
}
```

必填：`id`、`title`、`summary`、`order`、`source.citation`。`author`、`era`、`source.url` 可省略，来源 URL 如提供应为 `http` 或 `https`。

- `source` 用于内容校验和维护。`source.transcription` 可用 `{ "label": "转录名称", "url": "https://example.com/text" }` 链接电子转录；`source.note` 可说明取文、版本或校勘情况。
- 有分部的书籍可写 `parts`，按展示顺序列出 `{ id, title, source }`。分部可设 `expectedChapters` 检查篇数、设 `originalSha256` 检查正文。设置分部后，每章都须填写有效的 `partId`，章的 `order` 须遵循分部顺序。

### `chapters/<chapterId>.json`

```json
{
  "id": "example-chapter",
  "title": "示例章节",
  "order": 1,
  "paragraphs": [
    { "id": "p001", "original": "原文甲。", "translation": "第一段的示例译文。", "annotations": [{ "quote": "原文甲", "explanation": "关键字词的简明解释。" }] },
    { "id": "p002", "original": "原文乙。", "translation": null }
  ]
}
```

章节必填 `id`、`title`、`order` 和 `paragraphs`。章节所属书籍由目录确定。可用 `source` 记录本章来源，`locator` 标卷次，`reference` 标对读入口（`{ label, url }`）；遗篇须同时设置 `supplement: true` 和本章 `source`。`figures` 可记录原转录附图，每项包含 `caption` 和至少一个 `{ label, url }` 链接。

章首介绍和章末总结分别保存为可选的 `introduction`、`summary` 文本。可选的 `sections` 保存编辑拟写的小节标题，每项为 `{ "startParagraphId": "p001", "title": "小节标题" }`。小节从指定段落开始，到下一个小节或篇末为止；首个小节之前的段落照常显示。起始 ID 必须属于本章，并按原文次序排列且不得重复。小节不改变底本分段，也不占用底本段落的 `heading`。

`paragraphs` 为至少含一项的数组，按原文顺序保存；段落可用 `heading` 保留原转录的小节标题。`translation` 为非空文本或 `null`，`null` 表示待翻译；可选 `modernExplanation` 保存单独显示的通俗说明；可选 `annotations` 数组按原文出现顺序保存 `{ quote, explanation }`，其中 `quote` 须是原文中的连续词句，`explanation` 是悬停或点击时显示的解释。多个连续的字组成一个 `quote` 时会作为整体高亮。没有 `annotations` 的段落仍能阅读和展开译文。

## 校验与更新规则

- ID 使用小写字母、数字与单个连字符分词（`^[a-z0-9]+(?:-[a-z0-9]+)*$`）。书籍 ID 与目录名一致，在书库内唯一；章节 ID 与文件名去掉 `.json` 后一致，在本书内唯一；段落 ID 在本章内唯一。发布后保持 ID 稳定，调整展示顺序不重命名 ID。
- `order` 为正整数，书籍排序值在书库内唯一，章节排序值在本书内唯一。页面按 `order` 升序展示，段落按数组顺序展示。
- 必填文本去除首尾空白后不得为空。原文和译文按纯文本渲染；校验时不得自动改写底本文字。发现格式、字段类型、重复 ID 或排序冲突时，报告文件路径与问题字段并终止构建。
- 注释词句须能在对应段落的底本文字中找到。新增导读、译文、通俗说明或注释不会改变底本指纹。
- `npm run content:check` 检查全部内容。分部的 `originalSha256` 是其章节按 `order` 排序后，`[章节 ID, 篇名, [[段落 ID, 小节标题或 null, 原文], ...]]` 数组的 UTF-8 紧凑 JSON SHA-256。它覆盖篇名、原文、分段与顺序，译文回填不影响此值。有据修改原文时，正文、版本说明和指纹应一起审阅。

## 首批收录

《黄帝内经》按《素问》《灵枢》各 81 篇收录，正文共 2,296 段。保留固定电子转录的篇名、繁体及异体字、标点、分段与小节标题；排除序跋、目录及转录中标记的注、疏、校语。《九宫八风》保留图题和原图链接。《素问》第 72、73 篇标为「遗篇」。见 [版本、抽校范围与复现](neijing-sources.md)。

构建时从章节 JSON 生成简体显示文本：用 OpenCC 转换用字，并整理少量明确的异体字；无法确定对应字形的生僻字保留。原文模式逐字读取原始字段，译文仍通过 `translation` 单独回填。

## AI 翻译与回填

1. **准备底本**：记录可追溯的来源，录入章节原文、确定分段与稳定 ID，未译段落的 `translation` 填 `null`。
2. **发起翻译**：向 AI 提供书名、章名、所需上下文和本次待译的 `{ id, original }` 列表。要求输出 JSON 数组 `[{ "id": "p001", "translation": "现代中文译文" }]`，每个目标 ID 恰好返回一次。译文忠实于原文，同书术语尽量一致，不确定的含义应保留其不确定性，不补写原文未表达的信息。
3. **校验回填**：校验返回 JSON、ID 集合和译文文本。遇到缺失、重复或额外 ID，以及空译文时，整批不写入。校验通过后按 ID 更新目标段落的 `translation`，需要时另填 `modernExplanation` 和 `annotations`。整篇翻译时，可另填章级的 `introduction`、`sections`、`summary`。保留底本字段和段落顺序；默认只补译 `null`，明确要求重译时才覆盖指定的已有译文。
4. **发布**：用 Git diff 核对改动范围和段落对齐，提交 JSON。静态构建可发布未译完的章节，从已提交的内容读取译文，不调用 AI。AI 工具与模型可按翻译任务选择，无需接入站点运行时或部署工作流。
