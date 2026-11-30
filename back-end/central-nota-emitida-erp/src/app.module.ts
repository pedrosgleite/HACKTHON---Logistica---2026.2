import './load-env';
import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { NotasCoreModule } from './notas-core/notas-core.module';
import { PrismaModule } from './prisma/prisma.module';
import { ErpPlannerService } from './erp-planner/erp-planner.service';
import { ErpPlannerController } from './erp-planner/erp-planner.controller';
import { ErpSummerService } from './erp-summer/erp-summer.service';
import { ErpSummerController } from './erp-summer/erp-summer.controller';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'central-nota-emitida-erp',
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    NotasCoreModule,
  ],
  controllers: [AppController, ErpPlannerController, ErpSummerController],
  providers: [AppService, ErpPlannerService, ErpSummerService],
})
export class AppModule {}
