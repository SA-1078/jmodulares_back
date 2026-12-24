import {
  Controller,
  Post,
  Put,
  Body,
  Req,
  Get,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from './jwt-auth.guard';
import { CredentialsThrottlerGuard } from './credentials-throttler.guard';
import { ThrottlePublicForm } from './public-form.throttle';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  UpdateProfileDto,
} from './dto/profile-password.dto';
import { SuccessResponseDto } from '../common/dto/response.dto';

interface AuthRequest {
  user: { userId?: number; id_usuario?: number };
}

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @UseGuards(CredentialsThrottlerGuard)
  @Post('login')
  async login(@Body() loginDto: LoginDto, @Req() req?: Request) {
    const ip =
      req?.ip ||
      req?.socket?.remoteAddress ||
      (req as any)?.connection?.remoteAddress ||
      'Unknown';
    const userAgent = (req?.headers?.['user-agent'] as string) || 'Unknown';
    const secChUa = (req?.headers?.['sec-ch-ua'] as string) || '';
    const result = await this.authService.login(
      loginDto,
      ip,
      userAgent,
      secChUa,
    );
    return new SuccessResponseDto('Login successful', result);
  }

  @ThrottlePublicForm()
  @Post('register')
  async register(@Body() registerDto: RegisterDto) {
    const user = await this.authService.register(registerDto);
    return new SuccessResponseDto('User registered successfully', user);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  async logout(@Req() req: AuthRequest & Request) {
    const userId = Number(req.user.userId ?? req.user.id_usuario);
    const ip = req?.ip || req?.socket?.remoteAddress || 'Unknown';
    const result = await this.authService.logout(userId, ip);
    return new SuccessResponseDto(result.message, null);
  }

  @UseGuards(JwtAuthGuard)
  @Get('verify')
  verify() {
    return new SuccessResponseDto('Token is valid', { valid: true });
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  async getProfile(@Req() req: AuthRequest) {
    const userId = Number(req.user.userId ?? req.user.id_usuario);
    const user = await this.authService.getUserById(userId);
    return new SuccessResponseDto('Profile retrieved successfully', user);
  }

  @UseGuards(JwtAuthGuard)
  @Put('profile')
  async updateProfile(@Req() req: AuthRequest, @Body() dto: UpdateProfileDto) {
    const userId = Number(req.user.userId ?? req.user.id_usuario);
    const user = await this.authService.updateProfile(userId, dto);
    return new SuccessResponseDto('Profile updated successfully', user);
  }

  @UseGuards(JwtAuthGuard)
  @Put('change-password')
  async changePassword(
    @Req() req: AuthRequest,
    @Body() dto: ChangePasswordDto,
  ) {
    const userId = Number(req.user.userId ?? req.user.id_usuario);
    const result = await this.authService.changePassword(userId, dto);
    return new SuccessResponseDto(result.message, {
      access_token: result.access_token,
    });
  }

  @UseGuards(CredentialsThrottlerGuard)
  @Post('forgot-password')
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    const result = await this.authService.requestPasswordReset(dto.email);
    return new SuccessResponseDto(result.message, null);
  }

  @UseGuards(CredentialsThrottlerGuard)
  @Post('reset-password')
  async resetPassword(@Body() dto: ResetPasswordDto) {
    const result = await this.authService.resetPassword(
      dto.email,
      dto.code,
      dto.newPassword,
    );
    return new SuccessResponseDto(result.message, null);
  }
}
