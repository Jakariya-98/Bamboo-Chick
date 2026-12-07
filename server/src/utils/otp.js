import { createHmac, timingSafeEqual } from 'node:crypto';

export const secondsFor = (purpose) => (purpose === 'register' ? 200 : 100);
export function codeFor(challenge, secret) {
  const previous = new Set();
  for (let generation = 0; generation <= challenge.generation; generation++) {
    let nonce = 0,
      code;
    do {
      const data = [
        challenge._id,
        challenge.email,
        challenge.role,
        challenge.purpose,
        generation,
        nonce++,
      ].join('|');
      code = String(
        createHmac('sha256', secret).update(data).digest().readUInt32BE() %
          100000,
      ).padStart(5, '0');
    } while (previous.has(code));
    previous.add(code);
    if (generation === challenge.generation) return code;
  }
}
export function matchesCode(code, expected) {
  return (
    typeof code === 'string' &&
    /^\d{5}$/.test(code) &&
    timingSafeEqual(Buffer.from(code), Buffer.from(expected))
  );
}
