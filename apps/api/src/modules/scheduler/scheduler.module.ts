import { Module } from '@nestjs/common';
import { SchedulerService } from './scheduler.service';
import { SchedulerController } from './scheduler.controller';
import { ConstraintEngine } from './engine/constraint-engine';
import { HardConstraintsProvider } from './engine/hard-constraints';
import { SoftConstraintsProvider } from './engine/soft-constraints';

@Module({
  controllers: [SchedulerController],
  providers: [
    SchedulerService,
    ConstraintEngine,
    HardConstraintsProvider,
    SoftConstraintsProvider,
  ],
  exports: [SchedulerService],
})
export class SchedulerModule {}
