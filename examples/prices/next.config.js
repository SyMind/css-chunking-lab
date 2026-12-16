module.exports =
  process.env.CASE_MODE === "default"
    ? {}
    : {
        experimental: {
          cssChunking: process.env.CASE_MODE === "off" ? false : "strict",
        },
      };
