import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { parse } from 'csv-parse/sync';
import * as fs from 'fs';
import * as path from 'path';

/** Shape of a raw row from products_list.csv (matches CSV column headers exactly) */
interface CsvRow {
  displayTitle: string;
  embeddingText: string;
  url: string;
  imageUrl: string;
  productType: string;
  discount: string;
  price: string;
  variants: string;
  createDate: string;
}

/** Normalised product shape used throughout the application */
export interface Product {
  name: string;
  description: string;
  price: string;
  url: string;
  imageUrl: string;
  category: string;
  variants: string;
}

@Injectable()
export class ProductsService implements OnModuleInit {
  private readonly logger = new Logger(ProductsService.name);
  private products: Product[] = [];

  /** Load the CSV once when the module initialises */
  onModuleInit(): void {
    const csvPath = path.join(__dirname, '..', 'data', 'Full Stack Test products_list.csv');
    const raw = fs.readFileSync(csvPath, 'utf-8');

    // The source CSV has unescaped inch-marks (e.g. 8" Knife) inside
    // double-quoted fields. Double them so csv-parse can handle the file.
    const sanitized = raw.replace(/(\d)"( )/g, '$1""$2');

    const rows = parse(sanitized, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    }) as CsvRow[];

    // Map CSV columns to the normalised Product shape
    this.products = rows.map((r) => ({
      name: r.displayTitle,
      description: r.embeddingText,
      price: r.price,
      url: r.url,
      imageUrl: r.imageUrl,
      category: r.productType,
      variants: r.variants ?? '',
    }));

    this.logger.log(`Loaded ${this.products.length} products from CSV`);
  }

  /**
   * Search products by keyword relevance.
   *
   * Algorithm:
   *   1. Tokenise the query into lowercase words.
   *   2. For each product score = number of query tokens found in
   *      (name + description + category) (case-insensitive).
   *   3. Return the top 2 products with score > 0, sorted descending.
   *   4. If nothing scores, fall back to the first 2 rows so the bot
   *      always has something to show.
   *
   * @param query  Natural-language query from the user
   * @returns      Array of at most 2 matching products
   */
  searchProducts(query: string): Product[] {
    const tokens = query
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 2); // ignore short stop-words

    if (tokens.length === 0) {
      return this.products.slice(0, 2);
    }

    const scored = this.products.map((p) => {
      const haystack =
        `${p.name} ${p.description} ${p.category}`.toLowerCase();

      const score = tokens.reduce(
        (acc, token) => acc + (haystack.includes(token) ? 1 : 0),
        0,
      );

      return { product: p, score };
    });

    const matches = scored
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 2)
      .map((s) => s.product);

    return matches.length > 0 ? matches : this.products.slice(0, 2);
  }
}
