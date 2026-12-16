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

## 5. 为什么有了 strict，还需要 loose？

一个文档站的[文章页](../examples/layout/a.js)按页面布局导入三个组件。

```jsx
import Header from "./Header"
import Sidebar from "./Sidebar"
import Footer from "./Footer"
```

每个组件各自导入一份全局 CSS，分别给自己的元素设置文字颜色。

```css
/* header.css  */ .header  { color: #1e40af; }
/* sidebar.css */ .sidebar { color: #047857; }
/* footer.css  */ .footer  { color: #64748b; }
```

[关于页](../examples/layout/b.js)也用到了页头和页脚，但没有侧边栏。两页各对应一个异步 chunk，里面的 CSS 顺序如下。

```text
文章页    Header → Sidebar → Footer
关于页    Header → Footer
```

### strict 为什么要把页头和页脚拆开？

如果只有文章页，三个组件的样式可以按原顺序合在一起。加上关于页后，`Header` 在两页有了不同的下一项。

- **接上 `Sidebar`**，关于页会多加载一份全局样式。两种模式都拒绝。
- **接上 `Footer`**，关于页正好是这个顺序，但文章页会跳过 `Sidebar`。`strict` 要求在两条序列中都能紧接着往下走，因此拒绝。

结果是三个组件各占一份 CSS。可这里的导入顺序只是组件在页面上的排列顺序，`.sidebar` 和 `.footer` 匹配不同的元素。**即使把页脚样式放到侧边栏样式前面，页面也不会变。**

### loose 怎样省下一次请求？

默认模式 `loose` 从导入顺序推断依赖。**只有在每个包含 `Footer` 的原始 chunk 里，`Sidebar` 都出现在它之前，插件才会推断 `Footer` 依赖 `Sidebar`。**

关于页有 `Footer`，却没有 `Sidebar`。于是 `loose` 假设文章页的这两份样式也可以调换顺序，让 `Footer` 提前和 `Header` 合并。

| Rspack 2.3.7 实测 | 文章页 | 关于页 |
| --- | --- | --- |
| `strict: true` | [Header] → [Sidebar] → [Footer] | [Header] → [Footer] |
| `strict: false`（默认） | [Header · Footer] → [Sidebar] | [Header · Footer] |

打开文章页的 [strict](http://127.0.0.1:8088/layout/?page=a) 和 [loose](http://127.0.0.1:8088/layout-loose/?page=a) 版本，对照页底的 CSS 链接。文章页和关于页各少发一次请求，组件颜色都没变。

**这个推断有个盲点。** 页脚能单独使用，并不能证明它和侧边栏同时出现时，样式顺序就无关紧要。

### 同样的推断，为什么会让报名按钮变紫？

[项目 03](../examples/03-mixed) 只把特卖页的配色迁移到 CSS Modules，报名页仍用全局的 `signup.css`。两种模式都能先合并 `base` 和局部配色 `sale`。竖线左侧是已经合并的部分。

```text
特卖页 A    base → sale ┃ disabled
报名页 B    base        ┃ signup → disabled
```

这次 `loose` 看到 A 使用了 `disabled`，却没有 `signup`，于是允许 `disabled` 提前。和文档站不同，报名页的「名额已满」**同时匹配** `signup.css` 里的 `.action` 和 `disabled.css` 里的 `.disabled`。禁用灰一旦提前，就会被报名紫覆盖。

| 报名页 B | CSS 引用顺序 | 「名额已满」 |
| --- | --- | --- |
| [严格模式](http://127.0.0.1:8088/mixed/?page=b) | [基础 · 局部特卖] → [报名] → [禁用] | 灰 ✓ |
| [默认模式](http://127.0.0.1:8088/mixed-loose/?page=b) | [基础 · 局部特卖 · 禁用] → [报名] | 紫 ✗ |

<!-- mixed-demo -->

当页面依赖这样的局部顺序时，可以开启严格模式。

```js
new CssChunkingPlugin({ strict: true })
```

`strict` 不允许跳过 B 的 `signup`，所以[禁用灰](../results/css/mixed/on/981.css)单独输出。B 多请求一份 CSS，两种模式下都是 241 B。

### 相反的顺序无法写进同一份共享文件

项目 04 去掉基础和禁用态，让同一个按钮同时使用特卖和报名两个局部类。[A](../examples/04-reversed/a.js) 和 [B](../examples/04-reversed/b.js) 只调换了导入顺序。

```text
A    sale.module.css   → signup.module.css    绿 → 紫
B    signup.module.css → sale.module.css      紫 → 绿
```

项目 02 的按钮只匹配其中一种配色，这里两条都匹配。一个共享文件只能选一种内部顺序。无论选哪种，都有一条路由的颜色会错。

打开 [关闭插件的 B](http://127.0.0.1:8080/reversed/?page=b)。终端报告 `Conflicting order`，生成的共享文件把紫色排在最后，B 的按钮也变成了紫色。

项目 04 同样启用了 `strict`。对比开启后的 [A](http://127.0.0.1:8088/reversed/?page=a) 和 [B](http://127.0.0.1:8088/reversed/?page=b)。它们分别引用 `480.css → 45.css` 和 `45.css → 480.css`。同一对文件，两种引用顺序。这里想同时保留两种顺序，就得放弃合成一份。

## 6. 保留导入顺序后，还有哪些问题？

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

两个开发服务器运行时，执行 `npm run check:dev` 核对各页的样式表内容、顺序和元素颜色。执行 `npm run reproduce` 可重建 11 组生产产物，并用 Chrome 验证 22 个独立页面。项目 03 和文档站都包含 `strict` 与 `loose` 的对照。

完整源码在 `examples/`，CSS 产物在 `results/css/`，逐页实测记录在 `results/rspack-results.json`。JS 模块调用和合并两页配色是用于解释原理的假设场景，未计入 Rspack 构建结果。
