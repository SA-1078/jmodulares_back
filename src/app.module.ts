import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ServeStaticModule } from '@nestjs/serve-static';
import * as os from 'os';
import * as path from 'path';
import { InvalidDataFilter } from './database/invalid-data.filter';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersModule } from './users/users.module';
import { CategoriesModule } from './categories/categories.module';
import { ProductsModule } from './products/products.module';
import { InventoryModule } from './inventory/inventory.module';
import { SalesModule } from './sales/sales.module';
import { CrmModule } from './crm/crm.module';
import { SystemLogsModule } from './system-logs/system-logs.module';
import { CommentsModule } from './comments/comments.module';
import { CartsModule } from './carts/carts.module';
import { ViewHistoryModule } from './view-history/view-history.module';
import { AuthModule } from './auth/auth.module';
import { MailModule } from './mail/mail.module';
import { PayPalModule } from './paypal/paypal.module';
import { PayphoneModule } from './payphone/payphone.module';
import { WhatsappModule } from './whatsapp/whatsapp.module';
import { ShippingModule } from './shipping/shipping.module';
import { CouponsModule } from './coupons/coupons.module';
import { StoreConfigModule } from './store-config/store-config.module';
import { UploadsModule } from './uploads/uploads.module';
import { SeoModule } from './seo/seo.module';
import { ReportsModule } from './reports/reports.module';
import { FaqModule } from './faq/faq.module';
import { StatsModule } from './stats/stats.module';
import { FacturasModule } from './facturas/facturas.module';

function buildPostgresConfig() {
  const isVercel = process.env.VERCEL === '1';
  const databaseUrl = process.env.DATABASE_URL?.trim();
  const useSsl =
    process.env.DB_SSL === 'true' ||
    (process.env.DB_SSL !== 'false' &&
      (isVercel || Boolean(databaseUrl?.includes('sslmode=require'))));

  const maxPool = Number(process.env.DB_POOL_MAX || (isVercel ? 2 : 10));

  const base = {
    type: 'postgres' as const,
    autoLoadEntities: true,
    // Solo si se pide explícitamente: altera tablas y puede borrar columnas
    synchronize: process.env.DB_SYNC === 'true',
    ssl: useSsl ? { rejectUnauthorized: false } : false,
    retryAttempts: isVercel ? 2 : 5,
    retryDelay: isVercel ? 1500 : 3000,
    extra: {
      max: Number.isFinite(maxPool) && maxPool > 0 ? maxPool : 2,
      min: 0,
      idleTimeoutMillis: isVercel ? 10000 : 30000,
      connectionTimeoutMillis: 10000,
      allowExitOnIdle: isVercel,
    },
  };

  if (databaseUrl) {
    return { ...base, url: databaseUrl };
  }

  return {
    ...base,
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
  };
}

const staticRoot =
  process.env.VERCEL === '1'
    ? path.join(os.tmpdir(), 'jmodulares-public')
    : path.join(process.cwd(), 'public');

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ServeStaticModule.forRoot({
      // Solo imágenes: nada más de public/ debe quedar accesible
      rootPath: path.join(staticRoot, 'uploads'),
      serveRoot: '/uploads',
    }),
    TypeOrmModule.forRootAsync({
      useFactory: () => buildPostgresConfig(),
    }),
    UsersModule,
    CategoriesModule,
    ProductsModule,
    InventoryModule,
    SalesModule,
    CrmModule,
    SystemLogsModule,
    CommentsModule,
    CartsModule,
    ViewHistoryModule,
    AuthModule,
    MailModule,
    PayPalModule,
    PayphoneModule,
    WhatsappModule,
    ShippingModule,
    CouponsModule,
    StoreConfigModule,
    UploadsModule,
    SeoModule,
    ReportsModule,
    FaqModule,
    StatsModule,
    FacturasModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_FILTER, useClass: InvalidDataFilter }],
})
export class AppModule {}
