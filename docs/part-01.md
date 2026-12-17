# 为什么 CSS 需要单独的分包算法？

**CssChunkingPlugin 设计 · 第一篇**

## 1. 从一个变绿的禁用按钮看分包产物

安装依赖后，在仓库根目录开两个终端，各运行一条命令。

```sh
CSS_CHUNKING=0 pnpm dev               # 终端 1
CSS_CHUNKING=1 pnpm dev --port 8088   # 终端 2
```

对比特卖页在[关闭插件](http://127.0.0.1:8080/global/?page=a)和[开启插件](http://127.0.0.1:8088/global/?page=a)时的效果。为什么「已售罄」从绿色变回了灰色？

<!-- split-demo -->

### 禁用样式为什么要排在最后？

[特卖页](../examples/01-global/a.js)和[报名页](../examples/01-global/b.js)都只用普通 CSS。按 `import` 顺序看，两页只有中间的配色不同。

```text
特卖页 A    base.css → sale.css   → disabled.css
报名页 B    base.css → signup.css → disabled.css
```

看特卖页的两个按钮。

```html
<button class="base action">立即购买</button>
<button class="base action disabled" disabled>已售罄</button>
```

三个类的优先级相同，**最后匹配的规则决定背景色**。`.action` 把基础蓝改成特卖绿，`.disabled` 再把「已售罄」改成灰色。

### 分包怎样改变了顺序？

看特卖页实际加载的 CSS。每对方括号代表一个文件。

```text
SplitChunks          [基础蓝 · 禁用灰] → [特卖绿]
+ CssChunkingPlugin  [基础蓝] → [特卖绿] → [禁用灰]
```

这个例子里，SplitChunks 把基础蓝和禁用灰抽进了[同一个公共文件](../results/css/global/off/767.css)。[特卖绿](../results/css/global/off/267.css)排在它们之后，覆盖了禁用灰。

## 2. JS 可以按需调用，CSS 按什么顺序生效？

假设把 `base` 和 `disabled` 放进公共包，把 `sale` 留在页面包。还能保持 `base → sale → disabled` 的顺序吗？

### JS 可以逐个调用模块工厂

Rspack 可以把 JS 模块的代码包装成函数，称为**模块工厂**。加载 chunk 时，运行时先注册这些函数，等用到相应模块时再调用。下面用三个函数模拟这个过程。

```js
// common.js
function base()     { console.log("base") }
function disabled() { console.log("disabled") }

// sale.js
function sale()     { console.log("sale") }

// 入口按依赖顺序调用
base()
sale()
disabled()
```

`base` 和 `disabled` 虽然写在同一个文件里，入口仍然可以在两次调用之间执行另一个文件里的 `sale()`。

### 一个 `<link>` 引用整份 CSS

**提取到样式表里的 CSS 没有像 JS 函数那样可以单独调用的执行单元。** Rspack 运行时能决定把 `<link>` 插在哪里。浏览器根据两点确定规则的先后。

1. **文件之间**，看 `<link>` 在文档中的排列顺序。即使后面的文件先下载完，最终顺序也不变。
2. **文件内部**，看规则在 CSS 文件中的书写顺序。

假设页面先引用 `common.css`，再引用 `sale.css`。把两份样式表依次展开，就能看到「已售罄」匹配的三条规则。

```css
/* common.css */
.base     { background-color: #1e40af; } /* 基础蓝 */
.disabled { background-color: #64748b; } /* 禁用灰 */

/* sale.css */
.action   { background-color: #047857; } /* 特卖绿 */
```

这三条规则的优先级相同，排在最后的特卖绿生效。无论把 `sale.css` 的 `<link>` 放在哪里，都插不到 `common.css` 的两条规则之间。

## 3. CssChunkingPlugin 如何给全局 CSS 分包？

回到[项目 01](../examples/01-global)。既然两页的配色都排在基础蓝和禁用灰之间，能不能把特卖绿和报名紫放进同一个文件？

```css
/* sale.css */
.action { background-color: #047857; } /* 特卖绿 */

/* signup.css */
.action { background-color: #7c3aed; } /* 报名紫 */
```

全局的 `.action` 会匹配当前文档中所有带 `action` 类的元素。如果两页都加载这份文件，「立即购买」和「立即报名」就都会变紫。调换两条规则的顺序，两个按钮又都会变绿。

所以插件既要**保留导入顺序**，让配色排在禁用灰之前，也要**限制全局样式的使用范围**，避免两页互相覆盖。

### 从 `base` 开始，下一步能合并谁？

插件按导入顺序列出每个原始 chunk 包含的 CSS 文件。

```text
特卖页 A    base → sale   → disabled
报名页 B    base → signup → disabled
```

1. **选起点。** 插件把每个模块在各序列中的下标相加，优先选择总和最小的未分组模块。这里 `base` 在两页都排第一，先选它。
2. **找候选。** 看 `base` 后面紧跟着谁。A 提供 `sale`，B 提供 `signup`。
3. **尝试合并。** 检查顺序、使用范围和大小。合并成功就沿对应序列向后看一位，补充候选。没有合适的候选就结束这一组，再选起点。

两页共享 `base`。跟它合并的规则也会被两页加载。

| `base` 后面接谁？ | 结果 | 原因 |
| --- | --- | --- |
| `sale` | 拒绝 | B 会额外加载特卖绿 |
| `signup` | 拒绝 | A 会额外加载报名紫 |
| `disabled` | 不在候选中 | 两页都在它和 `base` 之间插入了配色 |

所以 `base` 单独输出。同理，两页共享的 `disabled` 也不能和任一页的全局配色合并。最终生成 **4 份 CSS，每页引用 3 份**。

```text
A    [base] → [sale]   → [disabled]
B    [base] → [signup] → [disabled]
```

## 4. 有了 CSS Modules，插件还能合并哪些文件？

上一步拒绝了 `base + sale`，因为特卖绿会影响报名页。如果报名页加载了这条规则，却没有按钮能匹配它呢？

### 两个文件都写 `.action`，生成不同的类名

[项目 02](../examples/02-local) 保留全局的 `base.css` 和 `disabled.css`，只把中间的配色改成 CSS Modules。以[特卖页](../examples/02-local/a.js)为例。

```js
import "./base.css"
import { action } from "./sale.module.css"
import "./disabled.css"

const button = `<button class="base ${action}">立即购买</button>`
```

CSS Modules 默认以文件为单位隔离类名。下面是这两条规则在[构建产物](../results/css/local/on/382.css)中的样子。

```css
/* sale.module.css */
.action_Rp2fn { background-color: #047857; } /* 只匹配 A 的按钮 */

/* signup.module.css */
.action_m94jv { background-color: #7c3aed; } /* 只匹配 B 的按钮 */
```

### 重新尝试 `base + sale`

**插件允许局部样式随共享文件一起加载。** 合并 `base + sale` 后，只有 B 多加载了一条局部规则 `.action_Rp2fn`。B 的按钮用的是 `action_m94jv`，颜色不受影响。

沿 A 往后看，`disabled` 进入候选。B 的 `signup` 也可以按同样的理由合并。最终两页共用一份 CSS。

```text
两页都加载    [base → sale → signup → disabled]

A 匹配的规则   base → sale          → disabled
B 匹配的规则   base        → signup → disabled
```

局部类名隔开了两页的配色，但每页的禁用按钮仍然同时匹配配色和 `.disabled`。禁用灰依然要排在最后。

<!-- scope-demo -->

## 5. 只改了文章页，为什么关于页的 CSS 也拆成了 4 份？

文档站最初只有一套布局。文章页和关于页都按顺序导入页头、标题、正文和页脚。每个组件引入一份全局 CSS，打包后两页共用一个文件。

后来，[文章页](../examples/layout/a.js)加了侧栏、作者信息和反馈入口。

```jsx
import Header from "./Header"
import Sidebar from "./Sidebar"   // 新增
import Title from "./Title"
import Author from "./Author"     // 新增
import Content from "./Content"
import Feedback from "./Feedback" // 新增
import Footer from "./Footer"
```

重新构建后，文章页要请求 7 份 CSS。更意外的是，**[关于页](../examples/layout/b.js)一行代码没改，CSS 请求也从 1 次变成了 4 次。**

### 为什么共享样式不能继续放在一起？

把两页的导入顺序对齐，看看新增的三个组件插在了哪里。

```text
文章页    页头 → 侧栏 → 标题 → 作者 → 正文 → 反馈 → 页脚
关于页    页头 ───────→ 标题 ───────→ 正文 ───────→ 页脚
```

这个站点启用了 CssChunkingPlugin 的**严格模式（strict）**。插件要保留每个页面原本导入的 CSS 在对应异步 chunk 里的相对顺序。

```js
new CssChunkingPlugin({ strict: true })
```

先看页头和标题。如果把它们放进同一个文件，文章页就没法把侧栏插在中间。把侧栏也打进去，又会让关于页加载它没导入的全局样式。

作者和反馈也占据了两个共享组件之间的位置。为了让文章页能在三个位置插入自己的样式，插件只好把四份共享样式分开输出。[关于页](http://127.0.0.1:8088/layout/?page=b)也就得逐个请求这四个文件。

### 如果组件之间没有样式覆盖呢？

文章页先导入侧栏再导入标题，只是因为页面这样布局。侧栏的绿色文字和标题的蓝色文字各自作用在不同元素上。即使把标题样式提前，显示效果也一样。

CssChunkingPlugin 的**默认模式（loose）**允许放宽这类顺序。它根据各个原始 chunk 的导入记录推断依赖。

```js
new CssChunkingPlugin() // 等同于 { strict: false }
```

它的假设是，**如果标题样式依赖侧栏样式，那么每个用到标题的原始 chunk 都应该先导入侧栏。** 关于页有标题，却没有侧栏。于是插件推断，文章页也可以把标题样式提前，接到页头后面。

同理，正文和页脚也可以提前。四份共享样式重新合成了[一个文件](../results/css/layout-loose/on/879.css)。

```text
关于页    [页头 · 标题 · 正文 · 页脚]
文章页    [页头 · 标题 · 正文 · 页脚] → [侧栏] → [作者] → [反馈]
```

对比[关于页](http://127.0.0.1:8088/layout-loose/?page=b)和[文章页](http://127.0.0.1:8088/layout-loose/?page=a)。关于页从 4 次请求降到 1 次，文章页从 7 次降到 4 次。

**顺序和下载范围是两个问题。** 这里全是全局样式，两种模式都让关于页只加载它导入的四份样式。上一章的配色用了 CSS Modules，即使开启严格模式，特卖页也会下载报名页的局部配色。

<!-- layout-demo -->

### 什么时候这个假设会失效？

切到文章页，勾选「让页脚也使用 `.sidebar`」。只给页脚加一个类，导入顺序和构建产物都不变。

```css
/* sidebar.css */ .sidebar { color: #047857; } /* 绿 */
/* footer.css  */ .footer  { color: #64748b; } /* 灰 */
```

现在两条规则都匹配页脚。[严格模式](http://127.0.0.1:8088/layout/?page=a&overlap=1)保留了侧栏在前、页脚在后的顺序，页脚仍是灰色。[默认模式](http://127.0.0.1:8088/layout-loose/?page=a&overlap=1)把页脚提前到了共享文件里，后面的侧栏样式让页脚变绿。

**关于页能单独使用页脚，无法证明文章页上页脚和侧栏的样式可以交换。** 如果组件依赖这样的覆盖顺序，开启严格模式可以保留它。

### 相反的顺序无法写进同一份共享文件

项目 04 去掉基础和禁用态，让同一个按钮同时使用特卖和报名两个局部类。[A](../examples/04-reversed/a.js) 和 [B](../examples/04-reversed/b.js) 只调换了导入顺序。

```text
A    sale.module.css   → signup.module.css    绿 → 紫
B    signup.module.css → sale.module.css      紫 → 绿
```

项目 02 的按钮只匹配其中一种配色，这里两条都匹配。一个共享文件只能选一种内部顺序。无论选哪种，都有一条路由的颜色会错。

打开 [关闭插件的 B](http://127.0.0.1:8080/reversed/?page=b)。终端报告 `Conflicting order`，生成的共享文件把紫色排在最后，B 的按钮也变成了紫色。

项目 04 同样启用了 `strict`。对比开启后的 [A](http://127.0.0.1:8088/reversed/?page=a) 和 [B](http://127.0.0.1:8088/reversed/?page=b)。它们分别引用 `480.css → 45.css` 和 `45.css → 480.css`。同一对文件，两种引用顺序。这里想同时保留两种顺序，就得放弃合成一份。

## 6. 开启 CssChunkingPlugin 后，样式为什么还会出错？

为了减少请求，插件会根据文件名和导入顺序，推测哪些样式可以跨页共享、哪些样式可以调换顺序。这两种判断都可能出错。

### 只改了报名页，为什么特卖页的按钮也没了圆角？

CSS Modules 默认以文件为单位隔离类名。CssChunkingPlugin 因此假设，**只要页面没用到某个模块的局部类名，多加载这个模块的样式也不会影响页面。** 所以在项目 02 里，插件允许特卖页和报名页共用一份 CSS。

试着在报名页的 [`signup.module.css`](../examples/02-local/signup.module.css) 里加一条规则。

```css
:global(.base) { border-radius: 0; }
```

直接写 `.base`，编译器会为它生成局部类名。**`:global(.base)` 则明确指定 `.base` 是全局类名**，编译后仍是 `.base`。两页的按钮都有这个类，所以特卖页的 `6px` 圆角也消失了。

`strict` 约束的是导入顺序，无法阻止这条全局规则匹配其他页面的按钮。

### 两页的导入顺序相反，就说明顺序不重要吗？

项目 04 里，A 先导入特卖绿，B 先导入报名紫。因为两份样式在不同页面里的先后顺序不一致，`loose` 推断它们互不依赖，允许把它们合并。

但按钮同时匹配两条规则，排在后面的颜色生效。**两页恰好需要相反的覆盖顺序。**

| 页面 | `strict` 分开输出 | `loose` 合成一份 |
| --- | --- | --- |
| A | 绿 → 紫 | 绿 → 紫 |
| B | 紫 → 绿 | 绿 → 紫，**按钮变紫** |

### 独立页面正确，同一文档内切换仍可能出错

项目 01 每次切页都会加载新文档。假如改成在同一文档里用 `import()` 切页，报名页 B 上的「名额已满」就可能出现两种颜色。

```text
直达 B       基础 → 报名 → 禁用          灰色
从 A 切到 B  基础 → 特卖 → 禁用 → 报名   紫色
```

从 A 切到 B 时，运行时复用了已有的 `base.css` 和 `disabled.css`，只在末尾追加了 `signup.css`。**禁用样式留在原位，报名紫就盖过了禁用灰。**

[Next.js App Router 的全局 CSS 文档](https://nextjs.org/docs/app/getting-started/css#global-css)也指出了同样的风险。客户端切换路由时，Next.js 目前不会自动移除已加载的样式表。即使离开了 A，A 的全局规则仍可能影响 B。官方建议只把全站通用的样式写进全局 CSS，需要局部作用域时使用 CSS Modules。

为什么 CssChunkingPlugin 不能帮忙卸载旧样式？同一次 `import()` 既可能用来切页，也可能只是在 A 上打开弹窗。弹窗背后的 A 仍需要原来的样式。分包器仅凭导入关系无法判断哪些样式可以移除。

回到最初那个变绿的按钮。排查时，先看页面是否加载了不该出现的规则，再按实际 `<link>` 顺序找出最后生效的声明。如果只有切页才错，就把直达和切换后的样式表逐项对照。确认颜色正确后，再比较全站重复字节、单页加载量和文件数。

---

### 实验与源码

两个开发服务器运行时，执行 `npm run check:dev` 核对各页的样式表内容、顺序和元素颜色。执行 `npm run reproduce` 可重建 11 组生产产物，并用 Chrome 验证 22 个独立页面。项目 03 和文档站都包含 `strict` 与 `loose` 的对照。

完整源码在 `examples/`，CSS 产物在 `results/css/`，逐页实测记录在 `results/rspack-results.json`。JS 模块调用和合并两页配色是用于解释原理的假设场景，未计入 Rspack 构建结果。
