import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { CartsController } from '../../carts/carts.controller';
import { CartsService } from '../../carts/carts.service';
import { FaqController } from '../../faq/faq.controller';
import { FaqService } from '../../faq/faq.service';
import { MailController } from '../../mail/mail.controller';
import { MailService } from '../../mail/mail.service';
import { SystemLogsController } from '../../system-logs/system-logs.controller';
import { SystemLogsService } from '../../system-logs/system-logs.service';
import { UsersService } from '../../users/users.service';
import { ViewHistoryController } from '../../view-history/view-history.controller';
import { ViewHistoryService } from '../../view-history/view-history.service';
import { getJwtSecret } from '../jwt-secret.util';
import { JwtStrategy } from '../jwt.strategy';

const SECRET = 'secreto-de-prueba';

describe('Acceso a endpoints protegidos (HTTP)', () => {
  let app: INestApplication<App>;
  const sendMail = jest.fn().mockResolvedValue({ messageId: '1' });
  const createLog = jest.fn().mockResolvedValue({});
  const roles: Record<number, string> = { 1: 'admin', 2: 'cliente' };
  const tokenFor = (sub: number) =>
    `Bearer ${new JwtService({ secret: SECRET }).sign({ sub, tv: 0 })}`;

  beforeAll(async () => {
    const service = {
      findAllPublic: jest.fn().mockResolvedValue([]),
      findAllAdmin: jest.fn().mockResolvedValue([]),
      findAll: jest.fn().mockResolvedValue([]),
      findByUser: jest.fn().mockResolvedValue(null),
    };
    const module = await Test.createTestingModule({
      controllers: [
        CartsController,
        FaqController,
        MailController,
        SystemLogsController,
        ViewHistoryController,
      ],
      providers: [
        JwtStrategy,
        { provide: ConfigService, useValue: { get: () => SECRET } },
        {
          provide: UsersService,
          useValue: {
            findAuthStateById: (id: number) =>
              Promise.resolve({
                id_usuario: id,
                rol: roles[id],
                token_version: 0,
              }),
          },
        },
        { provide: MailService, useValue: { sendMail } },
        { provide: CartsService, useValue: service },
        { provide: FaqService, useValue: service },
        {
          provide: SystemLogsService,
          useValue: { ...service, create: createLog },
        },
        { provide: ViewHistoryService, useValue: service },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(() => app.close());

  const protectedRoutes = [
    ['post', '/mail/gmail'],
    ['get', '/faq/admin'],
    ['post', '/faq'],
    ['put', '/faq/1'],
    ['delete', '/faq/1'],
    ['get', '/system-logs'],
    ['get', '/system-logs/user/1'],
    ['post', '/system-logs'],
    ['post', '/carts'],
    ['get', '/carts/user/1'],
    ['delete', '/carts/user/1'],
    ['get', '/view-history/user/1'],
    ['post', '/view-history/view'],
    ['post', '/view-history/search'],
  ] as const;

  it.each(protectedRoutes)('%s %s exige sesión', async (method, url) => {
    await request(app.getHttpServer())[method](url).expect(401);
  });

  it.each(protectedRoutes.slice(0, 8))(
    '%s %s rechaza a un cliente',
    async (method, url) => {
      await request(app.getHttpServer())
        [method](url)
        .set('Authorization', tokenFor(2))
        .expect(403);
    },
  );

  it('un cliente solo accede a su propio carrito e historial', async () => {
    const get = (url: string) =>
      request(app.getHttpServer()).get(url).set('Authorization', tokenFor(2));
    await get('/carts/user/2').expect(200);
    await get('/carts/user/1').expect(403);
    await get('/view-history/user/2').expect(200);
    await get('/view-history/user/1').expect(403);
  });

  it('las FAQ activas siguen siendo públicas', async () => {
    await request(app.getHttpServer()).get('/faq').expect(200);
  });

  it('el correo no acepta adjuntos enviados en la petición', async () => {
    const mail = { to: 'a@b.com', subject: 's', message: 'm' };
    const post = (body: object) =>
      request(app.getHttpServer())
        .post('/mail/gmail')
        .set('Authorization', tokenFor(1))
        .send(body);
    await post({
      ...mail,
      attachments: [{ filename: 'x', path: '.env' }],
    }).expect(400);
    expect(sendMail).not.toHaveBeenCalled();
    await post(mail).expect(201);
  });

  it('el autor de un log es siempre quien hace la petición', async () => {
    await request(app.getHttpServer())
      .post('/system-logs')
      .set('Authorization', tokenFor(1))
      .send({ accion: 'X', usuario_id: 99 })
      .expect(201);
    expect(createLog).toHaveBeenCalledWith({ accion: 'X', usuario_id: 1 });
  });

  it.each([undefined, '', 'secretKey'])(
    'no arranca con JWT_SECRET inseguro (%s)',
    (value) => {
      const config = { get: () => value } as unknown as ConfigService;
      expect(() => getJwtSecret(config)).toThrow('JWT_SECRET');
    },
  );
});
