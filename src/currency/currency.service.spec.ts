import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import axios from 'axios';
import { CurrencyService } from './currency.service';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const MOCK_RATES = { USD: 1, EUR: 0.92, CAD: 1.36 };

describe('CurrencyService', () => {
  let service: CurrencyService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CurrencyService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string) =>
              key === 'OPEN_EXCHANGE_RATES_APP_ID' ? 'test-app-id' : undefined,
          },
        },
      ],
    }).compile();

    service = module.get<CurrencyService>(CurrencyService);

    mockedAxios.get.mockResolvedValue({ data: { rates: MOCK_RATES } });
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('converts USD to EUR correctly', async () => {
    
    const result = await service.convertCurrencies(100, 'USD', 'EUR');
    expect(result).toBe(92);
  });

  it('converts EUR to CAD via USD pivot', async () => {
    const expected = Math.round((350 / 0.92) * 1.36 * 100) / 100;
    const result = await service.convertCurrencies(350, 'EUR', 'CAD');
    expect(result).toBe(expected);
  });

  it('throws BadRequestException for unknown source currency', async () => {
    await expect(service.convertCurrencies(100, 'XYZ', 'USD')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('throws BadRequestException for unknown target currency', async () => {
    await expect(service.convertCurrencies(100, 'USD', 'XYZ')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('throws ServiceUnavailableException when API is unreachable', async () => {
    mockedAxios.get.mockRejectedValueOnce(new Error('Network Error'));
    await expect(service.convertCurrencies(100, 'USD', 'EUR')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });

  it('throws ServiceUnavailableException when APP_ID is missing', async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CurrencyService,
        { provide: ConfigService, useValue: { get: () => undefined } },
      ],
    }).compile();

    const serviceNoKey = module.get<CurrencyService>(CurrencyService);
    await expect(serviceNoKey.convertCurrencies(100, 'USD', 'EUR')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});
