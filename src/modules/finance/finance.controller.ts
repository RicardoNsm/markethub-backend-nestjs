import { Controller, Get, UseGuards } from '@nestjs/common'
import { AuthGuard } from '@nestjs/passport'
import type { User } from '@prisma/client'
import { AuthenticatedUser } from '../../common/decorators/authenticated-user.decorator'
import { WalletService } from './wallet.service'

@Controller({ path: 'finance', version: '1' })
@UseGuards(AuthGuard('jwt'))
export class FinanceController {
  constructor(private readonly walletService: WalletService) {}

  @Get('wallet')
  getWallet(@AuthenticatedUser() user: User) {
    return this.walletService.getWallet(user.id)
  }

  @Get('wallet/transactions')
  getTransactions(@AuthenticatedUser() user: User) {
    return this.walletService.getTransactions(user.id)
  }

  @Get('dashboard')
  getDashboard(@AuthenticatedUser() user: User) {
    return this.walletService.getDashboard(user.id)
  }
}
