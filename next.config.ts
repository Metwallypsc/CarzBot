import type { NextConfig } from "next";
const cspHeader = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://d1dfoij4a8h63a.cloudfront.net https://thumb.wikimedia.org https://lh3.googleusercontent.com",
  "font-src 'self' data:",
  "connect-src 'self' https://accounts.google.com",
  "form-action 'self' https://accounts.google.com",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
].join('; ');

const nextConfig: NextConfig = {
 devIndicators: false,
 images: {remotePatterns:[
  {protocol:'https',hostname:'thumb.wikimedia.org',pathname:'/wikipedia/commons/thumb/**',search:''},
  {protocol:'https',hostname:'d1dfoij4a8h63a.cloudfront.net',pathname:'/**',search:''},
 ]},
 // No runtime route needs private local research inputs in a production package.
 outputFileTracingExcludes: {
  '/*': ['./data_engine/**/*'],
  'next-server': ['./data_engine/**/*'],
 },
 poweredByHeader:false,
 async headers(){return [{source:"/:path*",headers:[
  {key:"Content-Security-Policy",value:cspHeader},
  {key:"X-Content-Type-Options",value:"nosniff"},
  {key:"X-Frame-Options",value:"DENY"},
  {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
  {key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=()"}
 ]}];}
};
export default nextConfig;
