# 技术设计与实施

## 技术选型

| 层面 | 方案 |
| --- | --- |
| 应用 | Vue 3 + Nuxt + TypeScript；使用 Nuxt 文件路由与静态预渲染 |
| 样式 | 普通 CSS、共享 CSS 变量与 Vue 组件样式，复用 `ui-design/` 中的视觉规则 |
| Node.js | 使用 Node.js 22.22.3+、24.15.0+ 或 26.0.0+，满足当前 Nuxt 版本要求；本地开发与 GitHub Actions 使用同一主版本 |
| npm registry | 项目级 `.npmrc` 指定腾讯云 npm 镜像 `https://mirrors.cloud.tencent.com/npm/`；提交 npm lockfile，安装时使用 `npm ci` |
| 数据 | 本地 UTF-8 JSON，每书一个元数据文件，每章一个内容文件；结构见[内容与 AI 翻译](content.md) |
| 发布 | GitHub Actions 执行校验和静态构建，将 `.output/public/` 部署到 GitHub Pages |

Nuxt 静态生成会为书库、目录和章节输出可直接访问的 HTML。JSON 便于 AI 按段更新，也便于在 Git 中审阅原文和译文差异。构建时从本地内容读取数据，部署后只需要静态文件托管。

## 预期目录

```text
app/
  assets/css/                       # 公共样式与设计变量
  components/                       # 页面共享组件
    ChapterParagraphs.vue           # 原文、词句注释和响应式译注栏
  pages/
    index.vue                       # 书库首页
    books/[bookId]/chapters/
      index.vue                     # 章节列表
      [chapterId].vue               # 章节详情
content/books/                      # 书籍与章节 JSON
scripts/                            # 内容校验及后续的译文回填工具
nuxt.config.ts
.github/workflows/deploy.yml
```

## 数据读取与静态发布

1. 构建前完整校验内容。文件扫描、校验、路由枚举使用同一套内容契约，避免页面数据和预渲染清单出现差异。文件系统读取只在构建或 Nuxt 服务端预渲染阶段执行；页面通过 Nuxt 数据机制使用随静态站发布的页面数据。首页只读取展示所需的书籍字段，目录只向页面提供章节元信息，详情使用当前章节的正文、篇章导读、可选的词句注释与分段译文，以及相邻章节链接。
2. 从同一内容目录显式枚举 `/`、每本书的目录路由和每个章节的详情路由，交给 Nuxt 预渲染。新增有效 JSON 后，重新构建即可生成对应页面，不需要手工维护路由清单。内容校验或任一页面预渲染失败时终止发布。
3. 项目站点构建时将 `app.baseURL` 设置为 `/<仓库名>/`，例如 `/tcm-classics-translation/`；本地根路径开发使用 `/`。使用 `NuxtLink` 和由 Nuxt 处理的资源路径，避免手工拼接仓库前缀或将静态资源硬编码成域名根路径。
4. GitHub Pages 的发布源设置为 GitHub Actions。部署流程按锁文件安装依赖、执行内容校验与类型检查，再运行 `nuxt generate`。以 `.output/public/` 作为 Pages artifact，并用 GitHub Pages 官方 Actions 部署；工作流配置 `pages: write` 与 `id-token: write` 所需权限。普通分支校验可运行同一套构建，无需执行部署。

## 实施顺序与发布验收

1. 初始化 Nuxt 和 TypeScript，落地 JSON 读取、校验与路由枚举。以明确标记的示例内容跑通开发流程，正式上站前换成有底本来源的内容。
2. 根据[产品与 UI](product.md)实现三页与导航，验证空书库、空目录、部分译文及首末章导航。
3. 接入静态构建工作流。检查首页、每本书的目录和每章详情均有独立的 HTML 文件。使用带仓库前缀的 URL 验证详情直达、刷新、返回目录、前后章导航和资源加载。检查原文和已译内容已写入预渲染 HTML，且不存在的路径返回 404。
