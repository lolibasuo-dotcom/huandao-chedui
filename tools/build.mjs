import fs from 'node:fs'
import {build} from 'esbuild'
import {icon} from '../src/icons.js'
const out=await build({entryPoints:['src/main.js'],bundle:true,minify:true,write:false,format:'iife',target:'es2019',legalComments:'none'})
const read=p=>fs.readFileSync(p,'utf8')
const svg=icon('car').replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" color="#203757" ')
const html=read('src/shell.html')
  .replace('__ICON__',()=> 'data:image/svg+xml,'+encodeURIComponent(svg))
  .replace('</head>',()=> '<!--\n'+read('assets/THREE-LICENSE.txt')+'-->\n</head>')
  .replace('__LOGO__',()=>read('src/logo.svg'))
  .replace('__STYLE__',()=>read('src/style.css')+'\n'+read('src/menu.css'))
  .replace('__SCRIPT__',()=>out.outputFiles[0].text.replaceAll('</script','<\\/script'))
fs.mkdirSync('docs',{recursive:true})
fs.writeFileSync('docs/index.html',html)
console.log('Built offline game',html.length)
