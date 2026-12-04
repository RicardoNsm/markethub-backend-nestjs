import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger'
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator'
import { Type } from 'class-transformer'

export class ProductMediaDTO {
  @ApiProperty({ description: 'URL pública da mídia' })
  @IsString()
  @IsNotEmpty()
  url!: string

  @ApiProperty({ enum: ['IMAGE', 'VIDEO'] })
  @IsIn(['IMAGE', 'VIDEO'])
  mediaType!: string

  @ApiPropertyOptional({ description: 'Indica se é a capa do produto' })
  @IsOptional()
  @IsBoolean()
  isCover?: boolean

  @ApiPropertyOptional({ description: 'Ordem de exibição' })
  @IsOptional()
  @IsInt()
  @Min(0)
  order?: number
}

export class ProductsRequestDTO {
  // Compatibilidade com o frontend antigo
  @ApiPropertyOptional({ description: 'Lista de URLs das imagens antigas', type: [String] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  images?: string[]

  // Novo formato para fotos e vídeos
  @ApiPropertyOptional({ type: [ProductMediaDTO] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductMediaDTO)
  @IsOptional()
  media?: ProductMediaDTO[]

  @ApiProperty({ description: 'product Url' })
  @IsString()
  @IsNotEmpty()
  productUrl!: string

  @ApiProperty({ description: 'product name' })
  @IsString()
  @IsNotEmpty()
  name!: string

  @ApiProperty({ description: 'product price' })
  @IsNumber()
  @IsNotEmpty()
  price!: number

  @ApiProperty({ description: 'product stock' })
  @IsNumber()
  @IsNotEmpty()
  stock!: number

  @ApiProperty({ description: 'product description', required: false })
  @IsString()
  @IsOptional()
  description!: string

  @ApiProperty({ description: 'product categoryId' })
  @IsString()
  @IsOptional()
  categoryId?: string
}

export class ProductsListItemDTO {
  @ApiProperty() id!: string
  @ApiProperty() images!: ProductMediaDTO[]
  @ApiProperty() productUrl!: string
  @ApiProperty() UserId!: string
  @ApiProperty() name!: string
  @ApiProperty() price!: number
  @ApiProperty() description!: string
  @ApiProperty() imageUrl!: string
  @ApiProperty({ format: 'date-time' }) createdAT!: string
  @ApiProperty({ format: 'date-time' }) updatedAT!: string
}
