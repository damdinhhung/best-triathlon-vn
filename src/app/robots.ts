import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/_next/', '/static/'],
    }, {
      userAgent: ['GPTBot', 'ClaudeBot', 'CCBot', 'Bytespider', 'Amazonbot', 'Google-Extended', 'meta-externalagent', 'PetalBot', 'AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot'],
      disallow: '/',
    }],
    sitemap: 'https://besttriathlon.vn/sitemap.xml',
  };
}
