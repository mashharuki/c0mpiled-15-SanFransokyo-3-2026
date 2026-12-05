import { createHash, timingSafeEqual } from "node:crypto";

function digest(value) {
  return createHash("sha256").update(value).digest();
}

export function createReviewerAuth(username, password) {
  if (
    !/^[a-z0-9_-]{1,32}$/i.test(username ?? "") ||
    !password ||
    Buffer.byteLength(password) < 24
  ) {
    throw new Error(
      "Configure a reviewer username and a password of at least 24 bytes.",
    );
  }
  const expected = digest(`${username}:${password}`);
  return (authorization) => {
    const match = /^Basic ([a-z0-9+/]+={0,2})$/i.exec(authorization ?? "");
    return (
      match !== null &&
      timingSafeEqual(expected, digest(Buffer.from(match[1], "base64")))
    );
  };
}
