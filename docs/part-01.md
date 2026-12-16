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

<!-- runtime-demo -->

要让两页在基础蓝和禁用灰之间插入各自的配色，分包时就得把这两段共享样式分开输出。

## 3. 全局 CSS 和 CSS Modules 有什么区别？

两页都要让禁用灰排在最后。那能不能把特卖绿和报名紫合成一个文件，放在基础蓝和禁用灰之间？

### 全局 CSS，两个页面都用 `.action`

全局样式一旦加载，就能匹配当前文档中所有符合选择器的元素。[项目 01](../examples/01-global) 的两个配色文件都写了 `.action`。假设把它们合在一起。

```css
/* sale.css */
.action { background-color: #047857; } /* 特卖绿 */

/* signup.css */
.action { background-color: #7c3aed; } /* 报名紫 */
```

「立即购买」和「立即报名」都有 `action` 这个类。两页如果都加载这份文件，两个按钮都会变紫。把顺序反过来，两个按钮又都会变绿。

### CSS Modules，同名的类可以分开

CSS Modules 默认把类名限定在各自的文件里。[项目 02](../examples/02-local) 只把配色文件改成 `.module.css`。两个文件里仍然写 `.action`，页面使用各自导出的类名。

```js
// 特卖页，报名页同理
import { action } from "./sale.module.css"

const button = `<button class="base ${action}">立即购买</button>`
```

看[实际产物](../results/css/local/on/382.css)，Rspack 给这两个局部类生成了不同的名字。

