import { Test, TestingModule } from '@nestjs/testing';
import { normalizeShopeeApiUrl, ShopeeService } from './shopee.service';

describe('ShopeeService', () => {
  let service: ShopeeService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ShopeeService],
    }).compile();

    service = module.get<ShopeeService>(ShopeeService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('uses the GraphQL endpoint when configured with the Shopee host root', () => {
    expect(normalizeShopeeApiUrl('https://open-api.affiliate.shopee.com.br/')).toBe(
      'https://open-api.affiliate.shopee.com.br/graphql',
    );
  });

  it('preserves an explicitly configured API path', () => {
    expect(normalizeShopeeApiUrl('https://open-api.affiliate.shopee.com.br/graphql')).toBe(
      'https://open-api.affiliate.shopee.com.br/graphql',
    );
  });
});
