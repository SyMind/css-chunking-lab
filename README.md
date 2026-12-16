# 用 rspack dev 讲 CSS 分包

四个 Rspack 项目，每个项目有自己的 `a.js`、`b.js`、CSS 和 `rspack.config.cjs`。打开的就是入口生成的 HTML。切换配置时，浏览器加载另一份文档，可以直接在 DevTools 里对比请求和规则顺序。

[阅读《为什么 CSS 需要单独的分包算法？》](docs/part-01.md) · [打开交互版源码](docs/index.html)

讲解时先对比特卖页抽公共包前后的 CSS，再用模块工厂和缓存解释为什么 JS 可以分开安排加载与执行。接着从两个入口的导入顺序推导 CSS 分组，最后用混合配色、相反顺序和同文档切页说明边界。

## 启动

使用 Node.js 22 或更高版本。在仓库根目录运行以下命令。

```sh
pnpm install
pnpm dev
```

也可以使用 `npm ci --ignore-scripts` 和 `npm run dev`。根目录的 `dev` 脚本直接执行 `rspack dev`。[根配置](rspack.config.cjs) 将四个项目放在同一个端口上，各组配置的资源路径互相隔离。

先打开 [A · 限时特卖](http://127.0.0.1:8080/global/off/a.html) 和 [B · 活动报名](http://127.0.0.1:8080/global/off/b.html)。页面上方的链接可以切换项目、分包策略和入口。页面下方按实际 `<link>` 顺序列出 CSS，点击文件名可查看原文。

## 按顺序演示

| 项目与配置 | 先看哪里 | 再比较什么 |
| --- | --- | --- |
| [01 全局配色](examples/01-global/rspack.config.cjs) | [A 的默认产物](http://127.0.0.1:8080/global/off/a.html) | [合成一份](http://127.0.0.1:8080/global/all/a.html)让购买按钮变紫，[只抽公共包](http://127.0.0.1:8080/global/common/a.html)让禁用按钮变绿。[开启插件](http://127.0.0.1:8080/global/on/a.html)后恢复绿和灰。 |
| [02 局部配色](examples/02-local/rspack.config.cjs) | [A 的公共包](http://127.0.0.1:8080/local/common/a.html) | [开启插件](http://127.0.0.1:8080/local/on/a.html)后两页共用一份 CSS。特卖绿和报名紫使用不同局部类名，只有一条命中。 |
| [03 混合配色](examples/03-mixed/rspack.config.cjs) | [B 的默认插件](http://127.0.0.1:8080/mixed/on/b.html) | A 使用局部类名，B 使用全局类名。观察「名额已满」为什么是紫色，再打开 [strict](http://127.0.0.1:8080/mixed/strict/b.html) 看禁用灰的位置。 |
| [04 相反顺序](examples/04-reversed/rspack.config.cjs) | [B 的默认顺序](http://127.0.0.1:8080/reversed/off/b.html) | 两个局部类名同时命中一个按钮。[公共包](http://127.0.0.1:8080/reversed/common/b.html)和[默认插件](http://127.0.0.1:8080/reversed/on/b.html)都让 B 变紫。对比 strict 的 [A](http://127.0.0.1:8080/reversed/strict/a.html) 和 [B](http://127.0.0.1:8080/reversed/strict/b.html)，同一对文件的顺序相反。 |

第四个项目的 `reversed/common` 和 `reversed/on` 会在终端打印 `Conflicting order`。这是故意保留的冲突。观察按钮的背景色时，可以在 Elements 面板查看被覆盖的声明。

### 只启动一个项目

安装一次根目录依赖后，可以进入任意项目执行 `pnpm dev`。例如单独演示混合配色时运行以下命令。

```sh
cd examples/03-mixed
pnpm dev
```

从根目录也可指定配置文件。单独启动时请使用对应项目的端口。

| 目录 | 根目录命令 | 单独启动的页面 |
| --- | --- | --- |
| [01-global](examples/01-global) | `pnpm dev:global` | [8081 · 全局](http://127.0.0.1:8081/global/off/a.html) |
| [02-local](examples/02-local) | `pnpm dev:local` | [8082 · 局部](http://127.0.0.1:8082/local/off/a.html) |
| [03-mixed](examples/03-mixed) | `pnpm dev:mixed` | [8083 · 混合](http://127.0.0.1:8083/mixed/on/b.html) |
| [04-reversed](examples/04-reversed) | `pnpm dev:reversed` | [8084 · 顺序冲突](http://127.0.0.1:8084/reversed/strict/b.html) |

## 配置差异

每个项目的 `rspack.config.cjs` 中都写出了分包配置。[公共配置](examples/project.cjs) 负责原生 CSS、入口 HTML、输出目录和开发服务器。[模板](examples/template.cjs) 只在开发时加上导航和实际样式表链接。开发服务器关闭 HMR，方便在重新加载的文档里检查样式表。修改分包配置后需要重启对应的开发服务器。

| 路径 | 分包策略 |
| --- | --- |
| `off` | 保留默认 SplitChunks，关闭 CSS 分包插件 |
| `all` | 手动配置 SplitChunks，`minChunks: 1` 强制合并全部 CSS，仅项目 01 |
| `common` | 手动配置 SplitChunks，`minChunks: 2` 强制抽取两页共享的 CSS |
| `on` | 保留默认 SplitChunks，加入 `new CssChunkingPlugin()` |
| `strict` | 保留默认 SplitChunks，加入 `new CssChunkingPlugin({ strict: true })` |

默认 SplitChunks 在这些小项目中会重复输出共享样式，页面颜色正确。强制合并和强制抽取是额外的对照配置。

## 构建与验证

- `pnpm build` 执行 `rspack build`。生产产物位于 `out/<项目>/<策略>/`，可以直接打开 `a.html` 或 `b.html`。生产模式和开发模式的文件名不同。
- `npm run reproduce` 用 Google Chrome 采集 17 组生产构建、34 次独立加载的结果，更新 [CSS 产物](results/css)、[浏览器记录](results/rspack-results.json) 和 [交互文档](docs/index.html)。
- 根目录 `pnpm dev` 运行期间，在另一终端执行 `npm run check:dev`，逐页核对开发模式的背景色、类名、样式表顺序和文件内容。
