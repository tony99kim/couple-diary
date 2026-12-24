import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  poweredByHeader: false,
  // 일정이 위시 안에 있을 때의 주소. 이미 보낸 알림이 이 주소로 열려요.
  async redirects() {
    return [
      { source: "/wish/plan/:path*", destination: "/plan/:path*", permanent: false },
      { source: "/wish", has: [{ type: "query", key: "kind", value: "plan" }], destination: "/plan", permanent: false },
    ];
  },
  // 보안 헤더: 다른 사이트가 우리 앱을 몰래 틀(iframe) 안에 띄우지 못하게 하는 등
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
    ];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
