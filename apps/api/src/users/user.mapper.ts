import type { UserDto } from '@wedding/types';
import type { UserRecord } from '../database/schema';

/** The only way a user leaves the API: never exposes the password hash. */
export function toUserDto(user: UserRecord): UserDto {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerifiedAt !== null,
    createdAt: user.createdAt.toISOString(),
  };
}
