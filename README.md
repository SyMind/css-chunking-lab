# Rspack CSS 分包实验

同一个应用，同样的两次动态导入，只切换 `CssChunkingPlugin`。从 CSS 文件里的规则顺序出发，看看浏览器留下了哪些样式表，最终把价格渲染成什么颜色。

[阅读第一篇《为什么 CSS 需要单独的分包算法？》](docs/part-01.md) · [交互文档](docs/index.html) · [完整示例](examples/rspack) · [原始 CSS 产物](results/css) · [Chrome 实测记录](results/rspack-results.json)

交互文档是独立的 HTML 文件。下载或克隆仓库后，用浏览器打开 `docs/index.html`，无需安装依赖。第 3 节可以交换公共包的位置，第 4 节可以切换访问路径，对比插件开关前后的样式表和价格。

## 只切换一个插件

[构建配置](examples/rspack/rspack.config.cjs) 使用 Rspack 2.3.7 的原生 CSS 和生产模式，关闭压缩。`off` 和 `on` 都保留默认 SplitChunks。两个页面的输入分别为 [A](examples/rspack/a.js) 的 `base → sale → theme` 和 [B](examples/rspack/b.js) 的 `base → member → theme`。

| 实测项 | [关闭插件 · off](results/css/off) | [开启插件 · on](results/css/on) |
| --- | --- | --- |
| 全部 CSS 文件 | 2 份，共 147 B | 4 份，共 100 B |
| 直达 A | `a.css`，72 B | `254.css → 216.css → 52.css`，72 B |
| A → B 追加 | `b.css`，75 B | `873.css`，28 B |
| 进入 B 的贵宾价，预期蓝色 | 蓝 ✓ | 橙 ✗ |
| 返回 A 的普通价，预期绿色 | 红 ✗ | 绿 ✓ |

**关闭插件**时，[a.css](results/css/off/a.css) 和 [b.css](results/css/off/b.css) 各带一份基础和主题。回到 A 时，b.css 里的基础红仍排在促销绿之后。

**开启插件**后，基础和主题各自只生成一份。返回 A 的普通价恢复了绿色。但从 A 切到 B 时，新加载的 [会员橙](results/css/on/873.css) 排在已加载的 [主题蓝](results/css/on/52.css) 后面，覆盖了贵宾价。

这里的字节数取自未压缩的 CSS 文件。浏览器测试在同一个文档内依次触发动态导入，记录每一步的 `<link>` 顺序和两行价格的 `getComputedStyle` 结果。

## 两个补充实验

- [strict](results/css/strict) 开启 `CssChunkingPlugin({ strict: true })`。本例的文件、顺序和颜色与 `on` 相同。
- [common](results/css/common) 关闭插件，手动配置 SplitChunks 强制抽取两页共用的 CSS。共 3 份、100 B。[common.css](results/css/common/common.css) 把基础和主题放进同一文件，促销规则无法插到它们之间，直达 A 的贵宾价就已经变绿。

## 本地复现

准备 Node.js 22 或更高版本、npm 和 Google Chrome。在仓库根目录运行以下命令。

```sh
npm ci --ignore-scripts
npm run reproduce
```

1. [构建与采集脚本](scripts/rspack-test.cjs) 构建四组产物，在 Chrome 分别走 A → B → A 和 B → A → B，写入 [results](results)。
2. [文档生成脚本](docs/source/build.mjs) 把正文和实测数据嵌入交互文档。
3. `npm test` 校验 CSS 快照、24 步浏览器记录及三种屏幕宽度下的交互回放。

想亲手操作真实构建产物，可以分别打开 `out/off/index.html` 和 `out/on/index.html`，点击 B 再点 A。地址末尾加 `#b` 后刷新可从 B 开始。页面底部会列出当前文档中的样式表顺序。
