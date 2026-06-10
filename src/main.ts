import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.useGlobalFilters(new HttpExceptionFilter());

  // Documentação interativa (OpenAPI) em /docs — bypassa o guard global por ser
  // servida pelo adapter HTTP, não como rota de controller.
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Aivacol · API de Gestão de Frota')
    .setDescription(
      'Backend REST: models, vehicles, brands e auth.\n\n' +
        'Como testar rotas protegidas: faça `POST /auth/login` ' +
        '(`aivacol` / `Aivacol@2024`), copie o `access_token` e clique em ' +
        '**Authorize** no topo, colando o token.',
    )
    .setVersion('2.0.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  // Porta lida via ConfigService — garante consistência com o ConfigModule e a validação de env
  const port = app.get(ConfigService).get<number>('port') ?? 3000;
  await app.listen(port);
  console.log(`Application running on port ${port}`);
  console.log(`Swagger UI em http://localhost:${port}/docs`);
}

void bootstrap();
