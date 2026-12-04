import { Module } from '@nestjs/common'
import { RequestContextService } from '../../common/services/request-context/request-context.service'
import { PrismaService } from '../../prisma/prisma.service'
import { ShopeeModule } from '../affiliates/integrations/shopee/shopee.module'
import { UsersModule } from '../users/users.module'
import { ProductsController } from './products.controller'
import { ProductsService } from './products.service'
import { CloudinaryService } from './cloudinary.service'

@Module({
  imports: [UsersModule, ShopeeModule],
  controllers: [ProductsController],
  providers: [ProductsService, PrismaService, CloudinaryService, RequestContextService],
})
export class ProductsModule {}
