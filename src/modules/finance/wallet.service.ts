import { Injectable } from '@nestjs/common'
import { SaleStatus } from '@prisma/client'
import { PrismaService } from '../../prisma/prisma.service'

@Injectable()
export class WalletService {
  constructor(private readonly prisma: PrismaService) {}

  async getWallet(userId: string) {
    return this.prisma.wallet.upsert({
      where: { userId },
      create: { userId },
      update: {},
      select: { id: true, balance: true },
    })
  }

  async getTransactions(userId: string) {
    return this.prisma.sale.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true,
        orderId: true,
        trackingId: true,
        commission: true,
        saleAmount: true,
        status: true,
        createdAt: true,
      },
    })
  }

  async getDashboard(userId: string) {
    const [wallet, approved, pending, total, recentSales] = await Promise.all([
      this.getWallet(userId),
      this.prisma.sale.aggregate({
        where: { userId, status: SaleStatus.APPROVED },
        _sum: { commission: true },
      }),
      this.prisma.sale.aggregate({
        where: { userId, status: SaleStatus.PENDING },
        _sum: { commission: true },
      }),
      this.prisma.sale.aggregate({
        where: { userId },
        _count: { _all: true },
      }),
      this.prisma.sale.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true,
          orderId: true,
          commission: true,
          saleAmount: true,
          status: true,
          createdAt: true,
        },
      }),
    ])

    return {
      wallet,
      summary: {
        approvedCommission: approved._sum.commission ?? 0,
        pendingCommission: pending._sum.commission ?? 0,
        salesCount: total._count._all,
      },
      recentSales,
    }
  }
}
