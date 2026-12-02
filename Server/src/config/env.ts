import { config } from 'dotenv';
import { existsSync } from 'fs';
import { resolve } from 'path';

export const envPath = [
    resolve(__dirname, '../../.env'),
    resolve(__dirname, '../.env'),
].find((candidate) => existsSync(candidate));

config(envPath ? { path: envPath } : undefined);

export const HANDLING_UNIT_IMAGE_PATH = process.env.HANDLING_UNIT_IMAGE_PATH;
export const CORS_ALLOWED_ORIGINS = process.env.CORS_ALLOWED_ORIGINS?.split(',') || [];
