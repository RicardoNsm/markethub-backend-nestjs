import { Injectable } from '@nestjs/common'
import { SaleStatus } from '@prisma/client'
import type { ShopeeConversion } from '../affiliates/integrations/shopee/shopee.service'
import { PrismaService } from '../../prisma/prisma.service'

@Injectable()
export class SalesService {
  constructor(private readonly prisma: PrismaService) {}

  async syncShopeeConversions(conversions: ShopeeConversion[]) {
    const trackingIds = Array.from(
      new Set(
        conversions
          .map((conversion) => conversion.utmContent?.trim())
          .filter((trackingId): trackingId is string => Boolean(trackingId)),
      ),
    )

    if (trackingIds.length === 0) {
      return { synced: 0 }
    }

    const [affiliateLinks, products] = await Promise.all([
      this.prisma.affiliateLink.findMany({
        where: { trackingId: { in: trackingIds } },
        select: { trackingId: true, createdBy: true },
      }),
      this.prisma.product.findMany({
        where: { trackingId: { in: trackingIds } },
        select: { trackingId: true, userId: true },
      }),
    ])
    const owners = new Map<string, string>()

    for (const link of affiliateLinks) {
      owners.set(link.trackingId, link.createdBy)
    }
    for (const product of products) {
      if (product.trackingId && !owners.has(product.trackingId)) {
        owners.set(product.trackingId, product.userId)
      }
    }

    const sales = new Map<
      string,
      {
        orderId: string
        trackingId: string
        userId: string
        commission: string
        saleAmount: string
        status: SaleStatus
      }
    >()

    for (const conversion of conversions) {
      const trackingId = conversion.utmContent?.trim()
      const userId = trackingId ? owners.get(trackingId) : undefined
      if (!trackingId || !userId || !conversion.orders?.length) {
        continue
      }

      for (const order of conversion.orders) {
        const orderId = String(order.orderId)
        const items = order.items ?? []
        const itemCommissions = items
          .filter((item) => item.itemTotalCommission !== undefined)
          .map((item) => toAmount(item.itemTotalCommission))
        const commission =
          itemCommissions.length > 0
            ? itemCommissions.reduce((total, amount) => total + amount, 0)
            : conversion.orders.length === 1
              ? toAmount(conversion.totalCommission)
              : 0
        const saleAmount = items.reduce(
          (total, item) =>
            total + toAmount(item.itemPrice) * (item.qty ?? 1),
          0,
        )

        sales.set(orderId, {
          orderId,
          trackingId,
          userId,
          commission: commission.toFixed(2),
          saleAmount: saleAmount.toFixed(2),
          status: getSaleStatus(order.orderStatus),
        })
      }
    }

    if (sales.size === 0) {
      return { synced: 0 }
    }

    const records = Array.from(sales.values())
    const affectedUserIds = new Set(records.map((sale) => sale.userId))

    await this.prisma.$transaction(async (transaction) => {
      const existingSales = await transaction.sale.findMany({
        where: { orderId: { in: records.map((sale) => sale.orderId) } },
        select: { userId: true },
      })
      for (const sale of existingSales) {
        affectedUserIds.add(sale.userId)
      }

      for (const sale of records) {
        await transaction.sale.upsert({
          where: { orderId: sale.orderId },
          create: sale,
          update: {
            trackingId: sale.trackingId,
            userId: sale.userId,
            commission: sale.commission,
            saleAmount: sale.saleAmount,
            status: sale.status,
          },
        })
      }

      for (const userId of affectedUserIds) {
        const approvedSales = await transaction.sale.aggregate({
          where: { userId, status: SaleStatus.APPROVED },
          _sum: { commission: true },
        })
        await transaction.wallet.upsert({
          where: { userId },
          create: { userId, balance: approvedSales._sum.commission ?? 0 },
          update: { balance: approvedSales._sum.commission ?? 0 },
        })
      }
    })

    return { synced: records.length }
  }
}

function toAmount(value: string | number | undefined) {
  if (value === undefined) {
    return 0
  }

  const amount = Number(value)
  if (!Number.isFinite(amount)) {
    throw new Error(`Valor de conversão inválido recebido da Shopee: ${value}`)
  }
  return amount
}

function getSaleStatus(status: string): SaleStatus {
  const normalizedStatus = status.toUpperCase()
  if (normalizedStatus.includes('CANCEL')) {
    return SaleStatus.CANCELLED
  }
  if (
    normalizedStatus.includes('COMPLETED') ||
    normalizedStatus.includes('APPROVED') ||
    normalizedStatus.includes('SETTLED')
  ) {
    return SaleStatus.APPROVED
  }
  return SaleStatus.PENDING
}
