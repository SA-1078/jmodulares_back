import { SeoService } from '../seo.service';

describe('SeoService', () => {
  const { FRONTEND_URL } = process.env;

  afterEach(() => {
    process.env.FRONTEND_URL = FRONTEND_URL ?? '';
  });

  it('robots.txt apunta al sitemap del dominio de la tienda', () => {
    process.env.FRONTEND_URL = 'https://tienda.com';
    const robots = new SeoService({} as any, {} as any).generateRobotsTxt();
    expect(robots).toContain('Sitemap: https://tienda.com/sitemap.xml');
    expect(robots).toContain('Disallow: /admin');
  });
});
