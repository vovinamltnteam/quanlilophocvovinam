import {scrypt,randomBytes,createHash,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {AppError} from './domain.mjs';
const derive=promisify(scrypt),params={N:32768,r:8,p:3,maxmem:64*1024*1024};
export const sha=v=>createHash('sha256').update(v).digest('hex');
export const token=()=>randomBytes(32).toString('base64url');
export const passwordOK=p=>typeof p==='string'&&p.length>=12&&p.length<=128;
export async function hashPassword(p){if(!passwordOK(p))throw new AppError(400,'Mật khẩu từ 12 đến 128 ký tự.');const salt=randomBytes(16);const d=await derive(p,salt,32,params);return 'scrypt-v1$'+salt.toString('hex')+'$'+d.toString('hex');}
export async function verifyPassword(p,h){if(typeof p!=='string'||p.length>128)return false;const [v,s,d]=String(h||'').split('$');if(v!=='scrypt-v1'||!/^\w{32}$/.test(s||'')||!/^\w{64}$/.test(d||''))return false;const derived=await derive(p,Buffer.from(s,'hex'),32,params);const stored=Buffer.from(d,'hex');return stored.length===derived.length&&timingSafeEqual(stored,derived);}
export const equalSecret=(a,b)=>typeof a==='string'&&typeof b==='string'&&timingSafeEqual(Buffer.from(sha(a),'hex'),Buffer.from(sha(b),'hex'));
export function cookieValue(req){const m=String(req.headers.get('cookie')||'').match(/(?:^|;\s*)vvn_session=([a-zA-Z0-9_-]{43})(?:;|$)/);return m?.[1]||null;}
export function sessionCookie(value,request,clear=false){
  const local=process.env.NODE_ENV!=='production'&&/^http:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(request.url);
  return 'vvn_session='+value+'; Path=/; HttpOnly; SameSite=Strict'+(local?'':'; Secure')+'; Max-Age='+(clear?0:28800);
}
