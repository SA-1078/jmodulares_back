import { Injectable } from '@nestjs/common';
import { getPrimaryFrontendUrl } from '../common/utils/frontend-url.util';
import { escapeHtml } from '../common/utils/html.util';
import { ProductsService } from '../products/products.service';
import { CategoriesService } from '../categories/categories.service';

@Injectable()
export class SeoService {
  constructor(
    private readonly productsService: ProductsService,
    private readonly categoriesService: CategoriesService,
  ) {}

  async generateSitemapXml(): Promise<string> {
    const baseUrl = getPrimaryFrontendUrl();

    const [products, categoriesRes] = await Promise.all([
      this.productsService.findAllActiveSlugs(),
      this.categoriesService.findAll({ page: 1, limit: 100 }),
    ]);

    const urls: string[] = [
      `${baseUrl}/`,
      `${baseUrl}/tienda`,
      `${baseUrl}/elegir-silla`,
      `${baseUrl}/empresas`,
      `${baseUrl}/preguntas-frecuentes`,
      `${baseUrl}/contacto`,
      `${baseUrl}/rastrear`,
      ...categoriesRes.items.map(
        (cat) => `${baseUrl}/tienda?categoria=${encodeURIComponent(cat.slug)}`,
      ),
      ...products.map(
        (p) => `${baseUrl}/producto/${encodeURIComponent(p.slug)}`,
      ),
    ];

    const entries = urls
      .map(
        (loc) =>
          `  <url>\n    <loc>${escapeHtml(loc)}</loc>\n    <changefreq>weekly</changefreq>\n  </url>`,
      )
      .join('\n');

    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>`;
  }

  generateRobotsTxt(): string {
    const backendUrl = (
      process.env.BACKEND_URL || 'http://localhost:3000'
    ).replace(/\/$/, '');
    return `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${backendUrl}/seo/sitemap.xml\n`;
  }

  async buildProductOgHtml(slug: string): Promise<string> {
    const frontendUrl = getPrimaryFrontendUrl();
    const product = await this.productsService.findBySlug(slug);
    const title = escapeHtml(
      product.meta_title || `${product.nombre} | JModulares`,
    );
    const description = escapeHtml(
      product.meta_description || product.descripcion.slice(0, 160),
    );
    const price = Number(product.precio_oferta ?? product.precio_base).toFixed(
      2,
    );
    const image = escapeHtml(
      product.imagen_principal || product.imagenes?.[0]?.url,
    );
    const targetUrl = `${frontendUrl}/producto/${encodeURIComponent(product.slug)}`;

    return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <meta name="description" content="${description}" />
  <meta property="og:type" content="product" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:image" content="${image}" />
  <meta property="og:url" content="${targetUrl}" />
  <meta property="product:price:amount" content="${price}" />
  <meta property="product:price:currency" content="USD" />
  <meta http-equiv="refresh" content="0;url=${targetUrl}" />
</head>
<body>
  <p>Redirigiendo a <a href="${targetUrl}">${title}</a>...</p>
</body>
</html>`;
  }
}
