import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { SalesService } from '../../../sales/sales.service'
import { ShopeeService } from './shopee.service'

const SYNC_INTERVAL_MS = 60 * 60 * 1000
const LOOKBACK_DAYS = 30

@Injectable()
export class ShopeeConversionSyncService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ShopeeConversionSyncService.name)
  private timer?: NodeJS.Timeout
  private isSyncing = false

  constructor(
    private readonly shopeeService: ShopeeService,
    private readonly salesService: SalesService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      void this.sync()
    }, SYNC_INTERVAL_MS)
    this.timer.unref()
    void this.sync()
  }

  onModuleDestroy() {
    if (this.timer) {
      clearInterval(this.timer)
    }
  }

  private async sync() {
    if (this.isSyncing) {
      return
    }

    this.isSyncing = true
    try {
      const endDate = new Date()
      const startDate = new Date(endDate)
      startDate.setDate(startDate.getDate() - LOOKBACK_DAYS)
      const report = await this.shopeeService.getConversions(startDate, endDate)
      const result = await this.salesService.syncShopeeConversions(report.nodes)
      this.logger.log(`Conversões Shopee sincronizadas: ${result.synced}`)
    } catch (error) {
      const message = error instanceof Error ? error.stack ?? error.message : String(error)
      this.logger.error('Falha ao sincronizar conversões Shopee.', message)
    } finally {
      this.isSyncing = false
    }
  }
}
