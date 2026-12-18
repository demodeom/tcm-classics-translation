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

### `chapters/<chapterId>.json`

```json
{
  "id": "example-chapter",
  "title": "示例章节",
  "order": 1,
  "paragraphs": [
    { "id": "p001", "original": "原文甲。", "translation": "第一段的示例译文。" },
    { "id": "p002", "original": "原文乙。", "translation": null }
  ]
}
```

所有字段必填。章节所属书籍由目录确定，底本来源继承所属书籍。`paragraphs` 为至少含一项的数组，按原文顺序保存；`translation` 为非空文本或 `null`，`null` 表示待翻译。书籍可暂时没有章节；没有章节文件时，可省略 `chapters/` 目录。

## 校验与更新规则

- ID 使用小写字母、数字与单个连字符分词（`^[a-z0-9]+(?:-[a-z0-9]+)*$`）。书籍 ID 与目录名一致，在书库内唯一；章节 ID 与文件名去掉 `.json` 后一致，在本书内唯一；段落 ID 在本章内唯一。发布后保持 ID 稳定，调整展示顺序不重命名 ID。
- `order` 为正整数，书籍排序值在书库内唯一，章节排序值在本书内唯一。页面按 `order` 升序展示，段落按数组顺序展示。
- 必填文本去除首尾空白后不得为空。原文和译文按纯文本渲染；校验时不得自动改写底本文字。发现格式、字段类型、重复 ID 或排序冲突时，报告文件路径与问题字段并终止构建。

## AI 翻译与回填

1. **准备底本**：记录可追溯的来源，录入章节原文、确定分段与稳定 ID，未译段落的 `translation` 填 `null`。
2. **发起翻译**：向 AI 提供书名、章名、所需上下文和本次待译的 `{ id, original }` 列表。要求输出 JSON 数组 `[{ "id": "p001", "translation": "现代中文译文" }]`，每个目标 ID 恰好返回一次。译文忠实于原文，同书术语尽量一致，不确定的含义应保留其不确定性，不补写原文未表达的信息。
3. **校验回填**：校验返回 JSON、ID 集合和译文文本。遇到缺失、重复或额外 ID，以及空译文时，整批不写入。校验通过后按 ID 更新目标段落的 `translation`，保留其他字段和段落顺序；默认只补译 `null`，明确要求重译时才覆盖指定的已有译文。
4. **发布**：用 Git diff 核对改动范围和段落对齐，提交 JSON。静态构建可发布未译完的章节，从已提交的内容读取译文，不调用 AI。AI 工具与模型可按翻译任务选择，无需接入站点运行时或部署工作流。
