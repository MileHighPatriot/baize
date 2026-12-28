// Opt-in phone play. This process serves a snapshot of one HTML file,
// never the source directory. The default server remains loopback only.
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {networkInterfaces} from 'node:os';
import {isIPv4} from 'node:net';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

export function privateAddress(ip){
  if(!isIPv4(ip))return false;
  const [a,b]=ip.split('.').map(Number);
  return a===10||(a===172&&b>=16&&b<=31)||(a===192&&b===168);
}
export function phonePage(html,key){
  return function serve(req,res){
    const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
      'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'};
    if(req.url!=='/'+key||!['GET','HEAD'].includes(req.method)){
      res.writeHead(404,headers);res.end('Page unavailable.');return;
    }
    res.writeHead(200,headers);
    res.end(req.method==='HEAD'?undefined:html);
  };
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const addresses=new Set(Object.values(networkInterfaces()).flat()
    .filter(a=>a&&!a.internal&&privateAddress(a.address)).map(a=>a.address));
  const requested=process.argv[2];
  const addr=requested||(addresses.size===1?[...addresses][0]:undefined);
  if(!addresses.has(addr)){
    console.log(addresses.size?'Choose your Wi-Fi address and run one of the following commands.':'Join your private Wi-Fi network and try again.');
    for(const ip of addresses)console.log('  node phone.js '+ip);
    process.exitCode=1;
  }else{
    const html=readFileSync(new URL('./docs/index.html',import.meta.url));
    const key=randomBytes(12).toString('base64url');
    const server=createServer(phonePage(html,key));
    server.on('error',e=>{console.error('Unable to start phone play.',e.message);process.exitCode=1;});
    server.listen(0,addr,()=>{
      console.log('Open this link in Chrome on the same trusted Wi-Fi network.');
      console.log('http://'+addr+':'+server.address().port+'/'+key);
      console.log('Anyone on the network with this link can load this copy. Press Control-C to stop serving it.');
    });
  }
}
