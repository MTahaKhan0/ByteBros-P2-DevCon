import { Controller, Get, Post, Param, Query, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { SchedulerService } from './scheduler.service';
import { Roles } from '../auth/rbac/roles.decorator';

@ApiTags('Scheduler')
@ApiBearerAuth()
@Controller('scheduler')
export class SchedulerController {
  constructor(private readonly schedulerService: SchedulerService) {}

  @Post('schedule/:surgeryId')
  @Roles(UserRole.HOSPITAL_ADMIN, UserRole.OR_MANAGER)
  @ApiOperation({ summary: 'Schedule a specific surgery (ADMIN / OR_MANAGER only)' })
  async scheduleSurgery(@Request() req: any, @Param('surgeryId') surgeryId: string) {
    return this.schedulerService.scheduleSurgery(req.hospitalId, surgeryId);
  }

  @Get('daily/:date')
  @ApiOperation({ summary: 'Get daily schedule (all authenticated roles)' })
  async getDailySchedule(@Request() req: any, @Param('date') date: string) {
    return this.schedulerService.getDailySchedule(req.hospitalId, date);
  }

  @Post('auto-schedule')
  @Roles(UserRole.HOSPITAL_ADMIN, UserRole.OR_MANAGER)
  @ApiOperation({ summary: 'Auto-schedule all pending surgeries (ADMIN / OR_MANAGER)' })
  async autoSchedule(@Request() req: any) {
    return this.schedulerService.autoSchedule(req.hospitalId);
  }
}
