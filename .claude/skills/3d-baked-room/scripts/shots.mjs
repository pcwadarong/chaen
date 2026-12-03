// 구운 방을 시간대마다 2배 해상도로 찍는다. 관리자로 들어가 입장 코드와 상관없이 모든 관을 본다.
//   REPO=<작업 폴더> node shots.mjs <관 주소 이름> [시간대,...]      예) node shots.mjs photography morning,evening
//   결과: $OUT(기본 /tmp/baked-room/shots)/<관>-<시간대>.png
import {createRequire} from 'node:module';import fs from 'node:fs';import {seed,adminCookie} from './seed.mjs';
const REPO=process.env.REPO??(()=>{throw new Error('REPO=<chaen 작업 폴더>')})();
const {chromium}=createRequire(REPO+'/package.json')('@playwright/test');
const B=`http://localhost:${process.env.APP_PORT??3300}`,OUT=process.env.OUT??'/tmp/baked-room/shots',hall=process.argv[2]??'whimsical',times=(process.argv[3]??'dawn,morning,sunset,evening').split(',');
fs.mkdirSync(OUT,{recursive:true});await seed();
const br=await chromium.launch({args:['--use-gl=angle','--use-angle=metal','--ignore-gpu-blocklist','--enable-gpu']});const errs=[];
const c=await br.newContext({viewport:{width:1440,height:900},deviceScaleFactor:2,locale:'ko-KR'});await c.addCookies([adminCookie(B)]);const p=await c.newPage();
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()==='error'&&errs.push(m.text().slice(0,200)));
// 모의 저장소의 사진은 next/image 최적화를 거치지 않고 바로 준다
await p.route('**/_next/image*',async r=>{const u=new URL(r.request().url()).searchParams.get('url');const x=await fetch(u.startsWith('/')?B+u:u);await r.fulfill({status:x.status,contentType:'image/jpeg',body:Buffer.from(await x.arrayBuffer())});});
for(const t of times){await p.goto(`${B}/ko/gallery/${hall}?time=${t}`);await p.locator('main canvas').waitFor({timeout:20000});await p.locator('section [role=status]').waitFor({state:'detached',timeout:30000});await p.waitForTimeout(4500);await p.screenshot({path:`${OUT}/${hall}-${t}.png`});console.log(`${OUT}/${hall}-${t}.png`);}
console.log(errs.length?'errors: '+errs.join(' | '):'errors: none');await br.close();
