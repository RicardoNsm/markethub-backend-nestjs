
import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common'

import { v2 as cloudinary } from 'cloudinary'

@Injectable()
export class CloudinaryService {
  constructor() {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME
    const apiKey = process.env.CLOUDINARY_API_KEY
    const apiSecret = process.env.CLOUDINARY_API_SECRET

    if (!cloudName || !apiKey || !apiSecret) {
      throw new Error(
        'As credenciais do Cloudinary não foram configuradas no .env',
      )
    }

    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    })
  }

  async uploadMedia(file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Nenhum arquivo foi enviado.')
    }

    const imageTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/gif',
    ]

    const videoTypes = [
      'video/mp4',
      'video/webm',
      'video/quicktime',
    ]

    const isImage = imageTypes.includes(file.mimetype)
    const isVideo = videoTypes.includes(file.mimetype)

    if (!isImage && !isVideo) {
      throw new BadRequestException(
        'Formato inválido. Envie uma imagem ou vídeo permitido.',
      )
    }

    // Limite de 10 MB para imagens
    if (isImage && file.size > 10 * 1024 * 1024) {
      throw new BadRequestException(
        'A imagem deve ter no máximo 10 MB.',
      )
    }

    // Limite de 50 MB para vídeos
    if (isVideo && file.size > 50 * 1024 * 1024) {
      throw new BadRequestException(
        'O vídeo deve ter no máximo 50 MB.',
      )
    }

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: 'markethub/products',
          resource_type: 'auto',
        },
        (error, result) => {
          if (error || !result) {
            return reject(
              new InternalServerErrorException(
                'Não foi possível enviar a mídia para o Cloudinary.',
              ),
            )
          }

          resolve({
            url: result.secure_url,
            publicId: result.public_id,
            mediaType: isImage ? 'IMAGE' : 'VIDEO',
            format: result.format,
            bytes: result.bytes,
          })
        },
      )

      uploadStream.end(file.buffer)
    })
  }
}
