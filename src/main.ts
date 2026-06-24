import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Validate all incoming request bodies against their DTO class
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,             // strip unknown properties
      forbidNonWhitelisted: true,  // reject requests with extra properties
      transform: true,             // auto-transform payloads to DTO instances
    }),
  );

  
  const config = new DocumentBuilder()
    .setTitle('Wizybot Chatbot  ')
    .setDescription(
      'AI-powered customer service chatbot with product search and currency conversion tools',
    )
    .setVersion('1.0')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);
  
  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
