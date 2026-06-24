import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import { ProductsService } from '../products/products.service';
import { CurrencyService } from '../currency/currency.service';

/**
 * OpenAI tool definitions exposed to the model.
 * Each definition follows the JSON Schema format expected by the Chat
 * Completions API "tools" parameter.
 */
const TOOLS: OpenAI.Chat.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'searchProducts',
      description:
        'Search the product catalogue for items that match the user query. ' +
        'Returns up to 2 relevant products with name, description, price and currency.',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description:
              'Natural-language search query, e.g. "phone", "gift for dad", "watch"',
          },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'convertCurrencies',
      description:
        'Convert a monetary amount from one currency to another using live exchange rates.',
      parameters: {
        type: 'object',
        properties: {
          amount: {
            type: 'number',
            description: 'The numeric amount to convert',
          },
          from: {
            type: 'string',
            description: 'ISO 4217 source currency code, e.g. "USD"',
          },
          to: {
            type: 'string',
            description: 'ISO 4217 target currency code, e.g. "EUR"',
          },
        },
        required: ['amount', 'from', 'to'],
      },
    },
  },
];

@Injectable()
export class ChatbotService {
  private readonly logger = new Logger(ChatbotService.name);
  private readonly openai: OpenAI;

  constructor(
    private readonly configService: ConfigService,
    private readonly productsService: ProductsService,
    private readonly currencyService: CurrencyService,
  ) {
    this.openai = new OpenAI({
      apiKey: this.configService.get<string>('OPENAI_API_KEY'),
    });
  }

  /**
   * Handle a user query through the full OpenAI function-calling loop.
   *
   * Flow:
   *   1. Build the initial messages array with a system prompt + user query.
   *   2. Call OpenAI; if the model requests tool calls, execute each one.
   *   3. Append every tool result to the messages and call OpenAI again.
   *   4. Repeat until the model returns a plain text answer (finish_reason ≠ tool_calls).
   *   5. Return the final assistant text to the caller.
   *
   * @param query  Raw user input string
   * @returns      Final natural-language response from the LLM
   */
  async chat(query: string): Promise<string> {
    const messages: ChatCompletionMessageParam[] = [
      {
        role: 'system',
        content:
          'You are a helpful customer service and sales assistant for an online store. ' +
          'Use the available tools to look up products and convert currencies when needed. ' +
          'Always be concise, friendly and informative.',
      },
      {
        role: 'user',
        content: query,
      },
    ];

    try {
      // Loop until the model stops requesting tool calls
      for (let iteration = 0; iteration < 5; iteration++) {
        this.logger.log(`LLM call #${iteration + 1}`);

        const response = await this.openai.chat.completions.create({
          model: this.configService.get<string>('OPENAI_MODEL') ?? 'gpt-4o-mini',
          messages,
          tools: TOOLS,
          tool_choice: 'auto',
        });

        const choice = response.choices[0];

        // Append the assistant message (may contain tool_calls) to history
        messages.push(choice.message);

        // If no tool calls requested, we have the final answer
        if (choice.finish_reason !== 'tool_calls' || !choice.message.tool_calls) {
          this.logger.log('LLM returned final answer');
          return choice.message.content ?? '';
        }

        // Execute each requested tool call in parallel
        await Promise.all(
          choice.message.tool_calls.map(async (toolCall) => {
            const result = await this.executeTool(
              toolCall.function.name,
              toolCall.function.arguments,
            );

            // Feed the tool result back into the conversation
            messages.push({
              role: 'tool',
              tool_call_id: toolCall.id,
              content: JSON.stringify(result),
            });
          }),
        );
      }

      // Safety fallback: should not reach here in normal operation
      this.logger.warn('Reached max iterations without a final answer');
      return 'I was unable to process your request. Please try again.';
    } catch (err) {
      // Re-throw NestJS HTTP exceptions so they reach the client unchanged
      if ((err as { status?: number })?.status) throw err;

      this.logger.error(`OpenAI request failed: ${String(err)}`);
      throw new InternalServerErrorException(
        'The AI service is temporarily unavailable. Please try again later.',
      );
    }
  }

  /**
   * Dispatch a tool call by name and return its result as a plain object.
   *
   * @param name       Tool name as returned by the model
   * @param argsJson   Raw JSON string of the tool arguments
   */
  private async executeTool(
    name: string,
    argsJson: string,
  ): Promise<unknown> {
    this.logger.log(`Executing tool: ${name} with args: ${argsJson}`);

    // Parse the JSON arguments provided by the model
    const args = JSON.parse(argsJson) as Record<string, unknown>;

    switch (name) {
      case 'searchProducts': {
        const products = this.productsService.searchProducts(
          args.query as string,
        );
        return { products };
      }

      case 'convertCurrencies': {
        const converted = await this.currencyService.convertCurrencies(
          args.amount as number,
          args.from as string,
          args.to as string,
        );
        return {
          amount: args.amount,
          from: (args.from as string).toUpperCase(),
          to: (args.to as string).toUpperCase(),
          converted,
        };
      }

      default:
        this.logger.warn(`Unknown tool requested: ${name}`);
        return { error: `Tool "${name}" is not implemented` };
    }
  }
}
