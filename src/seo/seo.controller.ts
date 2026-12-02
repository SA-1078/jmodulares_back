import { Controller, Get, Header, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SeoService } from './seo.service';

@ApiTags('SEO')
@Controller('seo')
export class SeoController {
  constructor(private readonly seoService: SeoService) {}

  @Get('sitemap.xml')
  @Header('Content-Type', 'application/xml')
  async getSitemap() {
    return this.seoService.generateSitemapXml();
  }

  @Get('robots.txt')
  @Header('Content-Type', 'text/plain')
  getRobots() {
    return this.seoService.generateRobotsTxt();
  }

  @Get('og/producto/:slug')
  @Header('Content-Type', 'text/html; charset=utf-8')
  async getProductOg(@Param('slug') slug: string) {
    return this.seoService.buildProductOgHtml(slug);
  }
}
