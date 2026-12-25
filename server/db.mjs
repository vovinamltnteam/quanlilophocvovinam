import pg from 'pg';
let pool;
export function useTestPool(value){if(process.env.NODE_ENV!=='test')throw new Error('Testing only');pool=value;}
export function getPool(){
  if(pool)return pool;
  if(!process.env.DATABASE_URL)throw new Error('DATABASE_URL chưa được cấu hình.');
  const url=new URL(process.env.DATABASE_URL);
  // Enforce certificate/hostname verification. Never put this connection URL in browser JS.
  ['sslmode','sslrootcert','sslcert','sslkey'].forEach(k=>url.searchParams.delete(k));
  const allowLocal=process.env.NODE_ENV!=='production'&&['localhost','127.0.0.1'].includes(url.hostname)&&process.env.DB_LOCAL_NO_TLS==='1';
  pool=new pg.Pool({connectionString:url.href,max:2,connectionTimeoutMillis:7000,idleTimeoutMillis:10000,ssl:allowLocal?false:{rejectUnauthorized:true,...(process.env.DATABASE_CA_CERT?{ca:process.env.DATABASE_CA_CERT.replace(/\\n/g,'\n')}:{})}});
  return pool;
}
export async function transaction(fn){
  const c=await getPool().connect();try{await c.query('begin');const r=await fn(c);await c.query('commit');return r;}catch(e){await c.query('rollback').catch(()=>{});throw e;}finally{c.release();}
}
