# 为什么 CSS 需要单独的分包算法？

**CssChunkingPlugin 设计 · 第一篇**

打开促销页，普通价是绿色。点进会员页，再点链接回到促销页，价格变成了红色。刷新一下，又绿了。

两次看到的都是同一个页面。组件没有改，类名没有改，连 CSS 文件的内容都没改。变的是浏览器里多了一份样式表。

我们用一个真实的 Next.js App Router 小应用来追踪这个问题。先看看 CSS 分包怎样修复普通价，再试着用 Rspack 的 SplitChunks 抽取公共样式。最后看同一页上的另一行价格，它会让我们看清构建器能保证的顺序到哪里为止。

## 1. 从 App Router 的两个页面开始

商店有两个页面，共用一个根布局。A 是促销页，B 是会员页。每页都展示普通价和贵宾价。

| 页面 | 普通价 ¥99 | 贵宾价 ¥79 |
| --- | --- | --- |
| A · 促销页 | 绿色，跟随促销样式 | 蓝色，跟随贵宾主题 |
| B · 会员页 | 橙色，跟随会员样式 | 蓝色，跟随贵宾主题 |

先看 A。它按顺序导入基础样式、促销样式，最后导入贵宾主题。

```jsx
// app/a/page.js
import Link from 'next/link'
import '../base.css'
import './sale.css'
import '../theme.css'

export default function Page() {
  return (
    <main>
      <p className="price sale">普通价 ¥99</p>
      <p className="price sale vip">贵宾价 ¥79</p>
      <Link href="/b" prefetch={false}>去会员页</Link>
    </main>
  )
}
```

B 的结构相同，只把 `sale.css` 和类名 `sale` 换成 `member.css` 和 `member`，链接指回 A。整个应用的样式只有这四条。

```css
/* base.css   */ .price  { color: red; }
/* sale.css   */ .sale   { color: green; }
/* member.css */ .member { color: orange; }
/* theme.css  */ .vip    { color: blue; }
```

这里刻意使用简单的全局类选择器。四条规则来自同一来源，没有 `!important` 或层叠层，选择器优先级也相同。对于同一个元素的 `color`，最后一条匹配的声明生效。

所以 A 的普通价依次匹配红、绿，最后是绿。贵宾价多匹配一条蓝，最后是蓝。把 HTML 的类名从 `price sale` 改成 `sale price` 不会影响结果。

**判断颜色时，可以把多份样式表想象成一份长文件。** 按它们在文档中的位置依次展开，划掉不匹配当前元素的规则，再看最后一个颜色。网络响应先后不会改变已经排好的样式表位置。

### 为什么切换页面后，旧样式还在？

两个页面和根布局都是 Server Components。首次打开 A，浏览器收到 HTML。点击同一根布局下的 `<Link>` 时，App Router 可以取回 RSC 数据并更新现有页面，浏览器继续使用原来的 `document`。

这次实测关闭了预取，A → B → A 发出一次 HTML 文档请求和两次 RSC 请求。整个过程里，旧页面的样式表都留在 `<head>`。刷新则会创建新文档，旧样式表随之消失。

这正是开头那个现象需要的条件。现在看看浏览器究竟留下了什么。

## 2. CSS Chunking 解决了什么？

先只盯着 A 的**普通价**，它是一个带有 `price sale` 两个类的元素。

下文把每份输入 CSS 称为一个模块，用一对方括号表示构建器打包在一起的一份 CSS 文件，也就是本例中的一个 CSS chunk。括号里写的是模块名，按文件内部顺序排列。

### 关闭分包优化，基础样式出现了两次

先用 Next.js 的 webpack 生产构建，将 `experimental.cssChunking` 设为 `false`。省略哈希后，两份实际产物可以写成这样。

```text
A.css    [ base · sale   · theme ]
B.css    [ base · member · theme ]
```

直接打开任一页面都正确。问题出在往返之后。

| 操作 | 文档中的文件顺序 | 当前普通价命中的规则 | 颜色 |
| --- | --- | --- | --- |
| 打开 A | A.css | base → sale | 绿 |
| 点进 B | A.css → B.css | base → base → member | 橙 |
| 回到 A | A.css → B.css | base → sale → base | **红** |

最后一步最容易看错。B 的 `.member` 匹配不到 A 的普通价，但 **B.css 里还有一份 `.price`**。它排在 A 的 `.sale` 后面，把普通价改回了红色。返回 A 时，浏览器中已经有 A.css，框架复用了它，文件位置保持不变。

这就是为什么重复 CSS 比多下载一些字节更麻烦。即便基础样式的内容一字不差，第二份副本出现在不同位置，也能改变最终结果。

### 开启分包优化，两页引用同一份基础样式

对同一份代码，Next.js 的默认配置和 `cssChunking: 'strict'` 在本例中都生成了四份文件。两页的引用关系如下。

```text
A    [ base ] → [ sale   ] → [ theme ]
B    [ base ] → [ member ] → [ theme ]
```

现在沿着同一条路径再走一次。

