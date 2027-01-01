// After node scripts/test-waystations.mjs. The gallery lives with the captures,
// separately from the public assets. It can be reviewed without a dev server.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
const out='tmp/waystations/'
const catalog=readFileSync('design/arc50/catalog.js','utf8').trim()
const data=JSON.parse(catalog.slice('const atlas='.length,-1)).map(({name,boss,hint},i)=>{
 const id=i+3
 if(!existsSync(out+'entry-'+id+'.png'))throw Error('Capture missing for '+id)
 return {id,name,boss:boss.name,cache:hint.split('探索先　').at(-1)}
})
const template=readFileSync('design/waystations/gallery.html','utf8')
writeFileSync(out+'gallery.html',template.replace('/*floor-data*/[]',()=>JSON.stringify(data).replaceAll('<','\\u003c')))
