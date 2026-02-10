import { Controller, Get, Patch, Param, Request } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  @Get()
  async getNotifications(@Request() req: any) {
    // TODO: Fetch user notifications from DB
    return { notifications: [], unreadCount: 0 };
  }

  @Patch(':id/read')
  async markAsRead(@Param('id') id: string) {
    // TODO: Mark notification as read
    return { id, read: true };
  }

  @Patch('read-all')
  async markAllAsRead(@Request() req: any) {
    // TODO: Mark all user notifications as read
    return { success: true };
  }
}
