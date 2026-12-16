const path = require("node:path");
const { rspack } = require("@rspack/core");
const { CssChunkingPlugin } = rspack.experiments;

// Each pair is compiled together. Only the page-specific styles change.
const cases = {
  global: { a: "./a.js", b: "./b.js" },
  mixed: { a: "./a-local.js", b: "./b.js" },
  local: { a: "./a-local.js", b: "./b-local.js" },
};

function extract(name, minChunks) {
  return {
    cacheGroups: {
      default: false,
      defaultVendors: false,
      css: { test: /\.css$/, chunks: "all", name, minChunks, enforce: true },
    },
  };
}

function createConfig(scenario, mode) {
  const entry = cases[scenario];
  const optimization = { minimize: false };
  const plugins = Object.keys(entry).map(
    (id) =>
      new rspack.HtmlRspackPlugin({
        template: "./index.html",
        chunks: [id],
        filename: id + ".html",
      }),
  );

  // off and on retain the same default SplitChunks settings.
  if (mode === "on") plugins.push(new CssChunkingPlugin());
  if (mode === "strict") plugins.push(new CssChunkingPlugin({ strict: true }));
  if (mode === "common") optimization.splitChunks = extract("common", 2);
  if (mode === "all") optimization.splitChunks = extract("all", 1);

  return {
    name: scenario + "/" + mode,
    context: __dirname,
    mode: "production",
    entry,
    devtool: false,
    output: {
      path: path.resolve(__dirname, "../../out", scenario, mode),
      publicPath: "./",
      clean: true,
    },
    module: {
      rules: [{ test: /\.css$/, type: "css/auto" }],
      generator: { "css/auto": { localIdentName: "ui_[local]" } },
    },
    optimization,
    plugins,
  };
}

module.exports = [
  ...["off", "all", "common", "on", "strict"].map((mode) =>
    createConfig("global", mode),
  ),
  ...["off", "on", "strict"].map((mode) => createConfig("mixed", mode)),
  ...["off", "on", "strict"].map((mode) => createConfig("local", mode)),
];
