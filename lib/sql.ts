import postgres from 'postgres';

const connectionString = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not configured');
}

const hostname = new URL(connectionString).hostname;
const useSsl =
  hostname.includes('neon.tech') ||
  hostname.includes('aws.neon.tech') ||
  connectionString.includes('sslmode=require');

export const sql = postgres(connectionString, {
  ssl: useSsl ? 'require' : false,
});
