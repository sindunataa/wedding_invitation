export const MAILER = Symbol('MAILER');

export interface PasswordResetMail {
  to: string;
  name: string;
  resetUrl: string;
  expiresInMinutes: number;
}

/** Outgoing email. The dev implementation logs; an SMTP/API transport comes later. */
export interface Mailer {
  sendPasswordReset(mail: PasswordResetMail): Promise<void>;
}
