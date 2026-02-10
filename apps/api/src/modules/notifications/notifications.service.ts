import { Injectable, Logger } from '@nestjs/common';
import type { ScheduleNotification } from '@bytebros/common';

/**
 * Notifications Service
 *
 * Manages real-time and persistent notifications for schedule changes,
 * conflicts, emergency alerts, and equipment status updates.
 *
 * Uses Redis Pub/Sub for real-time delivery via WebSocket gateway.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  /**
   * Send a notification to a specific user.
   */
  async send(notification: Omit<ScheduleNotification, 'id' | 'createdAt' | 'read'>) {
    this.logger.log(`Notification → ${notification.recipientId}: ${notification.title}`);
    // TODO: Persist to DB + publish to Redis for real-time delivery
  }

  /**
   * Broadcast a notification to all users in a hospital.
   */
  async broadcast(hospitalId: string, notification: Pick<ScheduleNotification, 'type' | 'title' | 'body' | 'data'>) {
    this.logger.log(`Broadcast → hospital ${hospitalId}: ${notification.title}`);
    // TODO: Fetch all users in hospital, send to each, publish to Redis channel
  }

  /**
   * Send schedule conflict alert.
   */
  async sendConflictAlert(hospitalId: string, surgeryId: string, conflictDetails: string) {
    await this.broadcast(hospitalId, {
      type: 'CONFLICT',
      title: 'Schedule Conflict Detected',
      body: conflictDetails,
      data: { surgeryId },
    });
  }

  /**
   * Send emergency surgery notification.
   */
  async sendEmergencyAlert(hospitalId: string, surgeryId: string) {
    await this.broadcast(hospitalId, {
      type: 'EMERGENCY',
      title: 'Emergency Surgery Incoming',
      body: 'An emergency surgery has been added to the schedule.',
      data: { surgeryId },
    });
  }
}