| 操作 | 文档中实际存在的文件，从左到右 | 普通价 |
| --- | --- | --- |
| 打开 A | base → sale → theme | 绿 |
| 点进 B | base → sale → theme → member | 橙 |
| 回到 A | base → sale → theme → member | **绿** |

进入 B 时只增加了 `member`。回到 A，`.member` 不匹配，`.price` 也没有第二次出现，`.sale` 重新成为最后一条匹配规则。

这就是 **CSS 模块唯一性** 的价值。让同一个输入模块在这次分包范围内只归属一份输出，多个页面通过引用共享它，避免副本在新位置重新参与层叠。这里的“模块”也包括普通 CSS 文件。CSS Modules 的局部类名解决的是另一个问题，它限制哪些元素能匹配这条规则。

代价也很直观。原来每个页面只引用 1 个文件，现在需要 3 个。既然 `base` 和 `theme` 都是两页共用的，能不能把它们合成一份公共文件，把每页的引用降到 2 个？

## 3. 为什么 Rspack 的 SplitChunks 抽公共包还不够？

现在把**贵宾价**也放回画面。用同样的四份 CSS 和两组导入顺序，单独跑一次 Rspack 双入口构建。每个入口都从一份新 HTML 开始，这样可以排除旧页面样式的干扰。

```text
A 需要    base → sale   → theme
B 需要    base → member → theme
```

从模块复用的角度看，`base` 和 `theme` 的使用者完全一样，都是 A 和 B。它们很适合被同一条公共包规则选中。

### 试着抽出一份 common.css

Rspack 默认配置在这个很小的双入口示例中保留了两份独立的页面 CSS。为了单独验证「把使用两次的 CSS 抽到一起」这个想法，我们显式设置了一条缓存组规则。

```js
optimization: {
  splitChunks: {
    cacheGroups: {
      default: false,
      defaultVendors: false,
      commonCSS: {
        test: /\.css$/,
        chunks: 'all',
        minChunks: 2,
        name: 'common',
        enforce: true,
      },
    },
  },
}
```

构建器确实消除了重复。实际输出如下。

```text
common.css    [ base · theme ]
a.css         [ sale ]
b.css         [ member ]
```

现在请你为 A 排一下这两个文件。为了让普通价保持绿色，`sale` 必须在 `base` 之后。为了让贵宾价保持蓝色，`sale` 又必须在 `theme` 之前。

| A 的文件顺序 | 展开后的规则 | 普通价应为绿 | 贵宾价应为蓝 |
| --- | --- | --- | --- |
| common.css → a.css，实测产物 | base → theme → sale | 绿 ✓ | 绿 ✗ |
| a.css → common.css，交换位置 | sale → base → theme | 红 ✗ | 蓝 ✓ |
| 拆开公共文件 | base → sale → theme | 绿 ✓ | 蓝 ✓ |

<!-- split-demo -->

两种文件顺序都试过了，怎么排都至少错一行。**把 base 和 theme 封进同一份文件，就失去了在它们中间插入 sale 的位置。**

### 为什么 JavaScript 往往可以这样抽取？

典型的 Rspack JavaScript chunk 可以把模块工厂一起注册到运行时。运行时仍然可以先执行 `base`，再执行另一份文件里的 `sale`，最后执行 `theme`。模块缓存还能避免在同一运行时中重复执行同一模块。

提取出来的 CSS 文件交给浏览器后，文件中的规则一起参与层叠。浏览器没有保留一个让框架在文件中间插入另一份样式表的模块调用点。

所以，`minChunks: 2` 回答了「谁会用到它」，没有回答「其他模块是否必须排在它们中间」。你当然可以手写两个缓存组，把 `base` 和 `theme` 分开。CSS 专用算法的任务就是从各个入口的顺序中发现这种限制，避免每次新增页面都要手工维护。

### 用同一个输入对照三种构建

| Rspack 双入口构建 | 每页引用 | 公共模块只输出一次 | 直达 A 的普通价 / 贵宾价 | 直达 B 的普通价 / 贵宾价 |
| --- | ---: | --- | --- | --- |
| 默认 SplitChunks | 1 | 否 | 绿 / 蓝 | 橙 / 蓝 |
| 显式抽到一个 common.css | 2 | 是 | 绿 / 绿 ✗ | 橙 / 橙 ✗ |
| 只启用 CssChunkingPlugin，strict | 3 | 是 | 绿 / 蓝 | 橙 / 蓝 |

第三行让两个页面都能把自己的样式插到正确位置。它也解释了为什么 CSS 分包有时会主动保留多个小文件。即使两个模块总是一起使用、体积很小，它们之间也可能必须留出位置。

现在，重复消除了，每个页面单独打开的颜色也都正确。回到真实的 App Router，在同一个文档里跳转，结论还成立吗？

## 4. 为什么 strict 仍然保证不了站内导航的顺序？

直接打开 B，贵宾价依次命中 `base → member → theme`，最后为蓝色。从 A 进入 B，浏览器里却早已有了 `theme`。

```text
直接打开 B      [ base ] → [ member ] → [ theme ]
从 A 进入 B     [ base ] → [ sale ] → [ theme ] → [ member ]
```

第二行划掉 B 不匹配的 `sale`，剩下 `base → theme → member`。最后匹配的是橙色的 `member`。B 的贵宾价变成了橙色。

