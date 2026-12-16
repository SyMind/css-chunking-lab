# 为什么 CSS 需要单独的分包算法？

**CssChunkingPlugin 设计 · 第一篇**

打开促销页，普通价是绿色。切到会员页，再回到促销页，普通价却成了红色。刷新一下，又绿了。

用 Rspack 把同一份代码构建两次，第二次只多加一个 `CssChunkingPlugin`。普通价恢复正常了，可是进入会员页时，另一行贵宾价却变错了。

这两处变化都能从分包结果里找到线索。我们先看输入，再逐个展开浏览器实际加载的 CSS 文件。

## 1. 用两个动态入口模拟切页

整个应用只有一个 HTML 文档。点击按钮时，JavaScript 通过 `import()` 加载对应模块，替换页面上的两行价格。样式表的加载和复用都交给 Rspack 生成的运行时。

```js
// index.js，省略按钮绑定和 DOM 更新
const load = {
  a: () => import("./a.js"),
  b: () => import("./b.js"),
}
```

A 是促销页，B 是会员页。它们共用基础和贵宾主题，只有中间的样式不同。

```js
// a.js
import "./base.css"
import "./sale.css"
import "./theme.css"
export const priceClass = "price sale"
```

```js
// b.js
import "./base.css"
import "./member.css"
import "./theme.css"
export const priceClass = "price member"
```

四个输入模块各有一条规则。

```css
/* base.css   */ .price  { color: red; }
/* sale.css   */ .sale   { color: green; }
/* member.css */ .member { color: orange; }
/* theme.css  */ .vip    { color: blue; }
```

以 A 为例，两行价格只相差一个 `vip` 类。

```html
<p class="price sale">普通价 ¥99</p>
<p class="price sale vip">贵宾价 ¥79</p>
```

四条规则都是普通的单类选择器，来源、重要性和优先级相同，没有层叠层等其他区别。对于同一元素的 `color`，最后一条匹配的声明生效。

| 页面 | 普通价命中的规则 | 贵宾价命中的规则 |
| --- | --- | --- |
| A · 促销页 | 红 → **绿** | 红 → 绿 → **蓝** |
| B · 会员页 | 红 → **橙** | 红 → 橙 → **蓝** |

后面的例子都可以用同一种方法读。按 `<link>` 在文档中的位置把 CSS 文件依次展开，划掉不匹配当前元素的规则，再看最后一个颜色。这里的顺序由样式表位置和文件内部的规则顺序决定。交换 HTML 中的类名顺序不会改变结果。

## 2. 只切换 CssChunkingPlugin，产物有什么区别？

两次构建都使用 Rspack 2.3.7 的原生 CSS、生产模式和默认 SplitChunks 配置。为方便阅读，关闭压缩。下面是唯一影响分包的配置差异。

```diff
 plugins: [
   new rspack.HtmlRspackPlugin({ template: "./index.html" }),
+  new rspack.experiments.CssChunkingPlugin(),
 ]
```

### 关闭插件，每个页面带一套完整样式

在这个小例子里，默认 SplitChunks 没有抽走共享的 CSS。下文一对方括号代表一份输出文件，里面按出现顺序写出原始模块名。

```text
a.css   [ base · sale   · theme ]
b.css   [ base · member · theme ]
```

第一次打开 A，只需加载 a.css，普通价是绿色。现在点击 B，再返回 A。

| 操作 | 样式表顺序 | 当前普通价命中的规则 | 结果 |
| --- | --- | --- | --- |
| 打开 A | a.css | base → sale | 绿 |
| 进入 B | a.css → b.css | base → base → member | 橙 |
| 回到 A | a.css → b.css | base → sale → base | **红 ✗** |

返回时，A 的元素已经重新创建。B 的 `.member` 匹配不到它，但 **b.css 里还有一份 `.price`**。这条红色规则在 `.sale` 后面。再次导入 A 时，运行时复用已加载的文件，a.css 仍然排在前面。

这说明重复的代价不止是多传几行 CSS。相同规则如果出现在新的位置，就有机会再次覆盖前面的声明。

### 开启插件，两页共享同一份基础样式

