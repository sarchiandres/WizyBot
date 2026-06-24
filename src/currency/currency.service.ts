import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError } from 'axios';

/** Response shape returned by Open Exchange Rates /latest.json */
interface OpenExchangeRatesResponse {
  disclaimer: string;
  license: string;
  timestamp: number;
  base: string;           // always "USD" on the free tier
  rates: Record<string, number>;
}

@Injectable()
export class CurrencyService {
  private readonly logger = new Logger(CurrencyService.name);
  private readonly apiBase = 'https://openexchangerates.org/api';

  constructor(private readonly configService: ConfigService) {}

  /**
   * Convert an amount from one currency to another using the latest
   * rates from Open Exchange Rates.
   *
   * Free tier rates are all relative to USD, so conversion goes:
   *   amount → USD → target
   *
   * @throws BadRequestException           if a currency code is unknown
   * @throws ServiceUnavailableException   if the rates API is unreachable
   */
  async convertCurrencies(
    amount: number,
    from: string,
    to: string,
  ): Promise<number> {
    const appId = this.configService.get<string>('OPEN_EXCHANGE_RATES_APP_ID');

    if (!appId) {
      throw new ServiceUnavailableException(
        'Currency conversion is not configured on this server.',
      );
    }

    let rates: Record<string, number>;

    try {
      const url = `${this.apiBase}/latest.json?app_id=${appId}`;
      this.logger.log('Fetching exchange rates from Open Exchange Rates');
      const { data } = await axios.get<OpenExchangeRatesResponse>(url);
      rates = data.rates;
    } catch (err) {
      const status = (err as AxiosError)?.response?.status;
      this.logger.error(`Open Exchange Rates request failed: ${String(err)}`);
      if (status === 401 || status === 403) {
        throw new ServiceUnavailableException(
          'Currency API authentication failed. Check OPEN_EXCHANGE_RATES_APP_ID.',
        );
      }
      throw new ServiceUnavailableException(
        'Currency conversion service is temporarily unavailable.',
      );
    }

    const fromUpper = from.toUpperCase();
    const toUpper = to.toUpperCase();

    if (!rates[fromUpper]) {
      throw new BadRequestException(`Unknown source currency: ${fromUpper}`);
    }
    if (!rates[toUpper]) {
      throw new BadRequestException(`Unknown target currency: ${toUpper}`);
    }

    // Convert source → USD → target
    const amountInUsd = amount / rates[fromUpper];
    const converted = amountInUsd * rates[toUpper];
    return Math.round(converted * 100) / 100;
  }
}
