import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from '../auth.service';
import { PasswordResetService } from '../password-reset.service';
import { UsersService } from '../../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { SystemLogsService } from '../../system-logs/system-logs.service';
import { MailService } from '../../mail/mail.service';
import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

jest.mock('bcrypt');

describe('AuthService', () => {
  let service: AuthService;

  const mockUser = {
    id_usuario: 1,
    nombre: 'Test User',
    email: 'test@example.com',
    telefono: '0999999999',
    password_hash: 'hashedPassword123',
    rol: 'cliente',
    token_version: 2,
    fecha_registro: new Date(),
  };

  const mockUsersService = {
    findByEmail: jest.fn(),
    findByEmailWithPassword: jest.fn(),
    findByIdWithPassword: jest.fn(),
    create: jest.fn(),
    findOne: jest.fn(),
    hasAdmin: jest.fn().mockResolvedValue(false),
    update: jest.fn(),
    updateProfile: jest.fn(),
    incrementTokenVersion: jest.fn().mockResolvedValue(undefined),
  };

  const mockJwtService = { sign: jest.fn().mockReturnValue('jwt.token.here') };
  const mockSystemLogsService = {
    create: jest.fn().mockResolvedValue({}),
  };
  const mockPasswordResetService = { issue: jest.fn(), consume: jest.fn() };
  const mockMailService = { sendMail: jest.fn().mockResolvedValue({}) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: SystemLogsService, useValue: mockSystemLogsService },
        { provide: PasswordResetService, useValue: mockPasswordResetService },
        { provide: MailService, useValue: mockMailService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jest.clearAllMocks();
    mockJwtService.sign.mockReturnValue('jwt.token.here');
    mockSystemLogsService.create.mockResolvedValue({});
    mockMailService.sendMail.mockResolvedValue({});
    process.env.ADMIN_SECRET_CODE = 'SECRET123';
  });

  afterEach(() => {
    delete process.env.ADMIN_SECRET_CODE;
  });

  it('debería validar usuario y omitir password_hash', async () => {
    mockUsersService.findByEmailWithPassword.mockResolvedValue(mockUser);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    const result = await service.validateUser('test@example.com', 'pass');
    expect(result).not.toHaveProperty('password_hash');
    expect(result.email).toBe('test@example.com');
  });

  it('debería hacer login y devolver token', async () => {
    mockUsersService.findByEmailWithPassword.mockResolvedValue(mockUser);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
    const result = await service.login({
      email: 'test@example.com',
      password: 'pass',
    });
    expect(result.access_token).toBe('jwt.token.here');
    expect(result.user.email).toBe('test@example.com');
  });

  it('debería lanzar UnauthorizedException con credenciales inválidas', async () => {
    mockUsersService.findByEmailWithPassword.mockResolvedValue(mockUser);
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);
    await expect(
      service.login({ email: 'test@example.com', password: 'wrong' }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('debería registrar cliente por defecto', async () => {
    mockUsersService.create.mockResolvedValue(mockUser);
    const result = await service.register({
      nombre: 'Test User',
      email: 'test@example.com',
      telefono: '0999999999',
      password: 'pass',
    });
    expect(result.access_token).toBe('jwt.token.here');
    expect(result.user.rol).toBe('cliente');
  });

  it('debería rechazar rol admin con código inválido', async () => {
    await expect(
      service.register({
        nombre: 'Admin',
        email: 'admin@test.com',
        telefono: '0999999999',
        password: 'pass',
        rol: 'admin',
        codigo_secreto: 'WRONG',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('debería rechazar el código correcto si ya hay un administrador', async () => {
    mockUsersService.hasAdmin.mockResolvedValueOnce(true);
    await expect(
      service.register({
        nombre: 'Admin',
        email: 'admin@test.com',
        telefono: '0999999999',
        password: 'pass',
        rol: 'admin',
        codigo_secreto: 'SECRET123',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(mockUsersService.create).not.toHaveBeenCalled();
  });

  it('debería rechazar rol admin si ADMIN_SECRET_CODE no está configurado', async () => {
    delete process.env.ADMIN_SECRET_CODE;
    await expect(
      service.register({
        nombre: 'Admin',
        email: 'admin@test.com',
        telefono: '0999999999',
        password: 'pass',
        rol: 'admin',
      }),
    ).rejects.toThrow(ForbiddenException);
    expect(mockUsersService.create).not.toHaveBeenCalled();
  });

  it('debería actualizar perfil omitiendo password_hash', async () => {
    mockUsersService.updateProfile.mockResolvedValue({
      ...mockUser,
      nombre: 'Nuevo Nombre',
      identificacion: '1720000001',
    });
    const res = await service.updateProfile(1, {
      nombre: 'Nuevo Nombre',
      identificacion: '1720000001',
    });
    expect(res).not.toHaveProperty('password_hash');
    expect(res.nombre).toBe('Nuevo Nombre');
  });

  it('debería validar contraseña actual al cambiar contraseña', async () => {
    mockUsersService.findByIdWithPassword.mockResolvedValue(mockUser);
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);
    await expect(
      service.changePassword(1, {
        currentPassword: 'wrong',
        newPassword: 'newpassword123',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('no revela si el correo existe aunque falle el envío', async () => {
    mockUsersService.findByEmail.mockResolvedValue(null);
    const unknown = await service.requestPasswordReset('no@test.com');
    mockUsersService.findByEmail.mockResolvedValue(mockUser);
    mockPasswordResetService.issue.mockResolvedValue('123456');
    mockMailService.sendMail.mockRejectedValue(new Error('SMTP'));
    expect(await service.requestPasswordReset(mockUser.email)).toEqual(unknown);
  });

  it('solo cambia la contraseña si el código es válido', async () => {
    mockUsersService.findByEmail.mockResolvedValue(mockUser);
    mockPasswordResetService.consume.mockResolvedValue(false);
    await expect(
      service.resetPassword(mockUser.email, '000000', 'nueva123'),
    ).rejects.toThrow(UnauthorizedException);
    expect(mockUsersService.update).not.toHaveBeenCalled();
    mockPasswordResetService.consume.mockResolvedValue(true);
    await service.resetPassword(mockUser.email, '123456', 'nueva123');
    expect(mockUsersService.update).toHaveBeenCalledWith(1, {
      password: 'nueva123',
    });
  });

  it('debería incluir token_version (tv) al firmar JWT y revocarlo al cerrar sesión', async () => {
    mockUsersService.findByEmailWithPassword.mockResolvedValue(mockUser);
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);

    await service.login({ email: 'test@example.com', password: 'pass' });
    expect(mockJwtService.sign).toHaveBeenCalledWith(
      expect.objectContaining({ sub: 1, role: 'cliente', tv: 2 }),
    );

    const logoutRes = await service.logout(1, '127.0.0.1');
    expect(mockUsersService.incrementTokenVersion).toHaveBeenCalledWith(1);
    expect(mockSystemLogsService.create).toHaveBeenCalledWith(
      expect.objectContaining({ usuario_id: 1, accion: 'LOGOUT' }),
    );
    expect(logoutRes.message).toContain('revocada');
  });
});
