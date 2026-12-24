import { encrypt, decrypt } from "../../utils/crypto.js";

/** Encrypts provider OAuth tokens before persisting them on a Mailbox. */
export function encryptTokens({ accessToken, refreshToken, expiresIn }) {
  const result = {};
  if (accessToken) result.accessTokenEncrypted = encrypt(accessToken);
  if (refreshToken) result.refreshTokenEncrypted = encrypt(refreshToken);
  if (expiresIn) result.tokenExpiresAt = new Date(Date.now() + (Number(expiresIn) - 60) * 1000);
  return result;
}

export function decryptTokens(mailbox) {
  return {
    accessToken: decrypt(mailbox.accessTokenEncrypted),
    refreshToken: decrypt(mailbox.refreshTokenEncrypted),
    expiresAt: mailbox.tokenExpiresAt,
  };
}
