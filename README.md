# 中医古籍翻译

中医古籍的原文与现代中文译文阅读站。读者从书库进入某本书的章节目录，再按段对照阅读原文和译文。译文由 AI 在发布前生成，站点从仓库中的本地内容文件构建，发布到 GitHub Pages。

已收录《黄帝内经》传世原文：《素问》《灵枢》各 81 篇，共 162 篇、2,296 段。《素问》第 72《刺法论》、第 73《本病论》标为遗篇。书库、分部目录和逐段阅读页均已接入；译文目前显示「待翻译」。

页面右上角可切换「简体中文」和「原文」。全书默认显示简体古文，浏览器记住选择。

## 本地开发

使用 Node.js 24.15.0+（GitHub Actions 使用 Node.js 24 LTS；其他支持版本见 `package.json`）。npm 自动读取项目的 `.npmrc`，从腾讯云镜像安装依赖。

```sh
npm ci
npm run dev
```

默认访问 <http://localhost:3000/>。

## 校验与静态发布

```sh
npm run content:check
npm run typecheck
NUXT_APP_BASE_URL=/tcm-classics-translation/ npm run generate
```

静态文件输出到 `.output/public/`，包含首页、目录和每篇的独立 HTML。根路径托管可直接运行 `npm run generate`；GitHub Pages 项目站点的前缀由 `.github/workflows/deploy.yml` 根据 Pages 配置取得。

工作流在推送 `main` 或手动触发后构建并发布。发布前需要关联 GitHub 远端，并将仓库的 **Settings → Pages → Build and deployment → Source** 设为 **GitHub Actions**。

## 开发文档

| 文档 | 用途 |
| --- | --- |
| [AGENTS.md](AGENTS.md) | AI 开发入口、工作边界与改动验收规则 |
| [产品与 UI](docs/product.md) | 三个页面的路由、布局、交互与验收条件 |
| [技术设计与实施](docs/architecture.md) | 技术选型、静态构建、GitHub Pages 部署与开发顺序 |
| [内容与 AI 翻译](docs/content.md) | JSON 数据契约、内容校验与译文回填流程 |
| [《黄帝内经》版本与校核](docs/neijing-sources.md) | 底本来源、固定转录复核命令和异文例证 |
| [ui-design/](ui-design/) | 三个页面的独立 HTML UI 原型 |
