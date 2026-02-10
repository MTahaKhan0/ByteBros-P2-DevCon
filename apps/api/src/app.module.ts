import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { MultiTenancyModule } from './modules/multi-tenancy/multi-tenancy.module';
import { SurgeryManagementModule } from './modules/surgery-management/surgery-management.module';
import { SchedulerModule } from './modules/scheduler/scheduler.module';
import { EquipmentModule } from './modules/equipment/equipment.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { OperatingRoomsModule } from './modules/operating-rooms/operating-rooms.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    PrismaModule,
    AuthModule,
    MultiTenancyModule,
    SurgeryManagementModule,
    SchedulerModule,
    EquipmentModule,
    NotificationsModule,
    OperatingRoomsModule,
  ],
})
export class AppModule {}
