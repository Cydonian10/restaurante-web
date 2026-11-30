import { JwtVerifier } from '@nestjs/authentication';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WebSocketGateway, type OnGatewayConnection } from '@nestjs/websockets';
import { WebSocket } from 'ws';
import { JwtAuthProvider } from '../../auth/providers/jwt-auth.provider.js';
import { UserRole } from '../../users/enums/user-role.enum.js';

/** El cliente envía { event: 'authenticate', data: { token } } al conectar. */
@WebSocketGateway({ path: '/api/v1/kitchen/events', maxPayload: 4096 })
export class KitchenGateway implements OnGatewayConnection {
  private readonly logger = new Logger(KitchenGateway.name);
  private readonly verifier: JwtVerifier;
  private readonly clients = new Map<WebSocket, string>();

  constructor(
    config: ConfigService,
    private readonly auth: JwtAuthProvider,
  ) {
    this.verifier = new JwtVerifier({
      key: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  handleConnection(client: WebSocket): void {
    const timer = setTimeout(
      () => client.close(1008, 'Autenticación requerida'),
      5000,
    );
    client.once('close', () => {
      clearTimeout(timer);
      this.clients.delete(client);
    });
    client.once('message', async (raw) => {
      try {
        const message: unknown = JSON.parse(raw.toString());
        if (
          !message ||
          typeof message !== 'object' ||
          !('event' in message) ||
          message.event !== 'authenticate' ||
          !('data' in message) ||
          !message.data ||
          typeof message.data !== 'object' ||
          !('token' in message.data) ||
          typeof message.data.token !== 'string'
        ) {
          client.close(1008, 'Autenticación inválida');
          return;
        }
        const token = message.data.token;
        if (
          !(await this.authorized(token)) ||
          client.readyState !== WebSocket.OPEN
        ) {
          client.close(1008, 'Acceso denegado');
          return;
        }
        clearTimeout(timer);
        this.clients.set(client, token);
        client.send(JSON.stringify({ event: 'authenticated', data: null }));
      } catch {
        client.close(1008, 'Acceso denegado');
      }
    });
  }

  async broadcast(event: string, data: unknown): Promise<void> {
    const payload = JSON.stringify({ event, data });
    await Promise.all(
      [...this.clients].map(async ([client, token]) => {
        try {
          if (!(await this.authorized(token))) {
            this.clients.delete(client);
            client.close(1008, 'Acceso denegado');
            return;
          }
          if (client.readyState === WebSocket.OPEN) client.send(payload);
        } catch (error) {
          this.clients.delete(client);
          client.close(1011, 'No se pudo validar la sesión');
          this.logger.warn('No se pudo enviar un evento de cocina', error);
        }
      }),
    );
  }

  private async authorized(token: string): Promise<boolean> {
    const claims = await this.verifier.verify(token);
    const user = await this.auth.validate(claims);
    return !!user && ([UserRole.ADMIN, UserRole.COCINA] as UserRole[]).includes(user.role);
  }
}