关键在于，**目标页面的文件清单和浏览器当前的样式表顺序是两份不同的信息。** 构建器已经给 B 排好了队。站内导航时，运行时复用了原位置的 `theme`，只把新来的 `member` 加到末尾。

<!-- navigation-demo -->

把这次 Next.js 生产构建的两行价格放在一起看。每格依次是普通价和贵宾价。

| 构建方式 | 直达 A | A → B | A → B → A |
| --- | --- | --- | --- |
| 预期（按各页直达结果） | 绿 / 蓝 | 橙 / 蓝 | 绿 / 蓝 |
| 关闭 CSS Chunking | 绿 / 蓝 | 橙 / 蓝 | **红** / 蓝 |
| 默认配置 | 绿 / 蓝 | 橙 / **橙** | 绿 / 蓝 |
| strict | 绿 / 蓝 | 橙 / **橙** | 绿 / 蓝 |

这里有两个不同的故障。关闭优化时，第二份基础样式出现在后面，**回到 A** 才看见普通价错了。开启优化后，普通价恢复正常，但 **进入 B** 时贵宾价已经错了。如果测试只在往返结束后截图，就会漏掉第二个问题。反向 B → A → B 也能复现，进入 A 时贵宾价变绿。

### 就算没有任何共享样式，旧规则也可能留下来

再把例子缩到只剩一行价格。A 和 B 各自定义同一个全局选择器。

```css
/* A.css */ .price { color: blue; }
/* B.css */ .price { color: red; }
```

这是两个不同的输入模块，各输出一次。A → B → A 后，文档仍是 `[ A.css ] → [ B.css ]`。B 的选择器也匹配 A 新创建的元素，所以最后仍是红色。在另一次 App Router 对照中，webpack 和 Turbopack 都得到「蓝 → 红 → 红」。每次整页加载则是「蓝 → 红 → 蓝」。

这个问题需要知道哪些页面已经离开，哪些组件还在显示。比如打开商品详情可能替换整个列表，也可能只是在列表上方打开弹窗。第二种情况下，直接停用列表样式会破坏背景页面。单靠构建时的导入关系无法区分这两种操作。

## 5. 一次 CSS 分包优化，应该怎样验收？

下次遇到「刷新正确，跳转错误」，先检查哪一步开始出现差异。

| 看到的现象 | 先看什么 | 本文中的原因 |
| --- | --- | --- |
| 从新文档直达就错 | 把产物按文件顺序展开 | 两个公共模块被合并，页面样式插不进去 |
| 第一次正确，返回时错 | 同一模块是否在后来的文件里又出现一次 | B 带来了第二份 base |
| 模块唯一，直达正确，跳转仍错 | 比较页面清单和实际生效的样式表 | theme 没有移动，或旧页面的全局规则继续命中 |

对构建器，先保证每个页面都能按需要的顺序组合样式，再比较文件数量、重复字节和额外加载。对框架，切换页面时还要知道哪些样式应该保留、停用或重新排序。对业务代码，把页面专属样式限制在合适的作用域内，可以减少旧规则命中新元素的机会。

本文的四份 CSS 已经给下一篇提出了一个具体问题。给定几十个入口、几千个模块，怎样自动找出哪些公共样式可以合并，哪些必须分开，才能在保留顺序的同时尽量减少请求？

---

### 实验与源码

- **Next.js 实验**使用 16.6.0-canary.1、webpack 生产构建和 Chrome 159。两个预渲染页面共用根布局，使用关闭预取的 Link 双向跳转。比较 `experimental.cssChunking` 设为 `false`、不配置和设为 `'strict'`。这三个配置的对照只针对 webpack。最后的同名选择器实验额外测试了 Turbopack。
- **Rspack 实验**使用 2.3.7 原生 CSS，读取同一组 CSS 导入，生成两个独立 HTML，关闭压缩。最后一组关闭通用 SplitChunks，单独测试 `CssChunkingPlugin({ strict: true })`。这组实验检查直达时的文件顺序，没有运行 Next.js 路由。
- **继续阅读**　[App Router 如何进行客户端导航](https://nextjs.org/docs/app/getting-started/linking-and-navigating#client-side-transitions) · [全局样式残留的官方说明](https://nextjs.org/docs/app/getting-started/css#global-css) · [Next.js 的 cssChunking 选项](https://nextjs.org/docs/app/api-reference/config/next-config-js/cssChunking)
- **源码入口**　[Next.js 选择 CSS 分包插件](https://github.com/vercel/next.js/blob/822a20a8b16a1f36d78f89c6039a8732c063390a/packages/next/src/build/webpack-config.ts#L2263-L2276) · [App Router 生成样式表引用](https://github.com/vercel/next.js/blob/822a20a8b16a1f36d78f89c6039a8732c063390a/packages/next/src/server/app-render/render-css-resource.tsx#L23-L75)。Rspack 仓库中可从 `crates/rspack_plugin_css_chunking/src/lib.rs` 的 `potential_next_modules` 和 `new_chunks_by_module` 读起，分别看合并候选和模块归属。
