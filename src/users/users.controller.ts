import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
  ForbiddenException,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { SuccessResponseDto } from '../common/dto/response.dto';
import { Pagination } from 'nestjs-typeorm-paginate';
import { User } from './user.entity';
import { QueryDto } from '../common/dto/query.dto';

interface AuthRequest {
  user?: { userId?: number; id_usuario?: number; rol?: string };
}

/** Así siempre queda al menos un administrador: el que hace el cambio. */
function assertNotSelf(id: number, req: AuthRequest | undefined, msg: string) {
  if (Number(req?.user?.userId ?? req?.user?.id_usuario) === id) {
    throw new BadRequestException(msg);
  }
}

function toPublicUser(user: User): Omit<User, 'password_hash'> {
  const { password_hash: _passwordHash, ...publicUser } = user;
  return publicUser;
}

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('has-admin')
  async hasAdmin() {
    const hasAdmin = await this.usersService.hasAdmin();
    return new SuccessResponseDto('Admin check completed', { hasAdmin });
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Post()
  async create(@Body() dto: CreateUserDto) {
    const user = await this.usersService.create(dto);
    return new SuccessResponseDto(
      'User created successfully',
      toPublicUser(user),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'empleado')
  @Get()
  async findAll(
    @Query() query: QueryDto,
  ): Promise<SuccessResponseDto<Pagination<User>>> {
    if (query.limit && query.limit > 100) {
      query.limit = 100;
    }

    const result = await this.usersService.findAll(query);
    return new SuccessResponseDto('Users retrieved successfully', result);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id')
  async findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() req?: AuthRequest,
  ) {
    if (req?.user) {
      const requesterId = Number(req.user.userId ?? req.user.id_usuario);
      const isStaff = req.user.rol === 'admin' || req.user.rol === 'empleado';
      if (!isStaff && requesterId !== id) {
        throw new ForbiddenException('No tienes permiso para ver este perfil');
      }
    }
    const user = await this.usersService.findOne(id);
    return new SuccessResponseDto(
      'User retrieved successfully',
      toPublicUser(user),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
    @Req() req?: AuthRequest,
  ) {
    if (dto.rol && dto.rol !== 'admin') {
      assertNotSelf(id, req, 'No puedes quitarte el rol de administrador');
    }
    const user = await this.usersService.update(id, dto);
    return new SuccessResponseDto(
      'User updated successfully',
      toPublicUser(user),
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Delete(':id')
  async remove(
    @Param('id', ParseIntPipe) id: number,
    @Req() req?: AuthRequest,
  ) {
    assertNotSelf(id, req, 'No puedes eliminar tu propia cuenta desde aquí');
    const user = await this.usersService.remove(id);
    return new SuccessResponseDto(
      'User deleted successfully',
      toPublicUser(user),
    );
  }
}
