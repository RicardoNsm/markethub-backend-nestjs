import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'

import { Prisma } from '@prisma/client'
import { RequestContextService } from '../../common/services/request-context/request-context.service'
import { PrismaService } from '../../prisma/prisma.service'
import { ShopeeService } from '../affiliates/integrations/shopee/shopee.service'
import { generateTrackingId } from '../affiliates/integrations/shopee/utils/generate-tracking-id'
import { UsersService } from '../users/users.service'
import { ProductsRequestDTO } from './products.dto'

type ProductMediaData = {
  imageUrl: string
  mediaType: string
  isCover: boolean
  order: number
}

// Converte o formato antigo e o novo para o formato do banco.
function normalizeMedia(
  data: ProductsRequestDTO,
): ProductMediaData[] | undefined {
  if (data.media !== undefined) {
    const covers = data.media.filter((item) => item.isCover === true)

    if (data.media.length > 0 && covers.length !== 1) {
      throw new BadRequestException(
        'O produto deve possuir exatamente uma mídia de capa.',
      )
    }

    if (covers.some((item) => item.mediaType !== 'IMAGE')) {
      throw new BadRequestException(
        'A capa do produto precisa ser uma imagem.',
      )
    }

    return data.media.map((item, index) => ({
      imageUrl: item.url,
      mediaType: item.mediaType,
      isCover: item.isCover ?? false,
      order: item.order ?? index,
    }))
  }

  if (data.images !== undefined) {
    return data.images.map((url, index) => ({
      imageUrl: url,
      mediaType: 'IMAGE',
      isCover: index === 0,
      order: index,
    }))
  }

  return undefined
}

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly requestContext: RequestContextService,
    private readonly userService: UsersService,
    private readonly shopeeService: ShopeeService,
  ) {}

  findAll() {
    return this.prisma.product.findMany({
      include: {
        images: {
          orderBy: {
            order: 'asc',
          },
        },
      },
    })
  }

  findById(id: string) {
    return this.prisma.product.findFirst({
      where: { id },
      include: {
        images: {
          orderBy: {
            order: 'asc',
          },
        },
      },
    })
  }

  async findMeProduct() {
    const userId = this.requestContext.getUserId()

    return this.prisma.product.findMany({
      where: {
        userId,
      },
      include: {
        images: {
          orderBy: {
            order: 'asc',
          },
        },
      },
    })
  }

  async create(data: ProductsRequestDTO) {
    const userId = this.requestContext.getUserId()

    const user = await this.userService.findById(userId)

    if (!user) {
      throw new NotFoundException('Usuário não encontrado.')
    }

    if (!user.stores || user.stores.length === 0) {
      throw new NotFoundException(
        'Este usuário não possui uma loja cadastrada para associar ao produto.',
      )
    }

    if (!data.categoryId) {
      throw new BadRequestException(
        'A categoria do produto é obrigatória.',
      )
    }

    const category = await this.prisma.category.findUnique({
      where: { id: data.categoryId },
      select: { id: true },
    })

    if (!category) {
      throw new BadRequestException('Categoria não encontrada.')
    }

    const storeId = user.stores[0].id

    const mediaItems = normalizeMedia(data)

    let affiliateData = {
      affiliateUrl: null as string | null,
      trackingId: null as string | null,
      shopeeItemId: null as string | null,
      shopeeShopId: null as string | null,
      affiliateGenerated: false,
    }

    if (data.productUrl.includes('shopee.com.br')) {
      const trackingId = generateTrackingId()

      const shopee =
        await this.shopeeService.generateAffiliateLink(
          data.productUrl,
          trackingId,
        )

      affiliateData = {
        affiliateUrl: shopee.affiliateUrl,
        trackingId,
        shopeeItemId: null,
        shopeeShopId: null,
        affiliateGenerated: true,
      }
    }

    return this.prisma.product.create({
      data: {
        productUrl: data.productUrl,
        name: data.name,
        description: data.description,
        price: data.price,
        stock: data.stock,
        userId,
        storeId,
        categoryId: data.categoryId,

        ...affiliateData,

        images: mediaItems?.length
          ? {
              create: mediaItems,
            }
          : undefined,
      } as Prisma.ProductUncheckedCreateInput,
      include: {
        images: {
          orderBy: {
            order: 'asc',
          },
        },
      },
    })
  }

  async update(id: string, data: ProductsRequestDTO) {
    const mediaItems = normalizeMedia(data)

    return this.prisma.product.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        price: data.price,
        stock: data.stock,

        ...(data.categoryId && {
          category: {
            connect: { id: data.categoryId },
          },
        }),

        ...(mediaItems !== undefined && {
          images: {
            deleteMany: {},
            create: mediaItems,
          },
        }),
      },
      include: {
        images: {
          orderBy: {
            order: 'asc',
          },
        },
      },
    })
  }

  async remove(id: string) {
    try {
      return await this.prisma.product.delete({
        where: { id },
      })
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException(
          `Produto com o ID ${id} não foi encontrado.`,
        )
      }

      throw error
    }
  }
}
