import { Controller, Get, Post, Patch, Param, Body, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { EquipmentService } from './equipment.service';
import { Roles } from '../auth/rbac/roles.decorator';

@ApiTags('Equipment')
@ApiBearerAuth()
@Controller('equipment')
export class EquipmentController {
  constructor(private readonly equipmentService: EquipmentService) {}

  @Get()
  @ApiOperation({ summary: 'List all equipment (any authenticated role)' })
  async findAll(@Request() req: any) {
    return this.equipmentService.findAll(req.hospitalId);
  }

  @Get('available')
  @ApiOperation({ summary: 'List available equipment' })
  async findAvailable(@Request() req: any) {
    return this.equipmentService.findAvailable(req.hospitalId);
  }

  @Post()
  @Roles(UserRole.HOSPITAL_ADMIN, UserRole.OR_MANAGER)
  @ApiOperation({ summary: 'Create equipment (HOSPITAL_ADMIN / OR_MANAGER only)' })
  async create(@Request() req: any, @Body() body: any) {
    return this.equipmentService.create(req.hospitalId, body);
  }

  @Patch(':id/sterilization-status')
  @Roles(UserRole.HOSPITAL_ADMIN, UserRole.OR_MANAGER, UserRole.NURSE)
  @ApiOperation({ summary: 'Update sterilization status (ADMIN / OR_MANAGER / NURSE)' })
  async updateSterilizationStatus(
    @Request() req: any,
    @Param('id') id: string,
    @Body() body: { status: string },
  ) {
    return this.equipmentService.updateSterilizationStatus(req.hospitalId, id, body.status);
  }
}
