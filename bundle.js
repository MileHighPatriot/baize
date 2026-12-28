// Build a portable file from the local module graph with just Node. This tiny
// packer only handles this project’s static, named, relative imports.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=dirname(fileURLToPath(import.meta.url));
const read=p=>readFileSync(resolve(root,p),'utf8');
const files=new Map();
const order=[];
function visit(id){
  if(files.has(id))return files.get(id);
  const info={id,index:files.size,names:new Set()};
  files.set(id,info);
  const code=read(id).replace(/import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];?/g,(_,list,file)=>{
    const dependency=visit(resolve(dirname(id),file));
    for(const key of list.split(','))dependency.names.add(key.trim());
    return 'const {'+list+'} = M'+dependency.index+';';
  });
  info.body=code.replace(/\bexport\s+(?=(?:function|const|class)\b)/g,'');
  order.push(info);
  return info;
}
visit(resolve(root,'src/main.js'));
const game=order.map(f=>'const M'+f.index+'=(()=>{\n'+f.body+'\nreturn {'+[...f.names].join(',')+'};\n})();').join('\n');
const script=code=>'<script>\n'+code.replace(/<\/script/gi,'<\\/script')+'\n</script>';
const face='vendor/source-serif-4-latin-standard-normal.woff2';
const data='data:font/woff2;base64,'+readFileSync(resolve(root,face)).toString('base64');
const css='/*!\n'+read('vendor/SOURCE-SERIF-LICENSE.txt')+'*/\n'+read('style.css').replace(face,data);
const page=read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>\n'+css+'\n</style>')
  .replace('<script src="vendor/three.min.js"></script>',()=>script('/*!\n'+read('vendor/THREE-LICENSE.txt')+'*/\n'+read('vendor/three.min.js')))
  .replace('<script type="module" src="src/main.js"></script>',()=>script('(()=>{"use strict";\n'+game+'\n})();'));
mkdirSync(resolve(root,'docs'),{recursive:true});
writeFileSync(resolve(root,'docs/index.html'),page);
console.log('Built docs/index.html ('+Math.round(Buffer.byteLength(page)/1024)+' KiB)');
