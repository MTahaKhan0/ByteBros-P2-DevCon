import { Controller, Get, Post, Param, Query, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { SchedulerService } from './scheduler.service';

@ApiTags('Scheduler')
@ApiBearerAuth()
@Controller('scheduler')
export class SchedulerController {
  constructor(private readonly schedulerService: SchedulerService) {}

  @Post('schedule/:surgeryId')
  async scheduleSurgery(@Request() req: any, @Param('surgeryId') surgeryId: string) {
    return this.schedulerService.scheduleSurgery(req.hospitalId, surgeryId);
  }

  @Get('daily/:date')
  async getDailySchedule(@Request() req: any, @Param('date') date: string) {
    return this.schedulerService.getDailySchedule(req.hospitalId, date);
  }

  @Post('auto-schedule')
  async autoSchedule(@Request() req: any) {
    return this.schedulerService.autoSchedule(req.hospitalId);
  }
}
