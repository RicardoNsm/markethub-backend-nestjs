import { SaleStatus } from '@prisma/client'
import { PrismaService } from '../../prisma/prisma.service'
import { SalesService } from './sales.service'

describe('SalesService', () => {
  it('associates conversions with the tracking owner and refreshes the wallet', async () => {
    const transaction = {
      sale: {
        findMany: jest.fn().mockResolvedValue([]),
        upsert: jest.fn().mockResolvedValue(undefined),
        aggregate: jest.fn().mockResolvedValue({ _sum: { commission: 3.5 } }),
      },
      wallet: {
        upsert: jest.fn().mockResolvedValue(undefined),
      },
    }
    const prisma = {
      affiliateLink: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      product: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ trackingId: 'mhABC123', userId: 'user-1' }]),
      },
      $transaction: jest.fn((callback) => callback(transaction)),
    }
    const service = new SalesService(prisma as unknown as PrismaService)

    const result = await service.syncShopeeConversions([
      {
        conversionId: 'conversion-1',
        utmContent: 'mhABC123',
        totalCommission: '3.50',
        orders: [
          {
            orderId: 'order-1',
            orderStatus: 'COMPLETED',
            items: [
              {
                itemPrice: '10.00',
                qty: 2,
                itemTotalCommission: '3.50',
              },
            ],
          },
        ],
      },
    ])

    expect(result).toEqual({ synced: 1 })
    expect(transaction.sale.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { orderId: 'order-1' },
        create: expect.objectContaining({
          trackingId: 'mhABC123',
          userId: 'user-1',
          commission: '3.50',
          saleAmount: '20.00',
          status: SaleStatus.APPROVED,
        }),
      }),
    )
    expect(transaction.wallet.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1' },
        update: { balance: 3.5 },
      }),
    )
  })

  it('does not persist conversions without a matching tracking owner', async () => {
    const prisma = {
      affiliateLink: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      product: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      $transaction: jest.fn(),
    }
    const service = new SalesService(prisma as unknown as PrismaService)

    const result = await service.syncShopeeConversions([
      {
        conversionId: 'conversion-1',
        utmContent: 'unknown-tracking-id',
        orders: [{ orderId: 'order-1', orderStatus: 'COMPLETED' }],
      },
    ])

    expect(result).toEqual({ synced: 0 })
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })
})
