const path = require("node:path");
const { rspack } = require("@rspack/core");
const { template } = require("./template.cjs");

function project(env, { context, name, port, entry, optimization, plugins }) {
  const dev = Boolean(env.RSPACK_SERVE);
  const mode = process.env.CSS_CHUNKING === "1" ? "on" : "off";
  return {
    name: name + "/" + mode,
    context,
    entry,
    mode: dev ? "development" : "production",
    devtool: false,
    // Compile both routes from the start so visiting A first also exercises SplitChunks.
    lazyCompilation: false,
    output: {
      path: path.resolve(__dirname, dev ? "../out/dev" : "../out", name, mode),
      publicPath: dev ? "/" + name + "/" : "./",
      clean: true,
    },
    module: {
      rules: [{ test: /\.css$/, type: "css/auto" }],
      generator: { "css/auto": { localIdentName: "[local]_[hash:5]" } },
    },
    optimization: { minimize: false, ...optimization },
    plugins: [
      new rspack.HtmlRspackPlugin({
        templateContent: template({ name, mode, all: dev && env.allProjects }),
      }),
      ...plugins,
    ],
    devServer: {
      host: "127.0.0.1",
      port: env.allProjects ? 8080 : port,
      static: false,
      devMiddleware: { writeToDisk: true },
      hot: false,
      client: { overlay: { errors: true, warnings: false } },
      historyApiFallback: { index: "/" + name + "/index.html" },
    },
  };
}
module.exports = { project };
