import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../users/users.service';
import { getJwtSecret } from './jwt-secret.util';

interface JwtPayload {
  sub?: number;
  email?: string;
  role?: string;
  tv?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private configService: ConfigService,
    private usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: getJwtSecret(configService),
    });
  }

  async validate(payload: JwtPayload) {
    if (!payload?.sub) {
      throw new UnauthorizedException('Token inválido');
    }
    const user = await this.usersService.findAuthStateById(Number(payload.sub));
    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado');
    }
    const currentVersion = Number(user.token_version ?? 0);
    if (Number(payload.tv ?? -1) !== currentVersion) {
      throw new UnauthorizedException(
        'Sesión cerrada o revocada. Inicia sesión nuevamente.',
      );
    }
    return {
      userId: user.id_usuario,
      id_usuario: user.id_usuario,
      email: user.email,
      role: user.rol,
      rol: user.rol,
    };
  }
}
