import { Module } from '@nestjs/common';
import { SalesModule } from '../../../sales/sales.module'
import { ShopeeConversionSyncService } from './shopee-conversion-sync.service'
import { ShopeeService } from './shopee.service';
import { ShopeeController } from './shopee.controller';

@Module({
  imports: [SalesModule],
  exports: [ShopeeService],
  providers: [ShopeeService, ShopeeConversionSyncService],
  controllers: [ShopeeController]
})
export class ShopeeModule {}
