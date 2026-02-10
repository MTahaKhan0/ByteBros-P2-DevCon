import { Controller, Get, Post, Patch, Param, Body, Query, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { SurgeryManagementService } from './surgery-management.service';
import { Roles } from '../auth/rbac/roles.decorator';

@ApiTags('Surgery Management')
@ApiBearerAuth()
@Controller('surgeries')
export class SurgeryManagementController {
  constructor(private readonly surgeryService: SurgeryManagementService) {}

  @Post()
  @Roles(UserRole.HOSPITAL_ADMIN, UserRole.OR_MANAGER, UserRole.SURGEON)
  @ApiOperation({ summary: 'Submit a surgery request (ADMIN / OR_MANAGER / SURGEON)' })
  async create(@Request() req: any, @Body() body: any) {
    return this.surgeryService.create(req.hospitalId, body);
  }

  @Get()
  @ApiOperation({ summary: 'List surgeries (filtered by role — SURGEON sees own only)' })
  async findAll(@Request() req: any, @Query() query: any) {
    return this.surgeryService.findAll(req.hospitalId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get surgery details' })
  async findOne(@Request() req: any, @Param('id') id: string) {
    return this.surgeryService.findById(req.hospitalId, id);
  }

  @Patch(':id/status')
  @Roles(UserRole.HOSPITAL_ADMIN, UserRole.OR_MANAGER)
  @ApiOperation({ summary: 'Update surgery status (ADMIN / OR_MANAGER only)' })
  async updateStatus(
    @Request() req: any,
    @Param('id') id: string,
    @Body() body: { status: string },
  ) {
    return this.surgeryService.updateStatus(req.hospitalId, id, body.status);
  }

  @Patch(':id/cancel')
  @Roles(UserRole.HOSPITAL_ADMIN, UserRole.OR_MANAGER, UserRole.SURGEON)
  @ApiOperation({ summary: 'Cancel a surgery (ADMIN / OR_MANAGER / requesting SURGEON)' })
  async cancel(
    @Request() req: any,
    @Param('id') id: string,
    @Body() body: { reason: string },
  ) {
    return this.surgeryService.cancel(req.hospitalId, id, body.reason);
  }
}
