import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import axios from 'axios';
import { randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';

// La extensión sale del tipo permitido, nunca del nombre que envía el usuario
export const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

/**
 * Las claves nuevas (sb_secret_...) no son JWT y van solo en `apikey`. Las
 * heredadas (service_role) también necesitan `Authorization`.
 */
function buildAuthHeaders(key: string): Record<string, string> {
  return key.startsWith('sb_')
    ? { apikey: key }
    : { apikey: key, Authorization: `Bearer ${key}` };
}

/** Comprueba el contenido real: el tipo declarado lo elige quien sube el archivo. */
export function isImageOfType(buffer: Buffer, mimetype: string): boolean {
  const hex = buffer.subarray(0, 8).toString('hex');
  switch (mimetype) {
    case 'image/jpeg':
      return hex.startsWith('ffd8ff');
    case 'image/png':
      return hex === '89504e470d0a1a0a';
    case 'image/webp':
      return (
        buffer.toString('latin1', 0, 4) === 'RIFF' &&
        buffer.toString('latin1', 8, 12) === 'WEBP'
      );
    default:
      return false;
  }
}

@Injectable()
export class ImageStorageService {
  private readonly logger = new Logger(ImageStorageService.name);

  async saveProductImage(
    buffer: Buffer,
    mimetype: string,
  ): Promise<{ filename: string; url: string }> {
    const filename = `chair-${randomUUID()}${IMAGE_EXTENSIONS[mimetype]}`;
    const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

    if (supabaseUrl && serviceKey) {
      const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'product-images';
      try {
        await axios.post(
          `${supabaseUrl}/storage/v1/object/${bucket}/${filename}`,
          buffer,
          {
            headers: {
              ...buildAuthHeaders(serviceKey),
              'Content-Type': mimetype,
            },
          },
        );
      } catch (error) {
        this.logger.error(
          'Error uploading image to Supabase Storage',
          error.response?.data || error.message,
        );
        throw new InternalServerErrorException('No se pudo guardar la imagen');
      }
      return {
        filename,
        url: `${supabaseUrl}/storage/v1/object/public/${bucket}/${filename}`,
      };
    }

    const isVercel = process.env.VERCEL === '1';
    if (isVercel) {
      this.logger.warn(
        'Imagen guardada en /tmp: se perderá. Configura SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.',
      );
    }
    const directory = path.join(
      isVercel
        ? path.join(os.tmpdir(), 'jmodulares-public')
        : path.join(process.cwd(), 'public'),
      'uploads',
      'products',
    );
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(path.join(directory, filename), buffer);
    return { filename, url: `/uploads/products/${filename}` };
  }
}
