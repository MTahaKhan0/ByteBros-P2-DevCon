import { Module } from '@nestjs/common';
import { SurgeryManagementService } from './surgery-management.service';
import { SurgeryManagementController } from './surgery-management.controller';

@Module({
  controllers: [SurgeryManagementController],
  providers: [SurgeryManagementService],
  exports: [SurgeryManagementService],
})
export class SurgeryManagementModule {}
