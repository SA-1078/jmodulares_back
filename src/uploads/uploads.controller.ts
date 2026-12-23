import {
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  IMAGE_EXTENSIONS,
  ImageStorageService,
  isImageOfType,
} from './image-storage.service';
import { SuccessResponseDto } from '../common/dto/response.dto';

@ApiTags('Uploads')
@Controller('uploads')
export class UploadsController {
  constructor(private readonly imageStorage: ImageStorageService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin', 'empleado')
  @Post('product-image')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        if (!Object.hasOwn(IMAGE_EXTENSIONS, file.mimetype)) {
          cb(
            new BadRequestException(
              'Solo se permiten imágenes JPG, PNG o WebP',
            ),
            false,
          );
          return;
        }
        cb(null, true);
      },
    }),
  )
  async uploadProductImage(@UploadedFile() file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No se recibió ningún archivo de imagen');
    }
    if (!isImageOfType(file.buffer, file.mimetype)) {
      throw new BadRequestException(
        'El archivo no es una imagen JPG, PNG o WebP válida',
      );
    }
    const saved = await this.imageStorage.saveProductImage(
      file.buffer,
      file.mimetype,
    );
    return new SuccessResponseDto('Image uploaded successfully', saved);
  }
}
