import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  ParseIntPipe,
  Delete,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard';
import { getAuthUserId, isStaff } from '../auth/auth-user.util';
import type { AuthRequest, OptionalAuthRequest } from '../auth/auth-user.util';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { SuccessResponseDto } from '../common/dto/response.dto';

@ApiTags('Comments')
@Controller('comments')
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @UseGuards(OptionalJwtAuthGuard)
  @Post()
  async create(@Body() dto: CreateCommentDto, @Req() req: OptionalAuthRequest) {
    // El autor sale del token, nunca de la petición. Sin sesión queda pendiente
    // de aprobación.
    const comment = await this.commentsService.create({
      ...dto,
      usuario_id: req.user ? getAuthUserId({ user: req.user }) : undefined,
      moderado: Boolean(req.user),
    });
    return new SuccessResponseDto('Comment added successfully', comment);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  async findAll(@Req() req: OptionalAuthRequest) {
    const comments = await this.commentsService.findAll(isStaff(req.user));
    return new SuccessResponseDto('Comments retrieved successfully', comments);
  }

  @Get('product/:id')
  async findByProduct(@Param('id', ParseIntPipe) id: number) {
    const [comments, summary] = await Promise.all([
      this.commentsService.findByProduct(id),
      this.commentsService.getRatingSummary(id),
    ]);
    return new SuccessResponseDto('Product comments retrieved successfully', {
      items: comments,
      summary,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCommentDto,
    @Req() req: AuthRequest,
  ) {
    const updatedComment = await this.commentsService.update(id, dto, {
      userId: getAuthUserId(req),
      isStaff: isStaff(req.user),
    });
    return new SuccessResponseDto(
      'Comment updated successfully',
      updatedComment,
    );
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'empleado')
  @Delete(':id')
  async delete(@Param('id', ParseIntPipe) id: number) {
    await this.commentsService.delete(id);
    return new SuccessResponseDto('Comment deleted successfully', null);
  }
}
