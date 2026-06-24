import { Test, TestingModule } from '@nestjs/testing';
import { ProductsService, Product } from './products.service';

describe('ProductsService', () => {
  let service: ProductsService;

  const mockProducts: Product[] = [
    {
      name: 'iPhone 12',
      description: 'iPhone 12 Technology celulares',
      price: '900.0 USD',
      url: 'https://example.com/iphone',
      imageUrl: 'https://example.com/iphone.png',
      category: 'Technology',
      variants: 'Color (Black, Blue)',
    },
    {
      name: 'Apple Watch Series 8',
      description: 'Apple Watch GPS Technology',
      price: '350.0 USD',
      url: 'https://example.com/watch',
      imageUrl: 'https://example.com/watch.png',
      category: 'Technology',
      variants: 'Size (44mm, 40mm)',
    },
    {
      name: "Men's Slide Slippers",
      description: 'Comfortable memory foam slippers Clothing',
      price: '23.0 USD',
      url: 'https://example.com/slippers',
      imageUrl: 'https://example.com/slippers.png',
      category: 'Clothing',
      variants: 'Size (6, 7, 8)',
    },
  ];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ProductsService],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
    // Inject in-memory catalogue instead of reading the real CSV
    (service as unknown as { products: Product[] })['products'] = mockProducts;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns up to 2 products matching the query', () => {
    const results = service.searchProducts('phone');
    expect(results.length).toBeLessThanOrEqual(2);
    expect(results[0].name).toBe('iPhone 12');
  });

  it('returns the most relevant product first', () => {
    const results = service.searchProducts('watch');
    expect(results[0].name).toBe('Apple Watch Series 8');
  });

  it('falls back to the first 2 products when nothing matches', () => {
    const results = service.searchProducts('zzznomatch');
    expect(results.length).toBe(2);
  });

  it('ignores tokens shorter than 3 characters', () => {
    // "a" and "an" are too short — falls back to first 2 products
    const results = service.searchProducts('a an');
    expect(results.length).toBe(2);
  });

  it('search is case-insensitive', () => {
    const results = service.searchProducts('IPHONE');
    expect(results[0].name).toBe('iPhone 12');
  });
});
