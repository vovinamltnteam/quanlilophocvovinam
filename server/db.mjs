import pg from 'pg';
import { X509Certificate } from 'node:crypto';

// CA công khai tải trực tiếp từ Dashboard Supabase (không phải khóa bí mật).
const SUPABASE_CA = `-----BEGIN CERTIFICATE-----
MIIDxDCCAqygAwIBAgIUbLxMod62P2ktCiAkxnKJwtE9VPYwDQYJKoZIhvcNAQEL
BQAwazELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5l
dyBDYXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJh
c2UgUm9vdCAyMDIxIENBMB4XDTIxMDQyODEwNTY1M1oXDTMxMDQyNjEwNTY1M1ow
azELMAkGA1UEBhMCVVMxEDAOBgNVBAgMB0RlbHdhcmUxEzARBgNVBAcMCk5ldyBD
YXN0bGUxFTATBgNVBAoMDFN1cGFiYXNlIEluYzEeMBwGA1UEAwwVU3VwYWJhc2Ug
Um9vdCAyMDIxIENBMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAqQXW
QyHOB+qR2GJobCq/CBmQ40G0oDmCC3mzVnn8sv4XNeWtE5XcEL0uVih7Jo4Dkx1Q
DmGHBH1zDfgs2qXiLb6xpw/CKQPypZW1JssOTMIfQppNQ87K75Ya0p25Y3ePS2t2
GtvHxNjUV6kjOZjEn2yWEcBdpOVCUYBVFBNMB4YBHkNRDa/+S4uywAoaTWnCJLUi
cvTlHmMw6xSQQn1UfRQHk50DMCEJ7Cy1RxrZJrkXXRP3LqQL2ijJ6F4yMfh+Gyb4
O4XajoVj/+R4GwywKYrrS8PrSNtwxr5StlQO8zIQUSMiq26wM8mgELFlS/32Uclt
NaQ1xBRizkzpZct9DwIDAQABo2AwXjALBgNVHQ8EBAMCAQYwHQYDVR0OBBYEFKjX
uXY32CztkhImng4yJNUtaUYsMB8GA1UdIwQYMBaAFKjXuXY32CztkhImng4yJNUt
aUYsMA8GA1UdEwEB/wQFMAMBAf8wDQYJKoZIhvcNAQELBQADggEBAB8spzNn+4VU
tVxbdMaX+39Z50sc7uATmus16jmmHjhIHz+l/9GlJ5KqAMOx26mPZgfzG7oneL2b
VW+WgYUkTT3XEPFWnTp2RJwQao8/tYPXWEJDc0WVQHrpmnWOFKU/d3MqBgBm5y+6
jB81TU/RG2rVerPDWP+1MMcNNy0491CTL5XQZ7JfDJJ9CCmXSdtTl4uUQnSuv/Qx
Cea13BX2ZgJc7Au30vihLhub52De4P/4gonKsNHYdbWjg7OWKwNv/zitGDVDB9Y2
CMTyZKG3XEu5Ghl1LEnI3QmEKsqaCLv12BnVjbkSeZsMnevJPs1Ye6TjjJwdik5P
o/bKiIz+Fq8=
-----END CERTIFICATE-----`;
const SUPABASE_CA_SHA256 = '80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA';

let pool;
export function useTestPool(value) {
  if (process.env.NODE_ENV !== 'test') throw new Error('Testing only');
  pool = value;
}

export function getPool() {
  if (pool) return pool;
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL chưa được cấu hình.');
  }
  const url = new URL(process.env.DATABASE_URL.trim());
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('DATABASE_URL không phải URI PostgreSQL.');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const supabase = /^(?:[a-z0-9-]+\.)+pooler\.supabase\.com$/i.test(host)
    || /^db\.[a-z0-9-]+\.supabase\.co$/i.test(host);
  const allowLocal = process.env.NODE_ENV !== 'production'
    && ['localhost', '127.0.0.1', '::1'].includes(host)
    && process.env.DB_LOCAL_NO_TLS === '1';

  const ssl = { rejectUnauthorized: true };
  if (supabase) {
    const ca = new X509Certificate(SUPABASE_CA);
    if (!ca.ca || ca.fingerprint256 !== SUPABASE_CA_SHA256) {
      throw new Error('Chứng chỉ CA Supabase không hợp lệ.');
    }
    ssl.ca = SUPABASE_CA;
  } else if (process.env.DATABASE_CA_CERT) {
    ssl.ca = process.env.DATABASE_CA_CERT.replace(/\\n/g, '\n').trim();
  }

  // Tách các trường URI để tham số ssl trong URI không ghi đè ssl.ca.
  pool = new pg.Pool({
    host,
    port: Number(url.port || 5432),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)) || 'postgres',
    max: 2,
    connectionTimeoutMillis: 7000,
    idleTimeoutMillis: 10000,
    ssl: allowLocal ? false : ssl,
  });
  console.info('Vovinam DB TLS:', allowLocal ? 'local only' : supabase
    ? 'Supabase Root 2021 CA; verified TLS required'
    : 'verified TLS required');
  pool.on('error', (err) => {
    console.error('Vovinam DB idle error code:',
      typeof err?.code === 'string' ? err.code : 'internal');
  });
  return pool;
}

export async function transaction(fn) {
  const c = await getPool().connect();
  try {
    await c.query('begin');
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
