const path = require("node:path");
const { rspack } = require("@rspack/core");
const { template } = require("./template.cjs");

function project(env, { context, name, port, entry, variants }) {
  const dev = Boolean(env.RSPACK_SERVE);
  return Object.entries(variants).map(([mode, options]) => {
    const key = name + "/" + mode;
    return {
      name: key,
      context,
      entry,
      mode: dev ? "development" : "production",
      devtool: false,
      output: {
        path: path.resolve(__dirname, "../out", name, mode),
        publicPath: dev ? "/" + key + "/" : "./",
        clean: true,
      },
      module: {
        rules: [{ test: /\.css$/, type: "css/auto" }],
        generator: { "css/auto": { localIdentName: "ui_[local]" } },
      },
      optimization: { minimize: false, ...options.optimization },
      plugins: [
        ...Object.keys(entry).map(
          (id) =>
            new rspack.HtmlRspackPlugin({
              filename: id + ".html",
              chunks: [id],
              templateContent: template({
                name,
                mode,
                id,
                dev,
                all: env.allProjects,
                modes: Object.keys(variants),
              }),
            }),
        ),
        ...(options.plugins || []),
      ],
      devServer: {
        host: "127.0.0.1",
        port: env.allProjects ? 8080 : port,
        static: false,
        hot: false,
        client: { overlay: { errors: true, warnings: false } },
        historyApiFallback: { index: "/" + key + "/a.html" },
      },
    };
  });
}
module.exports = { project };
