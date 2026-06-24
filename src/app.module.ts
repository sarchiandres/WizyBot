import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ChatbotModule } from './chatbot/chatbot.module';

@Module({
  imports: [
    // Load environment variables from .env file globally
    ConfigModule.forRoot({ isGlobal: true }),
    ChatbotModule,
  ],
})
export class AppModule {}
