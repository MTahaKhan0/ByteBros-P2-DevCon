import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { Roles } from '../auth/rbac/roles.decorator';

/**
 * OperatingRoomsController — RBAC-protected CRUD for Operating Rooms.
 *
 * Role matrix:
 *   POST   /operating-rooms          → HOSPITAL_ADMIN only
 *   GET    /operating-rooms          → All authenticated roles
 *   PATCH  /operating-rooms/:id      → HOSPITAL_ADMIN, OR_MANAGER
 *   DELETE /operating-rooms/:id      → HOSPITAL_ADMIN only
 */
@ApiTags('Operating Rooms')
@ApiBearerAuth()
@Controller('operating-rooms')
export class OperatingRoomsController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  @Roles(UserRole.HOSPITAL_ADMIN)
  @ApiOperation({ summary: 'Create an operating room (HOSPITAL_ADMIN only)' })
  async create(@Request() req: any, @Body() body: any) {
    return this.prisma.operatingRoom.create({
      data: {
        hospitalId: req.hospitalId,
        name: body.name,
        roomNumber: body.roomNumber,
        type: body.type || 'GENERAL',
        location: body.location || '',
        capabilities: body.capabilities || [],
      },
    });
  }

  @Get()
  @ApiOperation({ summary: 'List all operating rooms for the hospital' })
  async findAll(@Request() req: any) {
    return this.prisma.operatingRoom.findMany({
      where: { hospitalId: req.hospitalId },
      orderBy: { roomNumber: 'asc' },
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get operating room details' })
  async findOne(@Request() req: any, @Param('id') id: string) {
    return this.prisma.operatingRoom.findFirstOrThrow({
      where: { id, hospitalId: req.hospitalId },
    });
  }

  @Patch(':id')
  @Roles(UserRole.HOSPITAL_ADMIN, UserRole.OR_MANAGER)
  @ApiOperation({ summary: 'Update an operating room (HOSPITAL_ADMIN / OR_MANAGER)' })
  async update(@Request() req: any, @Param('id') id: string, @Body() body: any) {
    // Verify ownership via hospitalId
    await this.prisma.operatingRoom.findFirstOrThrow({
      where: { id, hospitalId: req.hospitalId },
    });
    return this.prisma.operatingRoom.update({
      where: { id },
      data: body,
    });
  }

  @Delete(':id')
  @Roles(UserRole.HOSPITAL_ADMIN)
  @ApiOperation({ summary: 'Delete an operating room (HOSPITAL_ADMIN only)' })
  async remove(@Request() req: any, @Param('id') id: string) {
    await this.prisma.operatingRoom.findFirstOrThrow({
      where: { id, hospitalId: req.hospitalId },
    });
    return this.prisma.operatingRoom.delete({ where: { id } });
  }
}
