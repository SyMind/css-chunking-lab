const layout = require("./examples/layout/rspack.config.cjs");
const mixed = require("./examples/03-mixed/rspack.config.cjs");
const projects = [
  require("./examples/01-global/rspack.config.cjs"),
  require("./examples/02-local/rspack.config.cjs"),
  mixed,
  require("./examples/04-reversed/rspack.config.cjs"),
];

module.exports = (env = {}) => {
  const options = { ...env, allProjects: true };
  const configs = projects.map((create) => create(options));
  // Compare both order checks without changing the page code or restarting dev.
  if (process.env.CSS_CHUNKING === "1") {
    configs.push(
      mixed({ ...options, loose: true }),
      layout(options),
      layout({ ...options, loose: true }),
    );
  }
  return configs;
};
