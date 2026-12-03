import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from '../jwt.strategy';
import { UsersService } from '../../users/users.service';

describe('JwtStrategy', () => {
  const mockConfigService = {
    get: jest.fn().mockReturnValue('test-secret'),
  } as unknown as ConfigService;

  const mockUsersService = {
    findAuthStateById: jest.fn(),
  };

  const strategy = new JwtStrategy(
    mockConfigService,
    mockUsersService as unknown as UsersService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('valida un token con token_version vigente y expone role y rol', async () => {
    mockUsersService.findAuthStateById.mockResolvedValue({
      id_usuario: 5,
      email: 'admin@jmodulares.com',
      rol: 'admin',
      token_version: 3,
    });

    const user = await strategy.validate({
      sub: 5,
      email: 'admin@jmodulares.com',
      role: 'admin',
      tv: 3,
    });

    expect(user).toEqual({
      userId: 5,
      id_usuario: 5,
      email: 'admin@jmodulares.com',
      role: 'admin',
      rol: 'admin',
    });
  });

  it('rechaza con 401 un token revocado tras logout (token_version distinta)', async () => {
    mockUsersService.findAuthStateById.mockResolvedValue({
      id_usuario: 5,
      email: 'admin@jmodulares.com',
      rol: 'admin',
      token_version: 4,
    });

    await expect(
      strategy.validate({
        sub: 5,
        email: 'admin@jmodulares.com',
        role: 'admin',
        tv: 3,
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rechaza con 401 si el usuario ya no existe', async () => {
    mockUsersService.findAuthStateById.mockResolvedValue(null);

    await expect(strategy.validate({ sub: 99, tv: 0 })).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
