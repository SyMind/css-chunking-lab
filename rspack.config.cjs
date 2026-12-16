const projects = [
  require("./examples/01-global/rspack.config.cjs"),
  require("./examples/02-local/rspack.config.cjs"),
  require("./examples/03-mixed/rspack.config.cjs"),
  require("./examples/04-reversed/rspack.config.cjs"),
];

module.exports = (env = {}) =>
  projects.flatMap((create) => create({ ...env, allProjects: true }));
