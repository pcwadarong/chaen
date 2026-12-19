// 두 앱 앞에 같은 HTTP/2 + brotli 서버를 둡니다. 로컬 서버마다 다른 압축과 연결 방식이 결과를 바꾸지 않게 합니다.
import { readFileSync } from 'node:fs';
import http from 'node:http';
import http2 from 'node:http2';
import { brotliCompressSync, constants } from 'node:zlib';

const tls = {
  cert: readFileSync('/tmp/chaen-bench.crt'),
  key: readFileSync('/tmp/chaen-bench.key'),
};
const textType = /text|javascript|json|svg|xml/;
const assets = new Map();

const start = (listen, upstream) =>
  http2
    .createSecureServer({ ...tls, allowHTTP1: true }, (request, response) => {
      const cached = assets.get(`${upstream}${request.url}`);
      if (cached) {
        response.writeHead(200, cached.headers);
        response.end(cached.body);
        return;
      }
      const headers = Object.fromEntries(
        Object.entries(request.headers).filter(
          ([key]) => !key.startsWith(':') && key !== 'accept-encoding',
        ),
      );
      const proxied = http.request(
        {
          headers: { ...headers, host: `127.0.0.1:${upstream}` },
          host: '127.0.0.1',
          method: request.method,
          path: request.url,
          port: upstream,
        },
        async origin => {
          const chunks = [];
          for await (const chunk of origin) chunks.push(chunk);
          let body = Buffer.concat(chunks);
          const type = origin.headers['content-type'] ?? '';
          const out = { 'content-type': type };
          for (const key of ['cache-control', 'location', 'vary'])
            if (origin.headers[key]) out[key] = origin.headers[key];
          if (textType.test(type) && body.length > 0) {
            body = brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } });
            out['content-encoding'] = 'br';
          }
          out['content-length'] = body.length;
          if (origin.statusCode === 200 && /\.(js|css|woff2|png|svg|ico)(\?|$)/.test(request.url)) {
            assets.set(`${upstream}${request.url}`, { body, headers: out });
          }
          response.writeHead(origin.statusCode, out);
          response.end(body);
        },
      );
      proxied.on('error', () => response.destroy());
      request.pipe(proxied);
    })
    .listen(listen, '127.0.0.1');

start(4410, 4310);
start(4411, 4311);
console.log('proxy up');
