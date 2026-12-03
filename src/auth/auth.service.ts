import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import {
  ChangePasswordDto,
  UpdateProfileDto,
} from './dto/profile-password.dto';
import { SystemLogsService } from '../system-logs/system-logs.service';
import { MailService } from '../mail/mail.service';
import {
  buildAdminLoginAlertHtml,
  buildPasswordResetHtml,
} from './auth-mail.templates';

interface ResetEntry {
  code: string;
  expiresAt: Date;
  attempts: number;
}

@Injectable()
export class AuthService {
  private resetCodes = new Map<string, ResetEntry>();

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private systemLogsService: SystemLogsService,
    private mailService: MailService,
  ) {}

  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.usersService.findByEmail(
      email.trim().toLowerCase(),
    );
    if (user && (await bcrypt.compare(pass, user.password_hash))) {
      const { password_hash: _passwordHash, ...result } = user;
      return result;
    }
    return null;
  }

  private parseUserAgent(ua: string, secChUa = ''): string {
    if (secChUa) {
      if (secChUa.includes('Brave')) return 'Brave';
      if (secChUa.includes('Edg')) return 'Edge';
      if (secChUa.includes('OPR') || secChUa.includes('Opera')) return 'Opera';
    }
    if (!ua) return 'Unknown';
    if (ua.includes('Brave')) return 'Brave';
    if (ua.includes('OPR') || ua.includes('Opera')) return 'Opera';
    if (ua.includes('Edg')) return 'Edge';
    if (ua.includes('Firefox')) return 'Firefox';
    if (ua.includes('Chrome')) return 'Chrome';
    if (ua.includes('Safari')) return 'Safari';
    return 'Navegador Web';
  }

  async login(
    loginDto: LoginDto,
    ip = 'Unknown',
    userAgent = 'Unknown',
    secChUa = '',
  ) {
    const user = await this.validateUser(loginDto.email, loginDto.password);
    if (!user) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const simpleIp = ip === '::1' ? '127.0.0.1' : ip;
    const browserName = this.parseUserAgent(userAgent, secChUa);

    await this.systemLogsService
      .create({
        usuario_id: user.id_usuario,
        accion: 'LOGIN',
        ip: simpleIp,
        detalles: {
          email: user.email,
          role: user.rol,
          browser: browserName,
          user_agent: userAgent,
        },
      })
      .catch(() => {});

    if (user.rol === 'admin') {
      this.mailService
        .sendMail({
          to: process.env.MAIL_USER || '',
          subject: `Alerta de Seguridad: Login Admin - ${user.nombre}`,
          message: buildAdminLoginAlertHtml({
            nombre: user.nombre,
            email: user.email,
            ip: simpleIp,
            browser: browserName,
          }),
        })
        .catch(() => {});
    }

    const payload = {
      email: user.email,
      sub: user.id_usuario,
      role: user.rol,
      tv: Number(user.token_version ?? 0),
    };
    return {
      access_token: this.jwtService.sign(payload),
      user,
    };
  }

  async logout(userId: number, ip = 'Unknown') {
    await this.usersService.incrementTokenVersion(userId);
    const simpleIp = ip === '::1' ? '127.0.0.1' : ip;
    await this.systemLogsService
      .create({
        usuario_id: userId,
        accion: 'LOGOUT',
        ip: simpleIp,
        detalles: { timestamp: new Date().toISOString() },
      })
      .catch(() => {});
    return { message: 'Sesión cerrada y revocada correctamente' };
  }

  async register(registerDto: RegisterDto) {
    let role = 'cliente';
    if (registerDto.rol && ['admin', 'empleado'].includes(registerDto.rol)) {
      const secretCode = process.env.ADMIN_SECRET_CODE;
      if (registerDto.codigo_secreto !== secretCode) {
        throw new ForbiddenException(
          'Código secreto inválido para el rol solicitado',
        );
      }
      role = registerDto.rol;
    }

    const { codigo_secreto: _secret, ...userData } = registerDto;
    const newUser = await this.usersService.create({
      ...userData,
      email: userData.email.trim().toLowerCase(),
      rol: role,
    });

    const { password_hash: _passwordHash, ...userWithoutPassword } = newUser;
    const payload = {
      email: newUser.email,
      sub: newUser.id_usuario,
      role: newUser.rol,
      tv: Number(newUser.token_version ?? 0),
    };

    return {
      access_token: this.jwtService.sign(payload),
      user: userWithoutPassword,
    };
  }

  async getUserById(userId: number) {
    const user = await this.usersService.findOne(userId);
    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado');
    }
    const { password_hash: _passwordHash, ...userWithoutPassword } = user;
    return userWithoutPassword;
  }

  async updateProfile(userId: number, dto: UpdateProfileDto) {
    const updated = await this.usersService.updateProfile(userId, dto);
    const { password_hash: _passwordHash, ...userWithoutPassword } = updated;
    return userWithoutPassword;
  }

  async changePassword(userId: number, dto: ChangePasswordDto) {
    const user = await this.usersService.findOne(userId);
    const valid = await bcrypt.compare(dto.currentPassword, user.password_hash);
    if (!valid) {
      throw new UnauthorizedException('La contraseña actual es incorrecta');
    }
    const updated = await this.usersService.update(userId, {
      password: dto.newPassword,
    });
    await this.systemLogsService
      .create({
        usuario_id: userId,
        accion: 'PASSWORD_CHANGED',
        ip: 'Sistema',
        detalles: { email: user.email, timestamp: new Date().toISOString() },
      })
      .catch(() => {});
    const access_token = this.jwtService.sign({
      email: updated.email,
      sub: updated.id_usuario,
      role: updated.rol,
      tv: Number(updated.token_version ?? 0),
    });
    return {
      message: 'Contraseña actualizada correctamente',
      access_token,
    };
  }

  async requestPasswordReset(email: string) {
    const normalized = email.trim().toLowerCase();
    const user = await this.usersService.findByEmail(normalized);
    if (!user) {
      return {
        message: 'Si el correo existe, recibirás un código de verificación',
      };
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 15);
    this.resetCodes.set(normalized, { code, expiresAt, attempts: 0 });

    await this.mailService.sendMail({
      to: normalized,
      subject: 'Código de Recuperación de Contraseña - JModulares',
      message: buildPasswordResetHtml(user.nombre, code),
    });

    return {
      message: 'Si el correo existe, recibirás un código de verificación',
    };
  }

  async resetPassword(email: string, code: string, newPassword: string) {
    const normalized = email.trim().toLowerCase();
    const storedData = this.resetCodes.get(normalized);
    if (!storedData) {
      throw new UnauthorizedException('Código inválido o expirado');
    }
    if (new Date() > storedData.expiresAt) {
      this.resetCodes.delete(normalized);
      throw new UnauthorizedException(
        'El código ha expirado. Solicita uno nuevo',
      );
    }
    if (storedData.code !== code.trim()) {
      storedData.attempts += 1;
      if (storedData.attempts >= 5) {
        this.resetCodes.delete(normalized);
        throw new UnauthorizedException(
          'Demasiados intentos fallidos. Solicita un nuevo código',
        );
      }
      throw new UnauthorizedException('Código incorrecto');
    }

    const user = await this.usersService.findByEmail(normalized);
    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado');
    }

    await this.usersService.update(user.id_usuario, { password: newPassword });
    this.resetCodes.delete(normalized);

    await this.systemLogsService
      .create({
        usuario_id: user.id_usuario,
        accion: 'PASSWORD_RESET',
        ip: 'Sistema',
        detalles: { email: user.email, timestamp: new Date().toISOString() },
      })
      .catch(() => {});

    return { message: 'Contraseña actualizada exitosamente' };
  }
}
