import {
  ConflictException,
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Comment } from './entities/comment.entity';
import { SaleDetail } from '../sales/sale-detail.entity';
import { PAID_FLOW_STATUSES } from '../sales/sales-state-machine.helper';
import { User } from '../users/user.entity';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';

/** Estos listados son públicos: del autor solo se expone su id y nombre. */
function toPublicAuthor(usuario?: User | null) {
  return usuario
    ? { id_usuario: usuario.id_usuario, nombre: usuario.nombre }
    : null;
}

@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(Comment)
    private readonly commentRepository: Repository<Comment>,
    @InjectRepository(SaleDetail)
    private readonly saleDetailRepository: Repository<SaleDetail>,
  ) {}

  /**
   * Una reseña por persona y silla. Se publica al momento si la compró; si no,
   * queda pendiente de que el personal la apruebe.
   */
  async create(dto: CreateCommentDto, userId: number): Promise<Comment> {
    const { id_producto, calificacion, comentario } = dto;
    if (
      await this.commentRepository.existsBy({ id_producto, usuario_id: userId })
    ) {
      throw new ConflictException('Ya enviaste una reseña de esta silla');
    }
    const comprada = await this.saleDetailRepository.existsBy({
      id_producto,
      venta: { id_usuario: userId, estado: In([...PAID_FLOW_STATUSES]) },
    });
    const comment = this.commentRepository.create({
      id_producto,
      calificacion,
      comentario,
      usuario_id: userId,
      moderado: comprada,
    });
    return this.commentRepository.save(comment);
  }

  async findAll(includeHidden = false): Promise<any[]> {
    const comments = await this.commentRepository.find({
      where: includeHidden ? {} : { moderado: true },
      relations: ['usuario', 'producto'],
      order: { fecha: 'DESC' },
      take: 100,
    });

    return comments.map((c) => ({
      ...c,
      usuario: toPublicAuthor(c.usuario),
      authorName: c.usuario?.nombre || c.autor_nombre || 'Cliente JModulares',
      nombre_usuario:
        c.usuario?.nombre || c.autor_nombre || 'Cliente JModulares',
      productName: c.producto?.nombre || 'Silla JModulares',
    }));
  }

  async findByProduct(productId: number): Promise<any[]> {
    const comments = await this.commentRepository.find({
      where: { id_producto: productId, moderado: true },
      relations: ['usuario'],
      order: { fecha: 'DESC' },
    });

    return comments.map((c) => ({
      ...c,
      usuario: toPublicAuthor(c.usuario),
      authorName: c.usuario?.nombre || c.autor_nombre || 'Cliente JModulares',
    }));
  }

  async getRatingSummary(
    productId: number,
  ): Promise<{ promedio: number; total: number }> {
    const row = await this.commentRepository
      .createQueryBuilder('comment')
      .select('AVG(comment.calificacion)', 'avg')
      .addSelect('COUNT(comment.id_resena)', 'count')
      .where('comment.id_producto = :productId AND comment.moderado = true', {
        productId,
      })
      .getRawOne();

    return {
      promedio: row?.avg ? Number(Number(row.avg).toFixed(1)) : 0,
      total: Number(row?.count || 0),
    };
  }

  async update(
    id: number,
    dto: UpdateCommentDto,
    requester: { userId: number; isStaff: boolean },
  ): Promise<Comment> {
    const comment = await this.commentRepository.findOne({
      where: { id_resena: id },
    });
    if (!comment) {
      throw new NotFoundException(`Comment with ID ${id} not found`);
    }
    if (!requester.isStaff) {
      if (Number(comment.usuario_id) !== requester.userId) {
        throw new ForbiddenException('Solo puedes editar tus propias reseñas');
      }
      if (dto.moderado !== undefined) {
        throw new ForbiddenException('No tienes permiso para moderar reseñas');
      }
    }
    Object.assign(comment, dto);
    return this.commentRepository.save(comment);
  }

  async delete(id: number): Promise<void> {
    await this.commentRepository.delete(id);
  }
}
