
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common'

import {
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiResponse,
} from '@nestjs/swagger'

import { FileInterceptor } from '@nestjs/platform-express'

import { JwtAuthGuard } from '../../common/guards/jwt-auth/jwt-auth.guard'

import {
  ProductsListItemDTO,
  ProductsRequestDTO,
} from './products.dto'

import { ProductsService } from './products.service'
import { CloudinaryService } from './cloudinary.service'

@Controller({
  path: 'products',
  version: '1',
})
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  // Listar todos os produtos
  @Get()
  @ApiResponse({
    type: [ProductsListItemDTO],
  })
  findAll() {
    return this.productsService.findAll()
  }

  // Enviar imagem ou vídeo para o Cloudinary
  @UseGuards(JwtAuthGuard)
  @Post('upload-media')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary', 
        },
      },
    },
  })
  uploadMedia(@UploadedFile() file: Express.Multer.File) {
    return this.cloudinaryService.uploadMedia(file)
  }

  // Listar produtos do usuário autenticado
  @UseGuards(JwtAuthGuard)
  @Get('/me')
  @ApiResponse({
    type: ProductsListItemDTO,
  })
  findMeProduct() {
    const data = this.productsService.findMeProduct()

    console.log(
      'DADOS DO PRISMA NO BACKEND:',
      JSON.stringify(data, null, 2),
    )

    return data
  }

  // Buscar produto pelo ID
  @UseGuards(JwtAuthGuard)
  @Get(':productId')
  @ApiResponse({
    type: ProductsListItemDTO,
  })
  findById(
    @Param('productId', ParseUUIDPipe)
    productId: string,
  ) {
    return this.productsService.findById(productId)
  }

  // Cadastrar produto
  @UseGuards(JwtAuthGuard)
  @Post()
  @ApiCreatedResponse({
    type: ProductsListItemDTO,
  })
  @HttpCode(HttpStatus.CREATED)
  create(@Body() data: ProductsRequestDTO) {
    return this.productsService.create(data)
  }

  // Atualizar produto
  @UseGuards(JwtAuthGuard)
  @Put(':productId')
  @ApiOkResponse({
    type: ProductsListItemDTO,
  })
  update(
    @Param('productId', ParseUUIDPipe)
    productId: string,
    @Body() data: ProductsRequestDTO,
  ) {
    return this.productsService.update(productId, data)
  }

  // Excluir produto
  @Delete(':productId')
  @ApiNoContentResponse()
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('productId', ParseUUIDPipe)
    productId: string,
  ) {
    return this.productsService.remove(productId)
  }
}
