import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { ChatbotController } from './chatbot.controller';
import { ChatbotService } from './chatbot.service';

describe('ChatbotController', () => {
  let controller: ChatbotController;
  let service: jest.Mocked<ChatbotService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ChatbotController],
      providers: [
        {
          provide: ChatbotService,
          useValue: { chat: jest.fn() },
        },
      ],
    }).compile();

    controller = module.get<ChatbotController>(ChatbotController);
    service = module.get(ChatbotService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('returns the service response wrapped in a ChatResponseDto', async () => {
    service.chat.mockResolvedValueOnce('Here are two phones for you!');

    const result = await controller.chat({ query: 'I am looking for a phone' });

    expect(service.chat).toHaveBeenCalledWith('I am looking for a phone');
    expect(result).toEqual({ response: 'Here are two phones for you!' });
  });

  it('propagates exceptions thrown by the service', async () => {
    service.chat.mockRejectedValueOnce(new BadRequestException('Invalid query'));

    await expect(
      controller.chat({ query: 'test' }),
    ).rejects.toThrow(BadRequestException);
  });
});