下面是本次构建的真实文件名。数字是 chunk ID，其他版本或工程的编号可能不同。

| 文件 | 内容 | 使用页面 |
| --- | --- | --- |
| `254.css` | base · 红 | A、B |
| `216.css` | sale · 绿 | A |
| `873.css` | member · 橙 | B |
| `52.css` | theme · 蓝 | A、B |

按两个页面分别直达时的引用顺序展开，可以看到中间的文件不同。

```text
A    254.css → 216.css → 52.css    [ base ] → [ sale   ] → [ theme ]
B    254.css → 873.css → 52.css    [ base ] → [ member ] → [ theme ]
```

现在再走一次 A → B → A。第一次有了 base、sale、theme，进入 B 时只需追加 member。回到 A 时，member 匹配不到普通价，base 也没有第二份。最后命中的规则又是 sale，普通价恢复绿色。

这就是**模块唯一性**在本例中的价值。同一个 CSS 输入模块只归属一份输出文件，多个加载它的页面共用这份文件。这里的模块也包括普通 CSS 文件。CSS Modules 的局部类名解决的是另一个问题，它限制哪些元素能匹配这条规则。

### 文件变多了，为什么总体积却变小了？

| 本次生产构建 | 关闭插件 | 开启插件 | 变化 |
| --- | ---: | ---: | ---: |
| 全部 CSS 文件数 | 2 | 4 | +2 |
| 输入模块在产物中的出现次数 | 6 | 4 | −2 |
| 全部 CSS 原始字节 | 147 B | 100 B | −47 B |
| 直达 A 引用的文件数 | 1 | 3 | +2 |
| 直达 A 的 CSS 原始字节 | 72 B | 72 B | 0 B |
| A → B 新增的 CSS 原始字节 | 75 B | 28 B | −47 B |

少掉的 47 B 恰好是第二份 base 和 theme。A 首次打开仍然需要同样的三条规则，节省发生在接着进入 B 的时候。这里统计的是未压缩文件字节，不包含网络开销。

如果把 base 和 theme 打进同一个公共文件，能否既消除重复，又把每页的引用从 3 份降到 2 份？

## 3. 为什么 SplitChunks 抽出公共包还不够？

再做一个独立对照。关闭 CssChunkingPlugin，给通用 SplitChunks 配置一条显式的缓存组规则。两个页面都需要的 CSS 放进 common.css。

```js
optimization: {
  splitChunks: {
    cacheGroups: {
      default: false,
      defaultVendors: false,
      commonCSS: {
        test: /\.css$/,
        chunks: "all",
        minChunks: 2,
        name: "common",
        enforce: true,
      },
    },
  },
}
```

本次确实只生成三份 CSS，合计也是 100 B。这里要区分默认行为和手动配置，下面这个结果来自上面的强制抽取规则。

```text
common.css    [ base · theme ]
a.css         [ sale ]
b.css         [ member ]
```

先看刚打开 A 时的两行价格。普通价要绿，sale 必须排在 base 之后。贵宾价要蓝，sale 又必须排在 theme 之前。

| A 的文件顺序 | 展开后的规则 | 普通价应为绿 | 贵宾价应为蓝 |
| --- | --- | --- | --- |
| common.css → a.css，实测 | base → theme → sale | 绿 ✓ | 绿 ✗ |
| a.css → common.css，手动交换 | sale → base → theme | 红 ✗ | 蓝 ✓ |
| 插件把公共模块拆开 | base → sale → theme | 绿 ✓ | 蓝 ✓ |

<!-- split-demo -->

**一旦把 base 和 theme 封进同一个文件，sale 就失去了插在两者中间的位置。** 调换文件只能把 sale 移到最前或者最后。

为什么 JavaScript 往往可以这样抽取？典型的 Rspack JavaScript chunk 将模块工厂注册到运行时，运行时仍能按依赖执行顺序，先调用一个公共模块，再调用页面模块，最后调用另一个公共模块。独立 CSS 文件生效时，文件中的规则一起参与层叠，浏览器没有保留这样的模块调用点。

