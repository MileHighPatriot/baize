import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {extname,resolve,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=dirname(fileURLToPath(import.meta.url));
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.txt':'text/plain','.svg':'image/svg+xml','.woff2':'font/woff2'};
const port=Number(process.env.PORT||4173);
createServer(async(req,res)=>{
  try{
    const page=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=resolve(root,'.'+(page==='/'?'/index.html':page));
    if(!file.startsWith(root+sep)||!types[extname(file)])throw Error();
    const data=await readFile(file);
    res.writeHead(200,{'Content-Type':types[extname(file)]+(extname(file)==='.woff2'?'':'; charset=utf-8'),'Cache-Control':'no-store'});res.end(data);
  }catch{res.writeHead(404);res.end('Not found');}
}).listen(port,'127.0.0.1',()=>console.log('Baize at http://127.0.0.1:'+port));
