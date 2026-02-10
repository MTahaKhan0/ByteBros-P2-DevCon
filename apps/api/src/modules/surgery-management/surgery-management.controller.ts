import { Controller, Get, Post, Patch, Param, Body, Query, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { SurgeryManagementService } from './surgery-management.service';

@ApiTags('Surgery Management')
@ApiBearerAuth()
@Controller('surgeries')
export class SurgeryManagementController {
  constructor(private readonly surgeryService: SurgeryManagementService) {}

  @Post()
  async create(@Request() req: any, @Body() body: any) {
    return this.surgeryService.create(req.hospitalId, body);
  }

  @Get()
  async findAll(@Request() req: any, @Query() query: any) {
    return this.surgeryService.findAll(req.hospitalId, query);
  }

  @Get(':id')
  async findOne(@Request() req: any, @Param('id') id: string) {
    return this.surgeryService.findById(req.hospitalId, id);
  }

  @Patch(':id/status')
  async updateStatus(
    @Request() req: any,
    @Param('id') id: string,
    @Body() body: { status: string },
  ) {
    return this.surgeryService.updateStatus(req.hospitalId, id, body.status);
  }

  @Patch(':id/cancel')
  async cancel(
    @Request() req: any,
    @Param('id') id: string,
    @Body() body: { reason: string },
  ) {
    return this.surgeryService.cancel(req.hospitalId, id, body.reason);
  }
}
