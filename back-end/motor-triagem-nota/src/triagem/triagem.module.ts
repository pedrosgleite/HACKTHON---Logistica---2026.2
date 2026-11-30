import { Module } from '@nestjs/common';
import { TriagemConsumerService } from './triagem-consumer.service';
import { PainelTransporteController } from './painel-transporte.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [PainelTransporteController],
  providers: [TriagemConsumerService],
})
export class TriagemModule {}