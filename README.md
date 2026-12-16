# Rspack CSS 分包实验

两个独立的 HTML 共用一个按钮组件。特卖页的按钮应该是绿色，报名页的按钮应该是紫色。按钮禁用时，两页都要显示灰色。怎样让两页共享 CSS，同时保住这些颜色？

[第一篇《为什么 CSS 需要单独的分包算法？》](docs/part-01.md) · [交互文档](docs/index.html) · [示例源码](examples/rspack) · [CSS 产物](results/css) · [Chrome 实测记录](results/rspack-results.json)

## 现场演示

使用 Node.js 22 或更高版本。在仓库根目录运行以下命令。

```sh
npm ci --ignore-scripts
npm run demo
```

已用 pnpm 安装依赖时，直接运行 `pnpm dev`。打开终端显示的本地地址。演示服务只监听本机，默认端口为 4173。可用 `PORT=4174 npm run demo` 更换端口。

- **现场讲解**　点「全屏」，按左右方向键切换构建。前四步依次看默认分包、全部合并、只抽公共包和开启插件。第 5 到 7 步比较局部类名、混合配色和 strict。
- **查看产物**　两栏分别加载 Rspack 输出的 `a.html` 和 `b.html`。点文件名展开 CSS，点「单独打开」可以用浏览器开发者工具检查该页面的网络请求和样式表。
- **离线演示**　提前运行一次 `npm run build`，然后直接打开 [docs/demo.html](docs/demo.html)。保留同级仓库中的 `out/` 目录。修改示例后请重新构建。
- **配合文档**　[docs/index.html](docs/index.html) 自带快照，单独打开即可阅读。启动演示或完成构建后，文档顶部和实验下方的链接会打开相应的真实产物。手动交换文件只在文档中推演。

## 从两个独立入口开始

[A 特卖页](examples/rspack/a.js) 和 [B 报名页](examples/rspack/b.js) 各自调用 [Button](examples/rspack/Button.js)。组件提供基础样式，页面传入配色和禁用态的类名。

```text
a.html   base.module.css → sale.css   → disabled.module.css
b.html   base.module.css → signup.css → disabled.module.css
```

两个页面的配色都使用全局选择器 `.action`。每次只在全新 Chrome 上下文里打开一份 HTML。注意同时检查可用和禁用按钮。

| [构建配置](examples/rspack/rspack.config.cjs) | 全部 CSS | 每页引用 | A 可用 / 禁用 | B 可用 / 禁用 |
| --- | --- | --- | --- | --- |
| [默认 SplitChunks，关闭插件](results/css/global/off) | 2 份 · 402 B | 1 份 | 绿 / 灰 | 紫 / 灰 |
| [默认 SplitChunks，开启插件](results/css/global/on) | 4 份 · 241 B | 3 份 | 绿 / 灰 | 紫 / 灰 |
| [强制合成一份](results/css/global/all) | 1 份 · 241 B | 1 份 | **紫** / 灰 | 紫 / 灰 |
| [强制只抽公共包](results/css/global/common) | 3 份 · 241 B | 2 份 | 绿 / **绿** | 紫 / **紫** |

前两组只切换 `CssChunkingPlugin`。插件把共享的基础和禁用态分别输出一次，给每页配色保留中间的位置。每页仍然加载 201 B。后两组手动配置 SplitChunks，分别演示引入另一页的全局规则、丢失插入位置会发生什么。

## 再改变配色的作用域

- [只改 A](examples/rspack/a-local.js) 时，B 的「名额已满」在[默认插件](results/css/mixed/on)下变紫，使用 [strict](results/css/mixed/strict) 后恢复灰色。单独打开 B 就能复现。
- [B 也改用局部类名](examples/rspack/b-local.js) 后，[默认插件](results/css/local/on)把四条规则合成一份。两页加载了对方的配色，但局部类名不同，按钮仍然正确。

## 本地复现

准备 Node.js 22 或更高版本、npm 和 Google Chrome。在仓库根目录运行以下命令。

```sh
npm ci --ignore-scripts
npm run reproduce
```

[采集脚本](scripts/rspack-test.cjs) 用 Rspack 2.3.7 的原生 CSS 进行 11 组生产构建，关闭压缩，逐页记录样式表顺序、类名和计算背景色。[校验脚本](scripts/verify.cjs) 核对 CSS 文件、字节数和 22 个独立页面的实测结果，包含预期会出错的对照组。`npm test` 还会在三种宽度下检查交互文档。

可以在浏览器中分别打开以下构建产物。

- `out/global/off/a.html` 和 `out/global/on/a.html` 比较开启插件前后的样式表。
- `out/global/all/a.html` 和 `out/global/common/a.html` 分别查看可用和禁用按钮的错误配色。
- `out/mixed/on/b.html` 和 `out/mixed/strict/b.html` 对比混合场景中的保序差异。

实验只测独立文档的首次加载。单页应用切换界面时，旧样式表可能保留，需另测运行时行为。
