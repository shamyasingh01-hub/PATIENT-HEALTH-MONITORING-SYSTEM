import crypto from 'crypto';

export const hashDeviceKey = (rawKey: string): string => {
  return crypto.createHash('sha256').update(rawKey.trim()).digest('hex');
};

export const generateDeviceApiKey = (): {
  rawKey: string;
  keyHash: string;
  keyHint: string;
} => {
  const rawKey = `esp32_${crypto.randomBytes(20).toString('hex')}`;
  return {
    rawKey,
    keyHash: hashDeviceKey(rawKey),
    keyHint: `...${rawKey.slice(-6)}`,
  };
};
