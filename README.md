# 用 rspack dev 演示 CSS 分包

同一个项目，同一份 SplitChunks 配置。只切换 `CSS_CHUNKING`，观察按钮颜色和 CSS 文件顺序。

## 先跑第一个例子

在仓库根目录安装依赖，使用 Node.js 22 或更高版本。

```sh
pnpm install
CSS_CHUNKING=0 pnpm dev
```

打开 [特卖页 · 关闭插件](http://127.0.0.1:8080/global/?page=a)。「已售罄」应该是灰色，却和「立即购买」一样是绿色。

另开一个终端，仍在仓库根目录运行以下命令。

```sh
CSS_CHUNKING=1 pnpm dev --port 8088
```

打开 [特卖页 · 开启插件](http://127.0.0.1:8088/global/?page=a)。「已售罄」恢复灰色。对照两页底部的 CSS 链接就能看到原因。

```text
关闭   [基础蓝 · 禁用灰] → [特卖绿]             最后命中绿色
开启   [基础蓝] → [特卖绿] → [禁用灰]           最后命中灰色
```

两条命令都执行 `rspack dev`。端口只用于并排演示。也可以停止第一个进程，改用 `CSS_CHUNKING=1 pnpm dev`，刷新原来的地址。省略变量时默认关闭，修改变量后要重新启动。

## 四个按钮示例

先看项目 01。两页都用全局的 `.action`，插件把两份配色分开，让每页只加载自己的配色。再保持插件开启，切到项目 02。只把配色改成 CSS Modules，两个按钮就有了不同的配色类名，两页可以共用一份 CSS。

| 源码 | 关闭插件 | 开启插件 | 讲解重点 |
| --- | --- | --- | --- |
| [01 全局配色](examples/01-global) | [A · 绿](http://127.0.0.1:8080/global/?page=a) | [A · 灰](http://127.0.0.1:8088/global/?page=a) | 禁用态单独输出，页面配色可以放在中间 |
| [02 局部配色](examples/02-local) | [A · 绿](http://127.0.0.1:8080/local/?page=a) | [A · 灰](http://127.0.0.1:8088/local/?page=a) | 两页的局部类名不同，可以合成一份 CSS |
| [03 混合配色](examples/03-mixed) | [B · 紫](http://127.0.0.1:8080/mixed/?page=b) | [B · 灰](http://127.0.0.1:8088/mixed/?page=b) | A 用局部类，B 用全局类。strict 让禁用灰排在最后 |
| [04 相反顺序](examples/04-reversed) | [B · 紫](http://127.0.0.1:8080/reversed/?page=b) | [B · 绿](http://127.0.0.1:8088/reversed/?page=b) | 相同的两个类，A、B 导入顺序相反。strict 允许两页反向引用同一对文件 |

前三组看禁用按钮，最后一组看唯一的主题按钮。项目 04 在关闭插件时出现的 `Conflicting order` 是预期现象。

## 看路由

每个项目都只有一个 `index.html` 和一个 JS 入口。打开 [index.js](examples/01-global/index.js)，路由选择只有两行。

```js
const page = new URLSearchParams(location.search).get("page")
const route = page === "b" ? import("./b.js") : import("./a.js")
```

直接打开 `?page=a` 或 `?page=b`。路由链接会重新加载文档，避免上一页的样式干扰结果。初始 HTML 没有 CSS 链接，Rspack 运行时根据动态导入插入样式表。打开 DevTools 的 Network 面板，筛选 CSS，再刷新页面。

## 看配置

每个目录只有一份 `rspack.config.cjs`。两次构建都保留以下设置。

```js
optimization: { splitChunks: { minSize: 0 } },
```

`import()` 创建了异步分包点，沿用 SplitChunks 默认的异步范围即可。`minSize: 0` 让几行 CSS 就能触发抽取。

[公共配置](examples/project.cjs) 设了 `lazyCompilation: false`，确保开发服务器首次编译就能同时看到两条路由。否则只访问 A 时，B 可能还没编译，公共包也不会出现。浏览器仍只执行所选路由的 `import()`。

[项目 01 的开关](examples/01-global/rspack.config.cjs)只有一行。

```js
plugins: process.env.CSS_CHUNKING === "1" ? [new CssChunkingPlugin()] : [],
```

项目 01、02 用插件默认模式。项目 03、04 开启插件时使用 `strict: true`。想单独讲一个例子，可以进入该目录执行同样的命令，默认端口依次为 8081、8082、8083、8084。

## 只改了文章页，为什么关于页也多发了三次 CSS 请求？

在仓库根目录运行 `CSS_CHUNKING=1 pnpm dev --port 8088`。打开[关于页](http://127.0.0.1:8088/layout/?page=b)，看看页底的四份 CSS。

[关于页](examples/layout/b.js)只用页头、标题、正文和页脚。[文章页](examples/layout/a.js)在这四个组件之间分别插入了侧栏、作者和反馈。两页原先用同一套布局时，共享样式可以放在一个文件里。

1. 打开[严格模式（strict）下的文章页](http://127.0.0.1:8088/layout/?page=a)。为了保留三个插入位置，四份共享样式必须分开。文章页请求 7 份 CSS，关于页请求 4 份。
2. 切换到[默认模式（loose）](http://127.0.0.1:8088/layout-loose/?page=a)。关于页能独立使用这四个共享组件，插件推断它们不依赖另外三个组件的样式，合并后两页分别只请求 4 份和 1 份。
3. 在文章页勾选「让页脚也使用 `.sidebar`」，再切换模式。[严格模式的页脚是灰色](http://127.0.0.1:8088/layout/?page=a&overlap=1)，[默认模式的页脚变成绿色](http://127.0.0.1:8088/layout-loose/?page=a&overlap=1)。这次两条规则都匹配页脚，顺序会影响结果。

项目 03 也可以对比[严格模式](http://127.0.0.1:8088/mixed/?page=b)和[默认模式](http://127.0.0.1:8088/mixed-loose/?page=b)下报名按钮的颜色。

## 复核结果

- `pnpm dev` 默认将开发产物写入磁盘。可以直接对比 `out/dev/global/off/` 和 `out/dev/global/on/` 中的 CSS 文件。
- `CSS_CHUNKING=0 pnpm build` 和 `CSS_CHUNKING=1 pnpm build` 分别生成 `out/<项目>/off` 和 `out/<项目>/on`。
- 两个根目录服务都运行时，用 `npm run check:dev` 核对两个端口上的 22 个页面。
- `npm run reproduce` 重新构建两组生产产物，在 Chrome 中测量样式并生成[交互文档](docs/index.html)。可以对照 [CSS 原文](results/css) 和 [Chrome 记录](results/rspack-results.json)。

[阅读《为什么 CSS 需要单独的分包算法？》](docs/part-01.md)
