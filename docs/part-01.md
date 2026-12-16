# 为什么 CSS 需要单独的分包算法？

**CssChunkingPlugin 设计 · 第一篇**

## 1. 从一个变绿的禁用按钮看分包产物

安装依赖后，在仓库根目录的两个终端分别运行以下命令。同一份页面代码、同一份 SplitChunks 配置，只用环境变量开关插件。第二个端口方便两页并排对照。

```sh
# 终端 1
CSS_CHUNKING=0 pnpm dev

# 终端 2
CSS_CHUNKING=1 pnpm dev --port 8088
```

先打开 [关闭插件的 A](http://127.0.0.1:8080/global/?page=a)，再打开 [开启插件的 A](http://127.0.0.1:8088/global/?page=a)。观察「已售罄」。两次都不能点击，为什么第一次是绿色，第二次是灰色？点页面底部的文件名，看看禁用灰在哪一份 CSS 里。

<!-- split-demo -->

### 先把两页的 CSS 展开

项目 01 只有一个 `index.html`。[入口脚本](../examples/01-global/index.js) 根据地址选择一条路由。

```js
const page = new URLSearchParams(location.search).get("page")
const route = page === "b" ? import("./b.js") : import("./a.js")
```

打开 `?page=a` 会加载特卖页，打开 `?page=b` 会加载报名页。两页共用按钮的基础样式和禁用态，各自提供一种配色。

```text
A    base.module.css → sale.css   → disabled.module.css
B    base.module.css → signup.css → disabled.module.css
```

先按源码的导入顺序读。两条路由的基础蓝和禁用灰相同，中间的页面配色不同。

```css
/* base.module.css     */ .ui_base     { background-color: #1e40af; } /* 基础蓝 */
/* sale.css，只有 A     */ .action      { background-color: #047857; } /* 特卖绿 */
/* signup.css，只有 B   */ .action      { background-color: #7c3aed; } /* 报名紫 */
/* disabled.module.css */ .ui_disabled { background-color: #64748b; } /* 禁用灰 */
```

A 上的两个按钮只差一个样式类。

```html
<button class="ui_base action">立即购买</button>
<button class="ui_base action ui_disabled" disabled>已售罄</button>
```

这几条规则都是普通的单类选择器，优先级相同，也没有 `!important` 或层叠层等其他差异。按文档中样式表的位置和文件内的顺序展开规则，**最后一条匹配的声明生效**。因此购买按钮先蓝后绿，禁用按钮还会再变灰。交换 HTML 里的类名顺序不会改变结果。

### 抽走了两段重复代码，也拿走了中间的位置

两条路由都要用基础和禁用态。为了在几行 CSS 里复现公共模块抽取，两个终端都使用这份配置。

```js
optimization: { splitChunks: { minSize: 0 } },
```

两个 `import()` 让路由落在 SplitChunks 默认处理的异步范围内。`minSize: 0` 允许抽取很小的共享模块。开发环境还关闭了懒编译，让构建器一开始就能看见两条路由。浏览器仍然只加载当前路由。

关闭插件时，SplitChunks 把两页共享的规则放进 [701.css](../results/css/global/off/701.css)，[267.css](../results/css/global/off/267.css) 只剩下特卖绿。下面是生产构建的文件名。开发服务器用模块名命名，两种构建的 CSS 内容与顺序相同。初始 HTML 里没有样式表，下面两个链接是 A 的动态导入触发后由 Rspack 运行时插入的。

```html
<link href="./701.css" rel="stylesheet">
<link href="./267.css" rel="stylesheet">
```

```css
/* 701.css */
.ui_base     { background-color: #1e40af; } /* 蓝 */
.ui_disabled { background-color: #64748b; } /* 灰 */

/* 267.css */
.action      { background-color: #047857; } /* 绿 */
```

「已售罄」同时匹配这三条规则。它原本按蓝、绿、灰的顺序取色，现在变成了蓝、灰、绿。**没有丢失任何声明，改变的只有顺序。**

基础蓝和禁用灰写进了同一个文件，特卖绿就无法插在它们之间。

### 开启插件后，公共样式仍然可以复用

把环境变量设为 `CSS_CHUNKING=1`，下面这行代码就会启用插件。SplitChunks 配置保持不变。

```js
plugins: process.env.CSS_CHUNKING === "1" ? [new CssChunkingPlugin()] : [],
```

比较两条路由加载的实际产物，每个方括号代表一个文件。

```text
                共享             页面独有             共享
?page=a   [358.css 基础] → [830.css 特卖] → [425.css 禁用]
?page=b   [358.css 基础] → [961.css 报名] → [425.css 禁用]
```

插件把公共样式拆成了两份。现在两页都能在基础和禁用之间插入自己的配色。对比 [Page A](http://127.0.0.1:8088/global/?page=a) 和 [Page B](http://127.0.0.1:8088/global/?page=b)，只有中间的文件不同。

| 构建方式 | 全部 CSS | 直达 A | A 可用 / 禁用 | B 可用 / 禁用 |
| --- | --- | --- | --- | --- |
| 关闭插件 | 3 份 · 241 B | 2 份 · 201 B | 绿 / **绿** | 紫 / **紫** |
| 开启插件 | 4 份 · 241 B | 3 份 · 201 B | 绿 / 灰 | 紫 / 灰 |

两次构建都已经去重，全部 CSS 都是 241 B，直达 A 都是 201 B。多出来的文件让共享的禁用态可以排到最后。只看文件数和字节数，反而会漏掉这次优化解决的核心问题。

如果遇到这个问题的是 JavaScript，我们通常可以把两个共享模块放进同一个文件，让页面代码在它们之间执行。为什么 JS 做得到？

## 2. JS 有模块工厂和缓存，CSS 的顺序由谁控制？

先把三段样式换成三个会打印日志的 JS 模块。A 希望看到 `base → sale → disabled`。假设 SplitChunks 把 `base` 和 `disabled` 放进 `common.js`，把 `sale` 留在 `a.js`。

### 模块工厂把加载和执行分开

Rspack 可以把模块代码包装成函数。公共 chunk 加载后，会把这些函数交给运行时。这些函数叫 **module factory**。执行公共文件时会运行注册代码，函数体里的业务逻辑可以等到入口需要它时再执行。

```js
// 简化模型。用名字代替模块 ID，省略 chunk 加载协议。
const factories = {
  // common.js 提供两个工厂
  base()     { console.log("base") },
  disabled() { console.log("disabled") },

  // a.js 提供一个工厂
  sale()     { console.log("sale") },
}
```

这时三个工厂都已就绪，还没有一条业务日志。入口可以先调用公共包里的 `base`，再调用本页的 `sale`，最后回到公共包调用 `disabled`。文件怎么分组和模块何时执行可以分开决定。三个模块的代码已经下载好了，这里的延迟执行不需要再发起网络请求。

### 缓存让第二次请求复用第一次的结果

函数本身可以反复调用。假如按钮组件和页面都依赖 `base`，谁来保证它只初始化一次？看运行时查缓存的位置。

```js
const cache = new Map()

function load(id) {
  if (cache.has(id)) return cache.get(id).exports

  const module = { exports: {} }
  cache.set(id, module)
  factories[id](module, module.exports, load)
  return module.exports
}

load("base")      // 执行，打印 base
load("sale")      // 执行，打印 sale
load("base")      // 同一个模块，命中缓存，没有新日志
load("disabled")  // 执行，打印 disabled
```

<!-- runtime-demo -->

工厂提供调用时机，入口和依赖关系决定调用顺序，缓存负责复用。这一结论限定在**同一个运行时、同一个模块 ID、正常初始化**的场景。每次重新加载文档都会创建新的运行时。实际构建还可能把多个 JS 模块合并到同一个作用域里。

### 回到刚才的产物，JS 工厂究竟控制了什么？

打开项目 01 的 [共享 JS](http://127.0.0.1:8080/global/base_module_css-disabled_module_css.js) 和 [main.js](http://127.0.0.1:8080/global/main.js)。前者注册了基础和禁用模块的工厂，后者可以搜索 `__webpack_module_cache__` 和 `__webpack_require__`。上面的打印示例是教学模型，项目里这两个工厂实际导出的是 `ui_base`、`ui_disabled` 等类名。

**读取类名的时机，无法改变外部样式表中声明的位置。** 这两个工厂不会在调用时把蓝色和灰色分别插入页面。颜色声明已经一起写在 [共享 CSS](http://127.0.0.1:8080/global/base_module_css-disabled_module_css.css) 里。

```text
JS   common.js 提供 base 和 disabled 两个调用点
     调用 base → 调用 sale → 调用 disabled

CSS  共享文件内部已经排好 base → disabled
     另一个 <link> 只能放在整份文件之前或之后
```

浏览器会对所有匹配的声明做层叠。即使 JS 运行时已经缓存了模块导出的类名，浏览器也不会按打包器的模块 ID 跳过另一份样式表中的相同规则。

到这里，分包器要回答的问题就更具体了。哪些样式可以一起加载？哪些规则必须分开，才能让其他规则插进来？

## 3. CssChunkingPlugin 怎样从 import 推导分组？

直接把 [a.js](../examples/01-global/a.js) 和 [b.js](../examples/01-global/b.js) 的前三行放在一起。A、B 只替换了中间的配色。

```js
// a.js
import { base } from "./base.module.css"
import "./sale.css"
import { disabled } from "./disabled.module.css"

// b.js
import { base } from "./base.module.css"
import "./signup.css"
import { disabled } from "./disabled.module.css"
```

本例直接写出了全部样式依赖。实际项目中，假如按钮组件自己导入了基础样式，还需要沿着组件的依赖往下看。

### 第一步，记录每个模块在哪里出现、排在第几位

| 输入模块 | A 中的位置 | B 中的位置 | 需要保留的关系 |
| --- | ---: | ---: | --- |
| base.module.css | 1 | 1 | 两页都在配色之前 |
| sale.css | 2 | — | 只在 A 出现 |
| signup.css | — | 2 | 只在 B 出现 |
| disabled.module.css | 3 | 3 | 两页都在配色之后 |

只看「被几条路由使用」，第一行和最后一行完全相同。SplitChunks 可以识别出它们都被 A、B 共享。再看位置，两者之间还有一段每页不同的代码。把它们抽进同一个公共包，就把这个位置封住了。

在这样的简单项目里，手工为基础和禁用态分别配置缓存组也可以得到正确结果。组件被更多路由复用后，要从每条路由的顺序中找出这些限制，才知道哪些模块适合合并。

### 第二步，给同一个 CSS 输入模块安排一个输出位置

如果 A 和 B 总是在两个独立的文档中打开，各自打包一份基础样式也能正确显示。那为什么还要让同一个 CSS 模块只出现在一个 chunk 里？

#### 为什么展开优惠券，购买按钮却变蓝了？

假设特卖页首屏显示「立即购买」，用户展开优惠券时才通过 `import()` 加载领券组件。两个组件都导入了 `base.module.css`，只有购买组件还导入了 `sale.module.css`。

```html
<button class="ui_base ui_sale">立即购买</button>
<button class="ui_base">领取优惠券</button>
```

假设分包时把基础样式分别写进了两个文件。

```css
/* buy.css */
.ui_base { background-color: #1e40af; } /* 基础蓝 */
.ui_sale { background-color: #047857; } /* 特卖绿 */

/* coupon.css */
.ui_base { background-color: #1e40af; } /* 同一份基础蓝 */
```

首屏只有 `buy.css`，绿色排在蓝色之后，「立即购买」是绿色。展开优惠券后，运行时把 `coupon.css` 的链接插在 `buy.css` 之后。**购买按钮的类名没变，最后一条匹配它的规则却变成了领券组件带来的基础蓝。**

如果两个组件的加载次序反过来呢？把样式表按文档中的顺序展开，就能看出区别。

| 样式表顺序 | 匹配「立即购买」的规则 | 立即购买 | 领取优惠券 |
| --- | --- | --- | --- |
| `buy.css` → `coupon.css` | 蓝 → 绿 → 蓝 | 蓝 ✗ | 蓝 ✓ |
| `coupon.css` → `buy.css` | 蓝 → 蓝 → 绿 | 绿 ✓ | 蓝 ✓ |

这里两个组件都用了 CSS Modules。它们引用的是同一个 `base.module.css`，所以拿到的也是同一个局部类名 `ui_base`。即使类名带上哈希，第二份基础样式仍然能匹配购买按钮。

#### 让两个组件引用同一份基础样式

一种分法是把基础蓝单独放进 `base.css`，让 `buy.css` 只保留特卖绿。购买组件先加载 `base.css`，再加载 `buy.css`。展开优惠券时，同一个 Rspack 运行时可以复用已加载的 `base.css`，绿色后面就不会再追加一份蓝色。

**重复的规则不一定会改变颜色，关键在于它再次出现的位置。** 如果允许复制模块，分包器就得考虑哪些组件会一起出现，以及每种加载顺序下的覆盖关系。CssChunkingPlugin 采用了更保守的约束，让参与分组的每个 CSS 输入模块只归属一个 CSS chunk。这个约束也适用于普通 CSS 文件。两个不同模块碰巧写了相同的声明，仍然按两个模块处理。

回到开头的 A、B 两条路由。插件按模块标识记录分组结果。处理完 `base.module.css` 后，就把它从待分组的集合中移除。两条路由都引用分配给它的那一份文件。禁用态同理。

```text
输入     A  base → sale   → disabled
         B  base → signup → disabled

分组     ① base    ② sale    ③ signup    ④ disabled

引用     A  ① → ② → ④
         B  ① → ③ → ④
```

现在每个模块都只输出了一次。只要满足这个条件，任意两个模块都能合并吗？

### 第三步，检查合并会把哪些规则带给谁

假如把特卖和报名两份配色合并成一个文件，文件里会出现以下两条规则。

```css
/* 假设把两页的配色放在同一文件 */
.action { background-color: #047857; } /* A */
.action { background-color: #7c3aed; } /* B */
```

A 没有导入报名页的 CSS，却随公共文件拿到了第二条 `.action`。两条都能命中购买按钮，所以按钮变紫。把顺序调过来又会让 B 变绿。对这两个全局文件，插件需要保留各自的使用范围。

再看项目 02，把两页的配色改成 CSS Modules。

```js
// examples/02-local/a.js
import { base } from "./base.module.css"
import { sale } from "./sale.module.css"
import { disabled } from "./disabled.module.css"

document.querySelector("main").innerHTML = `
  <button class="${base} ${sale}">立即购买</button>
  <button class="${base} ${sale} ${disabled}" disabled>已售罄</button>
`
```

[开启插件的 A](http://127.0.0.1:8088/local/?page=a) 和 [B](http://127.0.0.1:8088/local/?page=b) 现在共用一份 `820.css`。A 的按钮有 `ui_sale`，没有 `ui_signup`。它下载了报名紫，紫色却匹配不到它。禁用灰仍然在两种配色之后。

| 页面配色 | 插件生成的 CSS | 直达 A | 代价 |
| --- | --- | --- | --- |
| 两页都用全局类名 | 4 份 | 3 份，201 B | 独立配色需要单独引用 |
| 两页各用局部类名 | 1 份 | 1 份，245 B | A 还加载了 B 的局部规则 |

同样是局部配色，项目 02 关闭插件时 A 为 202 B。开启后多出的 43 B 正是 B 的局部配色。这是本例减少文件数的代价。

上面三步是理解结果的方法。实现中，插件先收集原始 chunk 的有序 CSS 模块和位置，再从尚未分配的模块中挑选合并候选，检查顺序、全局样式的使用范围和大小限制，最后把原 chunk 对模块的引用换成对新 CSS chunk 的引用。考虑把禁用态接到基础样式后面。对需要在它们中间插入报名紫的路由，原来的第 1 位和第 3 位并不相邻。`strict` 会检查候选模块在相关序列里的位置，拒绝这种跳过中间规则的拼接。默认模式（loose）根据模块的相对顺序推断依赖，合并时检查推断出的依赖，可能漏掉某条路由的顺序要求。下一组例子就会遇到这种情况。

## 4. 哪些问题还会发生，为什么？

### 混合样式需要更严格的顺序检查

项目 03 只把 A 改为局部配色，B 继续使用全局 `.action`。B 的源码没有变。直接比较 [关闭插件的 B](http://127.0.0.1:8080/mixed/?page=b) 和 [开启插件的 B](http://127.0.0.1:8088/mixed/?page=b)，观察「名额已满」。

| B 单独打开 | 实际文件分组 | 禁用按钮 |
| --- | --- | --- |
| 关闭插件 | [基础 · 禁用] → [报名] | 紫 ✗ |
| 开启插件，strict | [基础 · 局部特卖] → [报名] → [禁用] | 灰 ✓ |

这里的开关启用 `new CssChunkingPlugin({ strict: true })`。为什么要显式写上 `strict`？在 Rspack 2.3.7 上，去掉这个选项后，默认模式仍可能把禁用灰和基础样式放在第一份文件里。即使 A 的局部配色匹配不到 B，最后加载的报名紫也会覆盖禁用灰。

严格保序让报名紫回到了禁用灰之前。B 仍然会下载 A 的局部配色。保住顺序和避免额外下载是两个不同目标。

<!-- scope-demo -->

### 相反的顺序无法写进同一份共享文件

项目 04 再去掉基础和禁用态，只保留两个局部类。两条路由都把 `ui_sale ui_signup` 同时写在一个按钮上，仅调换导入顺序。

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

完整源码在 `examples/`，CSS 产物在 `results/css/`，逐页实测记录在 `results/rspack-results.json`。JS 模块调用、展开优惠券和合并两页配色是用于解释原理的假设场景，未计入 Rspack 构建结果。
