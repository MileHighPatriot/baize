import test from 'node:test';
import assert from 'node:assert/strict';
import {phonePage,privateAddress} from '../phone.js';

test('optional phone host accepts only private IPv4 addresses',()=>{
  for(const ip of ['192.168.1.15','172.16.0.9','172.31.12.42','10.3.5.65'])assert.ok(privateAddress(ip));
  for(const ip of ['127.0.0.1','0.0.0.0','::','8.8.8.8','10.1.4.500','172.32.0.2','172.15.0.1'])assert.ok(!privateAddress(ip));
});
test('phone handler offers only the one game page at the per-run link',()=>{
  const serve=phonePage('the game','sample');
  const request=(url,method='GET')=>{
    let status,content;
    serve({url,method},{writeHead(n){status=n;},end(data){content=data;}});
    return [status,content];
  };
  assert.deepEqual(request('/sample'),[200,'the game']);
  assert.deepEqual(request('/sample','HEAD'),[200,undefined]);
  assert.equal(request('/sample','POST')[0],404);
  for(const url of ['/','/sample/','/src/main.js','/README.md','/index.html'])assert.equal(request(url)[0],404);
});
