import http from 'node:http';
const objs=new Map(); let buckets=[];
const USER={id:'admin-1',email:'a@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const json=(r,s,b)=>{r.writeHead(s,{'content-type':'application/json','access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'});r.end(JSON.stringify(b));};
http.createServer(async(q,r)=>{
 const chunks=[];for await(const c of q)chunks.push(c);const body=Buffer.concat(chunks);
 if(process.env.LOG)console.log(q.method,q.url.slice(0,80));if(process.env.LAT&&!q.headers.origin)await new Promise(z=>setTimeout(z,+process.env.LAT));
 const p=decodeURIComponent(new URL(q.url,'http://x').pathname);
 if(q.method==='OPTIONS')return json(r,200,{});
 if(p==='/auth/v1/user')return (q.headers.authorization||'').includes('admintoken')?json(r,200,USER):json(r,401,{code:401,msg:'Auth session missing!'});
 if(p==='/storage/v1/bucket'&&q.method==='GET')return json(r,200,buckets);
 if(p==='/storage/v1/bucket'&&q.method==='POST'){const b=JSON.parse(body);buckets.push({id:b.id,name:b.name,public:!!b.public});return json(r,200,{name:b.name});}
 let m;
 if((m=p.match(/^\/storage\/v1\/object\/upload\/sign\/(.+)$/))){if(q.method==='POST')return json(r,200,{url:'/object/upload/sign/'+m[1]+'?token=tok'});if(global.failNext>0){global.failNext--;return json(r,500,{message:'boom'});}const fd=await new Response(body,{headers:{'content-type':q.headers['content-type']}}).formData();const f=fd.get('');objs.set(m[1],{data:Buffer.from(await f.arrayBuffer()),type:f.type});return json(r,200,{Key:m[1]});}
 if(p==='/__slowsave'){global.slow=+body.toString();return json(r,200,{});}
 if(p==='/__failphoto'){global.failPhoto=body.toString()==='1';return json(r,200,{});}
 if(p==='/__failsave'){global.failSave=body.toString()==='1';return json(r,200,{});}
 if(p==='/__state'){const k=[...objs.keys()].filter(k=>k.includes('/state/')).sort().pop();return k?json(r,200,JSON.parse(objs.get(k).data)):json(r,404,{});}
 if(p==='/__keys')return json(r,200,[...objs.keys()]);
 if(p==='/__fail'){global.failNext=+body.toString();return json(r,200,{});}
 if((m=p.match(/^\/storage\/v1\/object\/list\/(.+)$/))){if(!buckets.some(b=>b.name===m[1]))return json(r,400,{statusCode:'404',error:'Bucket not found',message:'Bucket not found'});const o=JSON.parse(body);if(m[1]==='photo'&&global.failPhoto)return json(r,500,{message:'boom'});if(m[1]==='photo')return json(r,200,[...objs.keys()].filter(k=>k.startsWith('photo/')).slice(o.offset||0).map(k=>({name:k.slice(6),created_at:'2026-11-01T00:00:00Z',metadata:{mimetype:'image/jpeg',size:1}})));const pre=m[1]+'/'+o.prefix+'/';return json(r,200,[...objs.keys()].filter(k=>k.startsWith(pre)).map(k=>({name:k.slice(pre.length),metadata:{}})).sort((a,b)=>(a.name<b.name?1:-1)));}
 if((m=p.match(/^\/storage\/v1\/object\/(?:authenticated\/|public\/)?(.+)$/))){
  if(q.method==='GET'){const o=objs.get(m[1]);if(!o)return json(r,400,{statusCode:'404',message:'not found'});r.writeHead(200,{'content-type':o.type});return r.end(o.data);}
  if(q.method==='DELETE'){for(const x of JSON.parse(body).prefixes)objs.delete(m[1]+'/'+x);return json(r,200,[]);}
  if(q.method==='POST'&&global.slow&&m[1].includes('/state/'))await new Promise(z=>setTimeout(z,global.slow));
  if(q.method==='POST'&&global.failSave&&m[1].includes('/state/'))return json(r,500,{message:'boom'});
  if(q.method==='POST'){let data=body,type=q.headers['content-type'];if(type.startsWith('multipart')){const fd=await new Response(body,{headers:{'content-type':type}}).formData();const f=fd.get('');data=Buffer.from(await f.arrayBuffer());type=f.type;}
   objs.set(m[1],{data,type});return json(r,200,{Key:m[1],Id:'1'});}
 }
 json(r,200,[]);
}).listen(+(process.env.MOCK_PORT??54999),()=>console.log('mock up'));
