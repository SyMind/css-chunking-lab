# 为什么 CSS 需要单独的分包算法？

**CssChunkingPlugin 设计 · 第一篇**

特卖页上，「立即购买」是绿色，「已售罄」是灰色。为了让两个页面复用按钮样式，我们把共享的 CSS 抽到了一个公共包。刷新特卖页，两个按钮都变绿了。

## 1. 从一个变绿的禁用按钮看分包产物

在仓库根目录运行 `pnpm install` 和 `pnpm dev`。依次打开下面三份 **Page A**，点页面底部的文件名查看 CSS。每次都会加载独立的 HTML，不需要先访问另一个页面。

1. [默认 SplitChunks](http://127.0.0.1:8080/global/off/a.html) 只引用 `a.css`。记住两个按钮的颜色。
2. [SplitChunks 强制抽公共包](http://127.0.0.1:8080/global/common/a.html) 先引用 `common.css`，再引用 `a.css`。「已售罄」仍然无法点击，背景却成了绿色。
3. [开启 CssChunkingPlugin](http://127.0.0.1:8080/global/on/a.html) 引用了三份 CSS。「已售罄」恢复灰色。多出来的那个文件，给哪条规则留出了位置？

<!-- split-demo -->

### 先把两页的 CSS 展开

[项目 01 的配置](../examples/01-global/rspack.config.cjs) 有两个入口。A 是特卖页，B 是报名页。它们共用按钮的基础样式和禁用态，各自提供一种页面配色。

```text
A    base.module.css → sale.css   → disabled.module.css
B    base.module.css → signup.css → disabled.module.css
```

先看默认 SplitChunks 的产物。在这个小例子里，共享样式没有被抽走，两个页面各拿到一份完整的 CSS。打开 [a.css](../results/css/global/off/a.css) 和 [b.css](../results/css/global/off/b.css)，下面只保留决定背景色的声明。

```css
/* a.css */
.ui_base     { background-color: #1e40af; } /* 基础蓝 */
.action      { background-color: #047857; } /* 特卖绿 */
.ui_disabled { background-color: #64748b; } /* 禁用灰 */
```

```css
/* b.css */
.ui_base     { background-color: #1e40af; } /* 基础蓝 */
.action      { background-color: #7c3aed; } /* 报名紫 */
.ui_disabled { background-color: #64748b; } /* 禁用灰 */
```

A 上的两个按钮只差一个样式类。

```html
<button class="ui_base action">立即购买</button>
<button class="ui_base action ui_disabled" disabled>已售罄</button>
```

这几条规则都是普通的单类选择器，优先级相同，也没有 `!important` 或层叠层等其他差异。按文档中样式表的位置和文件内的顺序展开规则，**最后一条匹配的声明生效**。因此购买按钮先蓝后绿，禁用按钮还会再变灰。交换 HTML 里的类名顺序不会改变结果。

### 抽走了两段重复代码，也拿走了中间的位置

在两份产物里，第一条和最后一条完全相同。于是我们给 SplitChunks 手动配置一个缓存组，把两个入口都使用的 CSS 收进 `common.css`。

```js
// examples/01-global/rspack.config.cjs 中的 common 配置
css: {
  test: /\.css$/,
  chunks: "all",
  minChunks: 2,
  name: "common",
  enforce: true,
}
```

此时 A 的 HTML 和 CSS 可以连起来读。注意同名的 [a.css](../results/css/global/common/a.css) 只剩下特卖绿，另外两条规则进了 [common.css](../results/css/global/common/common.css)。

```html
<link href="./common.css" rel="stylesheet">
<link href="./a.css" rel="stylesheet">
```

```css
/* common.css */
.ui_base     { background-color: #1e40af; } /* 蓝 */
.ui_disabled { background-color: #64748b; } /* 灰 */

/* a.css */
.action      { background-color: #047857; } /* 绿 */
```

「已售罄」同时匹配这三条规则。它原本按蓝、绿、灰的顺序取色，现在变成了蓝、灰、绿。**没有丢失任何声明，改变的只有顺序。**

把两个 `<link>` 交换一下呢？禁用灰回到了最后，但基础蓝也跑到了特卖绿之后。「立即购买」又变成了蓝色。

| A 的文件顺序 | 展开后的规则 | 立即购买 | 已售罄 |
| --- | --- | --- | --- |
| 公共包在前，实测 | 蓝 → 灰 → 绿 | 绿 ✓ | 绿 ✗ |
| 公共包在后，手动交换 | 绿 → 蓝 → 灰 | 蓝 ✗ | 灰 ✓ |
| 基础和禁用分开 | 蓝 → 绿 → 灰 | 绿 ✓ | 灰 ✓ |

### 开启插件后，公共样式仍然可以复用

移除强制抽取配置，回到默认 SplitChunks，再加上 `new CssChunkingPlugin()`。比较两份 HTML 引用的实际产物。方括号各代表一个文件，数字来自 Rspack 2.3.7 的生产构建。开发服务器用模块名命名，顺序相同。

```text
                共享             页面独有             共享
a.html    [358.css 基础] → [830.css 特卖] → [425.css 禁用]
b.html    [358.css 基础] → [961.css 报名] → [425.css 禁用]
```

插件把公共样式拆成了两份。现在两页都能在基础和禁用之间插入自己的配色。对比 [Page A](http://127.0.0.1:8080/global/on/a.html) 和 [Page B](http://127.0.0.1:8080/global/on/b.html)，只有中间的文件不同。

| 构建方式 | 全部 CSS | 直达 A | A 可用 / 禁用 | B 可用 / 禁用 |
| --- | --- | --- | --- | --- |
| 默认 SplitChunks | 2 份 · 402 B | 1 份 · 201 B | 绿 / 灰 | 紫 / 灰 |
| 强制抽一个公共包 | 3 份 · 241 B | 2 份 · 201 B | 绿 / **绿** | 紫 / **紫** |
| 默认 SplitChunks 加插件 | 4 份 · 241 B | 3 份 · 201 B | 绿 / 灰 | 紫 / 灰 |

去掉重复的基础和禁用态，整个构建少了 161 B。首次打开 A 依旧需要同样的三段规则，字节数没变，样式表数量却从 1 增加到 3。这里比较的是未压缩 CSS 文件大小，无法据此判断加载速度。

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

工厂提供调用时机，入口和依赖关系决定调用顺序，缓存负责复用。这一结论限定在**同一个运行时、同一个模块 ID、正常初始化**的场景。两个独立 HTML 各自有自己的运行时。实际构建还可能把多个 JS 模块合并到同一个作用域里。

### 回到刚才的产物，JS 工厂究竟控制了什么？

打开项目 01 的 [common.js](http://127.0.0.1:8080/global/common/common.js) 和 [a.js](http://127.0.0.1:8080/global/common/a.js)。前者注册了基础和禁用模块的工厂，后者可以搜索 `__webpack_module_cache__` 和 `__webpack_require__`。上面的打印示例是教学模型，项目里这两个工厂实际导出的是 `ui_base`、`ui_disabled` 等类名。

**读取类名的时机，无法改变外部样式表中声明的位置。** 这两个工厂不会在调用时把蓝色和灰色分别插入页面。颜色声明已经一起写在 [common.css](http://127.0.0.1:8080/global/common/common.css) 里。

```text
JS   common.js 提供 base 和 disabled 两个调用点
     调用 base → 调用 sale → 调用 disabled

CSS  common.css 内部已经排好 base → disabled
     另一个 <link> 只能放在整份文件之前或之后
```

浏览器会对所有匹配的声明做层叠。它没有按打包器模块 ID 跳过第二份规则的机制。假如把两份含有基础蓝的文件放进同一个文档，展开后得到「基础蓝 → 特卖绿 → 基础蓝」，最后那份蓝色仍然可以覆盖绿色。即使文件来自浏览器缓存，规则在文档中的位置依然重要。

到这里，分包器要回答的问题就更具体了。哪些样式可以一起加载？哪些规则必须分开，才能让其他规则插进来？

## 3. CssChunkingPlugin 怎样从 import 推导分组？

回到项目 01。组件内部导入基础样式，调用方先导入组件，再导入页面配色，最后导入禁用态。

```js
// Button.js
import { base } from "./base.module.css"

// a.js
import { Button } from "./Button.js"
import "./sale.css"
import { disabled } from "./disabled.module.css"

// b.js
import { Button } from "./Button.js"
import "./signup.css"
import { disabled } from "./disabled.module.css"
```

这里说的导入顺序包括组件内部的传递依赖。把三个文件的依赖展开，就能得到两个入口各自期望的 CSS 顺序。

### 第一步，记录每个模块在哪里出现、排在第几位

| 输入模块 | A 中的位置 | B 中的位置 | 需要保留的关系 |
| --- | ---: | ---: | --- |
| base.module.css | 1 | 1 | 两页都在配色之前 |
| sale.css | 2 | — | 只在 A 出现 |
| signup.css | — | 2 | 只在 B 出现 |
| disabled.module.css | 3 | 3 | 两页都在配色之后 |

只看「被几个入口使用」，第一行和最后一行完全相同。这正是 `minChunks: 2` 能选中它们的原因。再看位置，两者之间还有一段每页不同的代码。一个固定名字的公共包把这个位置封住了。

在这样的简单项目里，手工为基础和禁用态分别配置缓存组也可以得到正确结果。组件被更多入口复用后，要从每个入口的顺序中找出这些限制，才知道哪些模块适合合并。

### 第二步，给同一个 CSS 输入模块安排一个输出位置

插件按模块标识记录分组结果。处理完 `base.module.css` 后，就把它从待分组的集合中移除。遇到另一个需要它的入口时，直接引用已经分好的文件。禁用态同理。最后把原来每个入口的模块序列换成文件序列。

```text
输入     A  base → sale   → disabled
         B  base → signup → disabled

分组     ① base    ② sale    ③ signup    ④ disabled

引用     A  ① → ② → ④
         B  ① → ③ → ④
```

这里的「模块唯一」指同一个输入模块在这次分组里只有一个归属。它也适用于普通 CSS 文件。两个不同的源文件恰好写了相同的声明，仍然可以是两个模块。**CSS Modules** 则是另一件事，它通过局部类名限制选择器能匹配哪些元素。

两个独立页面原本各带一份基础样式，显示也正确。唯一归属让它们能复用同一份产物，并减少同一模块被重复插入不同位置的机会。要保持正确的颜色，还得检查顺序和作用范围。

### 第三步，检查合并会把哪些规则带给谁

再试一次 [把全部 CSS 合并](http://127.0.0.1:8080/global/all/a.html)。这次没有重复模块，禁用灰也排在最后。为什么「立即购买」还是错了？

```css
/* all.css 中连续的两条全局规则 */
.action { background-color: #047857; } /* A */
.action { background-color: #7c3aed; } /* B */
```

A 没有导入报名页的 CSS，却随公共文件拿到了第二条 `.action`。两条都能命中购买按钮，所以按钮变紫。把顺序调过来又会让 B 变绿。对这两个全局文件，插件需要保留各自的使用范围。

再看项目 02，把两页的配色改成 CSS Modules。

```js
// examples/02-local/a.js
import { Button } from "./Button.js"
import { sale } from "./sale.module.css"
import { disabled } from "./disabled.module.css"

Button("立即购买", sale)
Button("已售罄", sale + " " + disabled, true)
```

[开启插件的 A](http://127.0.0.1:8080/local/on/a.html) 和 [B](http://127.0.0.1:8080/local/on/b.html) 现在共用一份 `820.css`。A 的按钮有 `ui_sale`，没有 `ui_signup`。它下载了报名紫，紫色却匹配不到它。禁用灰仍然在两种配色之后。

| 页面配色 | 插件生成的 CSS | 直达 A | 代价 |
| --- | --- | --- | --- |
| 两页都用全局类名 | 4 份 | 3 份，201 B | 独立配色需要单独引用 |
| 两页各用局部类名 | 1 份 | 1 份，245 B | A 还加载了 B 的局部规则 |

同样是局部配色，项目 02 关闭插件时 A 为 202 B。开启后多出的 43 B 正是 B 的局部配色。这是本例减少文件数的代价。

上面三步是理解结果的方法。实现中，插件先收集原始 chunk 的有序 CSS 模块和位置，再从尚未分配的模块中挑选合并候选，检查顺序、全局样式的使用范围和大小限制，最后把原 chunk 对模块的引用换成对新 CSS chunk 的引用。考虑把禁用态接到基础样式后面。对需要在它们中间插入报名紫的入口，原来的第 1 位和第 3 位并不相邻。`strict` 会检查候选模块在相关序列里的位置，拒绝这种跳过中间规则的拼接。默认模式（loose）根据模块的相对顺序推断依赖，合并时检查推断出的依赖，可能漏掉某个入口的顺序要求。下一组例子就会遇到这种情况。

## 4. 哪些问题还会发生，为什么？

### 默认模式可能改变某个入口的顺序

项目 03 只把 A 改为局部配色，B 继续使用全局 `.action`。B 的源码没有变。请直接打开 [默认插件下的 B](http://127.0.0.1:8080/mixed/on/b.html)，检查「名额已满」。

| B 单独打开 | 实际文件分组 | 禁用按钮 |
| --- | --- | --- |
| 关闭插件 | [基础 · 报名 · 禁用] | 灰 ✓ |
| 默认插件 | [基础 · 局部特卖 · 禁用] → [报名] | 紫 ✗ |
| 开启 strict | [基础 · 局部特卖] → [报名] → [禁用] | 灰 ✓ |

B 没有 `ui_sale` 类，局部特卖绿不会命中。把它从第二行划掉，剩下的顺序是基础、禁用、报名。默认模式允许的合并把禁用灰提前封进了第一份文件。

[开启 strict](http://127.0.0.1:8080/mixed/strict/b.html) 后，禁用态独立输出，报名紫才能排回中间。B 仍然会加载 A 的局部配色。保住顺序和避免额外下载是两个不同目标。

<!-- scope-demo -->

### 相反的顺序无法写进同一份共享文件

项目 04 再去掉基础和禁用态，只保留两个局部类。两个入口都把 `ui_sale ui_signup` 同时写在一个按钮上，仅调换导入顺序。

```text
A    sale.module.css   → signup.module.css    绿 → 紫
B    signup.module.css → sale.module.css      紫 → 绿
```

项目 02 的按钮只匹配其中一种配色，这里两条都匹配。一个共享文件只能选一种内部顺序。无论选哪种，都有一个入口的颜色会错。

看 [B 的原始顺序](http://127.0.0.1:8080/reversed/off/b.html)，按钮是绿的。改为 [强制抽公共包](http://127.0.0.1:8080/reversed/common/b.html) 或 [默认插件](http://127.0.0.1:8080/reversed/on/b.html)，本次构建都报告 `Conflicting order`，B 也变成了紫色。

打开 strict 下的 [A](http://127.0.0.1:8080/reversed/strict/a.html) 和 [B](http://127.0.0.1:8080/reversed/strict/b.html)。它们分别引用 `480.css → 45.css` 和 `45.css → 480.css`。两页共享完全相同的文件，靠不同的引用顺序得到各自的颜色。这里想同时保留两种顺序，就得放弃合成一份。

### 分包器无法替应用决定级联意图

即使每个入口的导入顺序都被完整保留，如果源码本来就让页面配色排在禁用态之后，灰色依然会输。选择器优先级、`!important`、层叠层或全局选择器也可能改变结果。组件库需要在样式里明确哪些状态优先。分包器无法从文件名推断产品希望哪个按钮变灰。

### 独立页面正确，同一文档内切换仍可能出错

前面的 A、B 都有自己的 HTML。假如改用动态导入，A 已经加载了「基础 → 特卖 → 禁用」，进入 B 时运行时复用了基础和禁用，只追加报名样式，文档里的顺序就可能变成下面这样。

```text
直达 B             基础 → 报名 → 禁用
从 A 追加 B 的样式  基础 → 特卖 → 禁用 → 报名
```

即便 B 的入口清单正确，已经挂载的禁用态也没有自动移到最后。动态导入还可能意味着在 A 上方打开一个弹窗，A 的界面仍在使用。构建器仅凭一次 `import()` 无法知道哪些旧样式应该卸载、保留或重排。这里是运行时推演，四个独立入口项目没有测试站内导航。

回到最初那个变绿的按钮。排查时，先看页面是否加载了不该出现的规则，再按实际 `<link>` 顺序找出最后生效的声明。如果只有切页才错，就把直达和切换后的样式表逐项对照。确认颜色正确后，再比较全站重复字节、单页加载量和文件数。

---

### 实验与源码

在仓库根目录执行 `pnpm dev` 启动四个项目。开发服务运行时，另开终端执行 `npm run check:dev`，可核对各页的样式表内容、顺序和按钮颜色。执行 `npm run reproduce` 可以重建 17 组生产配置并用 Chrome 验证 34 个独立页面。

完整源码在 `examples/`，CSS 产物在 `results/css/`，逐页实测记录在 `results/rspack-results.json`。文中的「交换公共包位置」和 JS 模块调用过程用于解释机制，未计入 Rspack 构建结果。
