import { Module } from '@nestjs/common';
import { OperatingRoomsController } from './operating-rooms.controller';

@Module({
  controllers: [OperatingRoomsController],
})
export class OperatingRoomsModule {}