| 页面 | 源码选择器 | 产物选择器 | 按钮颜色 |
| --- | --- | --- | --- |
| [特卖页](http://127.0.0.1:8088/local/?page=a) | `.action` | `.action_Rp2fn` | 绿 |
| [报名页](http://127.0.0.1:8088/local/?page=b) | `.action` | `.action_m94jv` | 紫 |

两页现在可以共用一份 CSS，各自只匹配自己的配色。**禁用态仍然依赖顺序。**「已售罄」同时匹配特卖绿和全局的 `.disabled`，禁用灰依然要放在后面。

<!-- scope-demo -->

## 4. CssChunkingPlugin 怎么决定哪些 CSS 可以合并？

**插件沿着导入顺序逐个尝试合并。** 项目 01 和 02 的导入顺序相同，差别在于中间两份配色的作用域。

```text
A    base → sale   → disabled
B    base → signup → disabled
```

1. **选起点。** 把每个模块在各序列中的下标相加，优先选总和最小的未分组模块。这里 `base` 在两页都排第一，先选它。
2. **找候选。** 看起点后面紧跟着谁。A 提供 `sale`，B 提供 `signup`。
3. **尝试合并。** 检查顺序、作用范围和大小。合并成功，就沿对应序列向后看一位，补充候选。没有可合并的候选时，结束这一组，回到第一步。

### 项目 01，为什么全局配色拆成 4 份？

合并不能把全局样式带到原本没有导入它的页面。`base` 由 A、B 共享，两份配色却各自只用在一页。

| `base` 后面接谁？ | 判断 | 原因 |
| --- | --- | --- |
| `sale` | 拒绝 | B 也会加载 A 的全局配色 |
| `signup` | 拒绝 | A 也会加载 B 的全局配色 |
| `disabled` | 不在候选中 | 两页都在它和 `base` 之间插入了配色 |

于是 `base` 单独输出。两页共享的 `disabled` 同样不能和任一页的全局配色合并。最终生成 **4 份 CSS，每页引用 3 份**。

```text
A    [base] → [sale]   → [disabled]
B    [base] → [signup] → [disabled]
```

### 项目 02，为什么局部配色能合成 1 份？

插件允许另一页额外加载局部样式。现在 `base` 可以接上 `sale`，候选里就有了 A 的 `disabled` 和 B 的 `signup`。最终两页共用一份 CSS。

```text
A、B 共用    [base → sale → signup → disabled]
```

代价是额外下载。项目 02 开启插件后，A 从 2 份 CSS 减到 1 份，体积从 201 B 增至 247 B。多出的 46 B 就是 B 的配色。

这里还有一个前提。Rspack 2.3.7 的插件按文件名把 `.module.css` 归为局部样式。如果在里面用 `:global(.action)` 写全局规则，它仍可能影响另一页。

## 5. 哪些问题还会发生，为什么？

### 混合样式需要更严格的顺序检查

项目 03 在项目 01 的基础上，只把 A 改为局部配色，B 继续使用全局 `.action`。现在 `base` 可以接上 A 的 `sale`，于是 `disabled` 也进入了候选。它能接着合并吗？

- **默认模式（loose）** 从相对顺序推断模块依赖。B 的 `signup` 在 A 中没有出现，插件没能推断出 `disabled` 必须排在 `signup` 之后。
- **严格模式（strict）** 逐条检查位置。A 里 `sale` 后面就是 `disabled`，但 B 只走到了 `base`，中间还隔着 `signup`。因此插件拒绝这次合并。

看 Rspack 2.3.7 中「名额已满」的实际颜色。

| B 单独打开 | 实际文件分组 | 禁用按钮 |
| --- | --- | --- |
| [关闭插件](http://127.0.0.1:8080/mixed/?page=b) | [基础 · 禁用] → [报名] | 紫 ✗ |
| 默认模式 | [基础 · 局部特卖 · 禁用] → [报名] | 紫 ✗ |
| [严格模式](http://127.0.0.1:8088/mixed/?page=b) | [基础 · 局部特卖] → [报名] → [禁用] | 灰 ✓ |

项目 03 设置了 `strict: true`。去掉这个选项即可复现默认模式的结果。

### 相反的顺序无法写进同一份共享文件

项目 04 去掉基础和禁用态，让同一个按钮同时使用特卖和报名两个局部类。[A](../examples/04-reversed/a.js) 和 [B](../examples/04-reversed/b.js) 只调换了导入顺序。

```text
A    sale.module.css   → signup.module.css    绿 → 紫
B    signup.module.css → sale.module.css      紫 → 绿
```

项目 02 的按钮只匹配其中一种配色，这里两条都匹配。一个共享文件只能选一种内部顺序。无论选哪种，都有一条路由的颜色会错。

打开 [关闭插件的 B](http://127.0.0.1:8080/reversed/?page=b)。终端报告 `Conflicting order`，生成的共享文件把紫色排在最后，B 的按钮也变成了紫色。

项目 04 同样启用了 `strict`。对比开启后的 [A](http://127.0.0.1:8088/reversed/?page=a) 和 [B](http://127.0.0.1:8088/reversed/?page=b)。它们分别引用 `480.css → 45.css` 和 `45.css → 480.css`。同一对文件，两种引用顺序。这里想同时保留两种顺序，就得放弃合成一份。

### 分包器无法替应用决定级联意图

即使每条路由的导入顺序都被完整保留，如果源码本来就让页面配色排在禁用态之后，灰色依然会输。选择器优先级、`!important`、层叠层或全局选择器也可能改变结果。组件库需要在样式里明确哪些状态优先。分包器无法从文件名推断产品希望哪个按钮变灰。

### 独立页面正确，同一文档内切换仍可能出错

前面的 A、B 使用同一个 HTML 模板，点击路由链接会加载一份新文档。假如改成在原文档中再次调用 `import()`，A 已经加载了「基础 → 特卖 → 禁用」，进入 B 时运行时复用了基础和禁用，只追加报名样式，文档里的顺序就可能变成下面这样。

```text
直达 B             基础 → 报名 → 禁用
从 A 追加 B 的样式  基础 → 特卖 → 禁用 → 报名
```

即便 B 的样式表清单正确，已经挂载的禁用态也没有自动移到最后。动态导入还可能意味着在 A 上方打开一个弹窗，A 的界面仍在使用。构建器仅凭一次 `import()` 无法知道哪些旧样式应该卸载、保留或重排。这里是运行时推演，本例只测试了每条路由在新文档中的加载结果。

回到最初那个变绿的按钮。排查时，先看页面是否加载了不该出现的规则，再按实际 `<link>` 顺序找出最后生效的声明。如果只有切页才错，就把直达和切换后的样式表逐项对照。确认颜色正确后，再比较全站重复字节、单页加载量和文件数。

---

### 实验与源码

两个开发服务器运行时，执行 `npm run check:dev` 核对各页的样式表内容、顺序和按钮颜色。执行 `npm run reproduce` 可重建 4 个项目开关前后的 8 组生产产物，并用 Chrome 验证 16 个独立页面。

完整源码在 `examples/`，CSS 产物在 `results/css/`，逐页实测记录在 `results/rspack-results.json`。JS 模块调用和合并两页配色是用于解释原理的假设场景，未计入 Rspack 构建结果。
