import type { NextConfig } from "next";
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
  {key:"X-Content-Type-Options",value:"nosniff"},
  {key:"X-Frame-Options",value:"DENY"},
  {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
  {key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=()"}
 ]}];}
};
export default nextConfig;
