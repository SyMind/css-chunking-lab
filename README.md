# CSS Chunking Lab

从促销页进入会员页，再回到促销页，价格为什么会变红？刷新后为什么又正常了？

[阅读《为什么 CSS 需要单独的分包算法？》](docs/part-01.md) · [下载交互版](docs/index.html?raw=1) · [查看实验结果](results/)

交互版是单个 HTML 文件。从 GitHub 下载后直接用浏览器打开，无需启动服务。可以交换公共样式表的位置，也可以回放不同的访问路径，观察浏览器怎样计算两行价格的颜色。

## 三个实验

| 问题 | 实验 | 记录 |
| --- | --- | --- |
| 同一个基础样式出现两次，为什么会影响返回后的页面？ | [Next.js App Router 的两行价格](examples/prices/app/) | [三种配置、双向导航](results/next-results.json) |
| 抽出公共样式之后，页面为什么仍会排错？ | [Rspack 双入口的三种分包配置](scripts/rspack-test.cjs) | [每个入口的文件顺序和颜色](results/rspack-results.json) |
| 服务端组件参与渲染时，站内跳转会创建新文档吗？ | [两个页面使用同名全局类](examples/navigation/app/) | [Link 与整页加载对照](results/navigation-results.json) |

第一个实验里，页面 A 的普通价应为绿色，页面 B 的普通价应为橙色。两页的贵宾价都应为蓝色。下面是一次 A → B → A 的实际计算结果，每格依次列出普通价和贵宾价。

| Next.js + webpack | 直达 A | 进入 B | 返回 A |
| --- | --- | --- | --- |
| 关闭 CSS 分包优化 | 绿 / 蓝 | 橙 / 蓝 | **红** / 蓝 |
| 默认配置 | 绿 / 蓝 | 橙 / **橙** | 绿 / 蓝 |
| strict | 绿 / 蓝 | 橙 / **橙** | 绿 / 蓝 |

关闭优化时，B 带来的第二份基础样式覆盖了 A 的促销色。开启优化后，两页共享同一份基础样式，但 B 新增的会员样式排在了已有的贵宾主题后面。只检查每个页面首次打开的截图会漏掉这两类问题。

## 在本地复现

使用 Node.js 22、npm 和本机安装的 Google Chrome。依赖版本由锁文件固定。浏览器测试使用 Playwright Core 驱动 Chrome。

```sh
npm ci --ignore-scripts
npm run reproduce
```

完整流程会依次构建 Next.js 和 Rspack 示例，覆盖 `results/` 中的三份 JSON，重新生成交互版，再检查计算颜色、文件顺序和导航请求。Next.js 测试在本机回环地址启动临时服务，默认端口为 39643，可用环境变量 `LAB_PORT` 更改。

| 操作 | 命令 |
| --- | --- |
| 只核对仓库中已有的实验数据，无需安装依赖 | `node scripts/verify.cjs` |
| 重新运行 Next.js 生产构建与导航测试 | `npm run lab:next` |
| 重新运行 Rspack 双入口测试 | `npm run lab:rspack` |
| 根据 Markdown、交互组件和实验记录生成 HTML | `npm run docs` |
| 核对结果并在三种视口宽度下测试交互版 | `npm test` |

## 怎样读结果

- `steps` 按访问顺序记录页面。`colors` 是浏览器计算出的文字颜色。Next.js 的 `css` 按文档顺序分组，每个内层数组对应一份样式表。Rspack 的 `css` 直接记录各文件的规则文本。
- `network` 只记录文档和 RSC 响应，每行依次为路由路径、资源类型、RSC 请求头和响应内容类型。示例关闭了链接预取。
- 两行价格的 Next.js 实验使用 webpack。Rspack 独立读取相同的 CSS 导入，测试全新 HTML 中的初始样式。第三个实验分别运行 webpack 和 Turbopack。
- 结果针对仓库锁定的版本、预渲染页面和指定导航路径。脚本在目标页面出现后再等两个动画帧取样，未测切换过程中的闪烁或加载性能。
