import { Controller, Get, Post, Patch, Param, Body, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { EquipmentService } from './equipment.service';

@ApiTags('Equipment')
@ApiBearerAuth()
@Controller('equipment')
export class EquipmentController {
  constructor(private readonly equipmentService: EquipmentService) {}

  @Get()
  async findAll(@Request() req: any) {
    return this.equipmentService.findAll(req.hospitalId);
  }

  @Get('available')
  async findAvailable(@Request() req: any) {
    return this.equipmentService.findAvailable(req.hospitalId);
  }

  @Post()
  async create(@Request() req: any, @Body() body: any) {
    return this.equipmentService.create(req.hospitalId, body);
  }

  @Patch(':id/sterilization-status')
  async updateSterilizationStatus(
    @Request() req: any,
    @Param('id') id: string,
    @Body() body: { status: string },
  ) {
    return this.equipmentService.updateSterilizationStatus(req.hospitalId, id, body.status);
  }
}
