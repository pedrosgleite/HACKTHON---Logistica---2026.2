import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function configureSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Central de Notas Fiscais para ERPs')
    .setDescription(
      'API para emissão simulada, consulta e consumo de notas fiscais dos ERPs integrados.',
    )
    .setVersion('0.0.1')
    .addTag('ERP Planner')
    .addTag('ERP Summer')
    .addTag('API central de notas')
    .build();
  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('docs', app, document, {
    jsonDocumentUrl: 'docs-json',
  });
}
