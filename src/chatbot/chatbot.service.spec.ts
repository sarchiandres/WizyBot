import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { InternalServerErrorException } from '@nestjs/common';
import { ChatbotService } from './chatbot.service';
import { ProductsService } from '../products/products.service';
import { CurrencyService } from '../currency/currency.service';

const mockCreate = jest.fn();

jest.mock('openai', () => {
  const MockOpenAI = jest.fn().mockImplementation(() => ({
    chat: { completions: { create: mockCreate } },
  }));
  return { default: MockOpenAI, __esModule: true };
});

describe('ChatbotService', () => {
  let service: ChatbotService;
  let productsService: jest.Mocked<ProductsService>;
  let currencyService: jest.Mocked<CurrencyService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ChatbotService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              key === 'OPENAI_MODEL' ? 'gpt-4o-mini' : 'test-key',
          },
        },
        {
          provide: ProductsService,
          useValue: { searchProducts: jest.fn().mockReturnValue([]) },
        },
        {
          provide: CurrencyService,
          useValue: { convertCurrencies: jest.fn().mockResolvedValue(92) },
        },
      ],
    }).compile();

    service = module.get<ChatbotService>(ChatbotService);
    productsService = module.get(ProductsService);
    currencyService = module.get(CurrencyService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns the LLM answer directly when no tool calls are needed', async () => {
    mockCreate.mockResolvedValueOnce({
      choices: [
        {
          finish_reason: 'stop',
          message: { content: 'Here are some products for you!', tool_calls: null },
        },
      ],
    });

    const result = await service.chat('I am looking for a phone');
    expect(result).toBe('Here are some products for you!');
  });

  it('calls searchProducts tool and returns final answer', async () => {
    productsService.searchProducts.mockReturnValue([
      {
        name: 'iPhone 12',
        description: 'iPhone 12 Technology',
        price: '900.0 USD',
        url: 'https://example.com',
        imageUrl: 'https://example.com/img.png',
        category: 'Technology',
        variants: '',
      },
    ]);

    // First  call: requests searchProducts
    mockCreate.mockResolvedValueOnce({
      choices: [
        {
          finish_reason: 'tool_calls',
          message: {
            content: null,
            tool_calls: [
              {
                id: 'call_1',
                function: {
                  name: 'searchProducts',
                  arguments: JSON.stringify({ query: 'phone' }),
                },
              },
            ],
          },
        },
      ],
    });

    // Second  call: returns final answer
    mockCreate.mockResolvedValueOnce({
      choices: [
        {
          finish_reason: 'stop',
          message: { content: 'I found the iPhone 12 for $900!', tool_calls: null },
        },
      ],
    });

    const result = await service.chat('I am looking for a phone');
    expect(productsService.searchProducts).toHaveBeenCalledWith('phone');
    expect(result).toBe('I found the iPhone 12 for $900!');
  });

  it('calls convertCurrencies tool and returns final answer', async () => {
    // First  call: requests convertCurrencies
    mockCreate.mockResolvedValueOnce({
      choices: [
        {
          finish_reason: 'tool_calls',
          message: {
            content: null,
            tool_calls: [
              {
                id: 'call_2',
                function: {
                  name: 'convertCurrencies',
                  arguments: JSON.stringify({ amount: 100, from: 'USD', to: 'EUR' }),
                },
              },
            ],
          },
        },
      ],
    });

    // Second  call: returns final answer
    mockCreate.mockResolvedValueOnce({
      choices: [
        {
          finish_reason: 'stop',
          message: { content: '100 USD is 92 EUR.', tool_calls: null },
        },
      ],
    });

    const result = await service.chat('Convert 100 USD to EUR');
    expect(currencyService.convertCurrencies).toHaveBeenCalledWith(100, 'USD', 'EUR');
    expect(result).toBe('100 USD is 92 EUR.');
  });

  it('throws InternalServerErrorException when OpenAI fails', async () => {
    mockCreate.mockRejectedValueOnce(new Error('OpenAI network error'));
    await expect(service.chat('hello')).rejects.toThrow(
      InternalServerErrorException,
    );
  });
});
