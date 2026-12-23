import * as bcrypt from 'bcrypt';
import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { paginate, Pagination } from 'nestjs-typeorm-paginate';
import { User } from './user.entity';
import { removeUserWithData } from './user-removal.helper';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { QueryDto } from '../common/dto/query.dto';

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async create(createUserDto: CreateUserDto): Promise<User> {
    try {
      // El login busca el correo en minúsculas
      const email = normalizeEmail(createUserDto.email);
      // Check if email already exists
      const existingUser = await this.userRepository.findOne({
        where: { email },
      });

      if (existingUser) {
        throw new BadRequestException(
          'El correo electrónico ya está registrado',
        );
      }

      // Hashear la contraseña antes de guardarla
      const hashedPassword = await bcrypt.hash(createUserDto.password, 10);
      // Mapear DTO 'password' a Entidad 'password_hash' y excluir el password en texto plano
      const { password: _password, ...userData } = createUserDto;
      // Crear instancia de usuario con la data mapeada
      const user = this.userRepository.create({
        ...userData,
        email,
        password_hash: hashedPassword,
      });
      // Guardar en base de datos
      return await this.userRepository.save(user);
    } catch (err) {
      // Si es un BadRequestException que ya lanzamos, re-lanzarlo
      if (err instanceof BadRequestException) {
        throw err;
      }

      // Para otros errores de base de datos
      this.logger.error('Error creating user', err.stack);

      // Check for unique constraint violation (código de error de PostgreSQL)
      if (err.code === '23505') {
        throw new BadRequestException(
          'El correo electrónico ya está registrado',
        );
      }

      throw new InternalServerErrorException(
        'Error al crear usuario. Por favor intenta de nuevo.',
      );
    }
  }

  async findAll(queryDto: QueryDto): Promise<Pagination<User>> {
    try {
      const { page, limit, search, searchField, sort, order } = queryDto;

      const query = this.userRepository.createQueryBuilder('user');

      if (search) {
        // Lógica de búsqueda flexible por campo específico o general
        if (searchField) {
          switch (searchField) {
            case 'nombre':
              query.andWhere('user.nombre ILIKE :search', {
                search: `%${search}%`,
              });
              break;
            case 'email':
              query.andWhere('user.email ILIKE :search', {
                search: `%${search}%`,
              });
              break;
            default:
              query.andWhere(
                '(user.nombre ILIKE :search OR user.email ILIKE :search)',
                { search: `%${search}%` },
              );
          }
        } else {
          // Búsqueda general por nombre o email si no se especifica campo
          query.andWhere(
            '(user.nombre ILIKE :search OR user.email ILIKE :search)',
            { search: `%${search}%` },
          );
        }
      }

      // Ordenamiento dinámico con validación para prevenir SQL injection
      if (sort) {
        const allowedSortFields = [
          'id_usuario',
          'nombre',
          'email',
          'telefono',
          'rol',
          'fecha_registro',
        ];
        if (!allowedSortFields.includes(sort)) {
          throw new BadRequestException(
            `Invalid sort field. Allowed fields: ${allowedSortFields.join(', ')}`,
          );
        }
        query.orderBy(`user.${sort}`, order ?? 'ASC');
      } else {
        query.orderBy('user.id_usuario', 'DESC');
      }

      // Retornar resultados paginados
      return await paginate<User>(query, { page, limit });
    } catch (err) {
      if (err instanceof BadRequestException) {
        throw err;
      }
      this.logger.error('Error retrieving users', err.stack);
      throw new InternalServerErrorException('Failed to retrieve users');
    }
  }

  async hasAdmin(): Promise<boolean> {
    const adminCount = await this.userRepository.count({
      where: { rol: 'admin' },
    });
    return adminCount > 0;
  }

  async findOne(id: number): Promise<User> {
    try {
      const user = await this.userRepository.findOne({
        where: { id_usuario: id },
      });
      if (!user) {
        throw new NotFoundException(`User with ID ${id} not found`);
      }
      return user;
    } catch (err) {
      if (err instanceof NotFoundException) {
        throw err;
      }
      this.logger.error(`Error finding user with ID ${id}`, err.stack);
      throw new InternalServerErrorException('Failed to find user');
    }
  }

  async findByEmail(email: string): Promise<User | null> {
    try {
      return await this.userRepository.findOne({
        where: { email: normalizeEmail(email) },
      });
    } catch (err) {
      this.logger.error(`Error finding user by email ${email}`, err.stack);
      throw new InternalServerErrorException('Failed to find user by email');
    }
  }

  /** Solo para autenticación: incluye password_hash, que se omite por defecto. */
  async findByEmailWithPassword(email: string): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.password_hash')
      .where('user.email = :email', { email: normalizeEmail(email) })
      .getOne();
  }

  /** Solo para autenticación: incluye password_hash, que se omite por defecto. */
  async findByIdWithPassword(id: number): Promise<User> {
    const user = await this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.password_hash')
      .where('user.id_usuario = :id', { id })
      .getOne();
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    return user;
  }

  async update(id: number, updateUserDto: UpdateUserDto): Promise<User> {
    try {
      const user = await this.userRepository.findOne({
        where: { id_usuario: id },
      });
      if (!user) {
        throw new NotFoundException(`User with ID ${id} not found`);
      }

      const shouldRevokeTokens = Boolean(
        updateUserDto.password ||
        (updateUserDto.rol && updateUserDto.rol !== user.rol),
      );

      if (updateUserDto.password) {
        user.password_hash = await bcrypt.hash(updateUserDto.password, 10);
        delete updateUserDto.password;
      }

      if (updateUserDto.email) {
        updateUserDto.email = normalizeEmail(updateUserDto.email);
      }

      Object.assign(user, updateUserDto);
      if (shouldRevokeTokens) {
        user.token_version = (user.token_version ?? 0) + 1;
      }
      return await this.userRepository.save(user);
    } catch (err) {
      if (err instanceof NotFoundException) {
        throw err;
      }
      if (err.code === '23505') {
        throw new BadRequestException(
          'El correo electrónico ya está registrado',
        );
      }
      this.logger.error(`Error updating user with ID ${id}`, err.stack);
      throw new InternalServerErrorException('Failed to update user');
    }
  }

  async updateProfile(
    id: number,
    profileData: Partial<
      Pick<
        User,
        | 'nombre'
        | 'telefono'
        | 'tipo_identificacion'
        | 'identificacion'
        | 'razon_social'
        | 'provincia'
        | 'ciudad'
        | 'direccion_entrega'
      >
    >,
  ): Promise<User> {
    const user = await this.findOne(id);
    Object.assign(user, profileData);
    return await this.userRepository.save(user);
  }

  async findAuthStateById(
    id: number,
  ): Promise<Pick<
    User,
    'id_usuario' | 'email' | 'rol' | 'token_version'
  > | null> {
    return this.userRepository.findOne({
      where: { id_usuario: id },
      select: ['id_usuario', 'email', 'rol', 'token_version'],
    });
  }

  async incrementTokenVersion(id: number): Promise<void> {
    await this.userRepository.increment({ id_usuario: id }, 'token_version', 1);
  }

  async remove(id: number): Promise<User> {
    try {
      const user = await this.findOne(id);
      return await this.userRepository.manager.transaction((manager) =>
        removeUserWithData(manager, user),
      );
    } catch (err) {
      if (err instanceof NotFoundException) {
        throw err;
      }
      this.logger.error(`Error deleting user with ID ${id}`, err.stack);
      throw new InternalServerErrorException('Failed to delete user');
    }
  }
}
