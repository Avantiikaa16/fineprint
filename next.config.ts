import type { NextConfig } from "next";

// Fully static: there is no server to hold anyone's answers.
const config: NextConfig = {
  output: "export",
  trailingSlash: true,
  agentRules: false,
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || undefined,
};
export default config;