`minChunks: 2` 能找到两页共用的模块。要判断它们能不能合并，还得知道其他模块是否必须排在它们中间。手工给基础和主题分别配置缓存组也可以保留这个位置。CSS 专用算法需要从各个入口的顺序中自动发现这种限制。

## 4. 为什么每页单独打开正确，切过去却仍然排错？

回到开启插件的结果。刚才我们只验证了返回 A 后普通价恢复绿色。再看中间那一步，**从 A 进入 B 时，贵宾价应该是什么颜色？**

```text
直接打开 B    [ base ] → [ member ] → [ theme ]
从 A 进入 B   [ base ] → [ sale ] → [ theme ] → [ member ]
```

在第二行划掉 B 不匹配的 sale，剩下 base → theme → member。最后命中的是橙色的 member。同一份 B 页面，直达时贵宾价是蓝色，从 A 进入时却是橙色。

这里有两种顺序。构建器为单独打开 B 保留了正确的加载顺序。切换页面时，运行时复用了之前加载的 theme，只把新来的 member 加到末尾。它们在文档里的实际顺序就变了。

<!-- navigation-demo -->

把四组实测放在一起，每格先列普通价，再列贵宾价。

| Rspack 配置 | 直达 A | A → B | A → B → A |
| --- | --- | --- | --- |
| 预期 | 绿 / 蓝 | 橙 / 蓝 | 绿 / 蓝 |
| 默认 SplitChunks，关闭插件 | 绿 / 蓝 | 橙 / 蓝 | **红** / 蓝 |
| 默认 SplitChunks，开启插件 | 绿 / 蓝 | 橙 / **橙** | 绿 / 蓝 |
| 默认 SplitChunks，开启 strict | 绿 / 蓝 | 橙 / **橙** | 绿 / 蓝 |
| 单独强制抽 common.css | 绿 / **绿** | 橙 / **橙** | 绿 / **绿** |

`strict: true` 加强构建时的顺序约束。本例中它与插件默认模式产生相同的 CSS 文件和顺序。它不会在切页时主动移动已挂载的样式表。

如果只在往返结束后截图，就会漏掉进入 B 时的错误。反过来走 B → A → B 也能复现，进入 A 时贵宾价变成绿色。

### 为什么运行时不能直接卸载上一页的 CSS？

这段示例代码明确把 A 换成了 B，打包器看到的却只是两次动态导入。类似的导入也可能表示在 A 上方打开一个弹窗 B，背景里的 A 仍然需要自己的样式。

即使没有重复模块，旧文件里的全局选择器也可能继续匹配新元素。框架或应用知道哪些界面还在显示，才能决定哪些样式应该保留、停用或重新排序。普通的 `import()` 不承诺重放先前的样式副作用。

## 5. 怎样验收一次 CSS 分包优化？

看到「刷新正确、切页错误」时，可以从最先发生差异的那一步查起。

| 现象 | 先检查什么 | 本例中的原因 |
| --- | --- | --- |
| 首次打开就错 | 按文件顺序展开规则 | common.css 把两个公共模块封在一起 |
| 第一次正确，返回时错 | 是否出现了同一模块的第二份副本 | b.css 再次写入了 base |
| 模块唯一，直达正确，切页仍错 | 比较直达和切换后的实际样式表顺序 | 已加载的 theme 仍排在 member 前面 |

对构建器，先检查每个页面是否能组合出所需的规则顺序，再比较文件数、重复字节和额外加载。对应用，还要分别测试直达、双向切换和返回。一次只改变一个条件，才能把每个错误追溯到具体的文件和规则。

下一篇要回答的问题是，当两个入口变成几十个、四个 CSS 模块变成几千个时，怎样自动找出可以合并的模块，同时给必须插在中间的样式保留位置？

---

### 实验与源码

运行 `npm run reproduce` 可重建四种 Rspack 产物、重新采集 Chrome 计算样式并更新交互文档。入口与配置在 `examples/rspack/`，原始 CSS 快照在 `results/css/`，每次点击后的文件顺序和颜色在 `results/rspack-results.json`。交换公共包位置是交互演示中的手动推演。

检查的是同一文档内串行动态导入完成后的结果。示例只用普通单类选择器，没有测试并发显示多个页面、切换中间帧或加载性能。
