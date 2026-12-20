import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

export default function config(phase) {
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    return {
      devIndicators: false,
      async rewrites() {
        return [{ source: "/api/:path*", destination: "https://d2wpgxbf6jk67.cloudfront.net/api/:path*" }];
      },
    };
  }
  return { output: "export" };
}
