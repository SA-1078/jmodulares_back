import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Comment } from './entities/comment.entity';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';

@Injectable()
export class CommentsService {
  constructor(
    @InjectRepository(Comment)
    private readonly commentRepository: Repository<Comment>,
  ) {}

  async create(createCommentDto: CreateCommentDto): Promise<Comment> {
    const comment = this.commentRepository.create(createCommentDto);
    return this.commentRepository.save(comment);
  }

  async findAll(): Promise<any[]> {
    const comments = await this.commentRepository.find({
      relations: ['usuario', 'producto'],
      order: { fecha: 'DESC' },
      take: 100,
    });

    return comments.map((c) => ({
      ...c,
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

  async update(id: number, dto: UpdateCommentDto): Promise<Comment> {
    const comment = await this.commentRepository.findOne({
      where: { id_resena: id },
    });
    if (!comment) {
      throw new NotFoundException(`Comment with ID ${id} not found`);
    }
    Object.assign(comment, dto);
    return this.commentRepository.save(comment);
  }

  async delete(id: number): Promise<void> {
    await this.commentRepository.delete(id);
  }
}
