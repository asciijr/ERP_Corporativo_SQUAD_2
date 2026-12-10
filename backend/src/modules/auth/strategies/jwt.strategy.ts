import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../../shared/database/prisma.service';
import { JwtPayload } from '../interfaces/jwt-payload.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw new Error('JWT_SECRET environment variable is required');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: jwtSecret,
    });
  }

  // Relê o membro a cada request: desativar ou rebaixar alguém vale na hora, não só quando o token expira
  async validate(payload: JwtPayload): Promise<JwtPayload> {
    const member = await this.prisma.member.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        accessLevel: true,
        roleTitle: true,
        department: true,
        isActive: true,
      },
    });

    if (!member || !member.isActive) {
      throw new UnauthorizedException('Utilizador não encontrado ou inativo.');
    }

    return {
      sub: member.id,
      email: member.email,
      systemRole: member.accessLevel,
      roleTitle: member.roleTitle,
      department: member.department,
    };
  }
}
