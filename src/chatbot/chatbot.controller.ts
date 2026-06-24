import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { ChatbotService } from './chatbot.service';
import { ChatRequestDto } from './dto/chat-request.dto';
import { ChatResponseDto } from './dto/chat-response.dto';

@ApiTags('chatbot')
@Controller('chatbot')
export class ChatbotController {
  constructor(private readonly chatbotService: ChatbotService) {}

  /**
   * POST /chatbot/chat
   *
   * Accepts a natural-language user query and returns the AI-generated
   * response. The  service may call searchProducts() aor
   * convertCurrencies() depending on the query content.
   */
  @Post('chat')
  @ApiOperation({
    summary: 'Send a message to the Wizybot chatbot',
    description:
      'Processes the user query through the OpenAI function-calling loop, ' +
      'invoking searchProducts() or convertCurrencies() as needed, and ' +
      'returns a final natural-language answer.',
  })
  @ApiResponse({
    status: 201,
    description: 'Successful response from the chatbot',
    type: ChatResponseDto,
  })
  @ApiResponse({ status: 400, description: 'Bad request – missing query' })
  @ApiResponse({ status: 500, description: 'Internal server error' })
  async chat(@Body() dto: ChatRequestDto): Promise<ChatResponseDto> {
    const response = await this.chatbotService.chat(dto.query);
    return { response };
  }
}
