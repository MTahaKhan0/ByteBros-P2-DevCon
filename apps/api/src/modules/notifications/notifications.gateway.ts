import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';

/**
 * Real-time WebSocket Gateway for schedule notifications.
 *
 * Clients subscribe to their tenant's channel and receive:
 *   - Schedule updates (new/moved/cancelled surgeries)
 *   - Conflict alerts
 *   - Emergency surgery notifications
 *   - Equipment status changes
 */
@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/notifications',
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(NotificationsGateway.name);

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  @SubscribeMessage('join-hospital')
  handleJoinHospital(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { hospitalId: string },
  ) {
    client.join(`hospital:${data.hospitalId}`);
    this.logger.log(`Client ${client.id} joined hospital ${data.hospitalId}`);
  }

  /**
   * Emit a notification to all clients in a hospital room.
   */
  emitToHospital(hospitalId: string, event: string, data: unknown) {
    this.server.to(`hospital:${hospitalId}`).emit(event, data);
  }
}
