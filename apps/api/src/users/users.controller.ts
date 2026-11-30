import { Body, Controller, NotFoundException, Patch } from '@nestjs/common';
import { type AuthResponse, type UpdateProfileInput, updateProfileSchema } from '@wedding/types';
import type { AuthContext } from '../auth/auth.types';
import { CurrentAuth } from '../auth/current-auth.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { toUserDto } from './user.mapper';
import { UsersRepository } from './users.repository';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersRepository) {}

  @Patch('me')
  async updateMe(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(updateProfileSchema)) body: UpdateProfileInput,
  ): Promise<AuthResponse> {
    const user = await this.users.updateName(auth.user.id, body.name);
    if (!user) {
      throw new NotFoundException('Akun tidak ditemukan');
    }
    return { user: toUserDto(user) };
  }
}
