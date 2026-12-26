import {readFileSync} from 'node:fs'
const read=name=>JSON.parse(readFileSync(new URL('./data/twiggy_genie_v1/'+name+'.json',import.meta.url),'utf8'))
// Browse-only catalogue. Only /kitchen results can render ordering controls.
const menus=new Map()
for(const {restaurant_id,id,name,price,veg_type,rating,spice_level,allergens,jain_friendly} of read('dishes')){
 if(!menus.has(restaurant_id))menus.set(restaurant_id,[])
 menus.get(restaurant_id).push({id,name,price,veg_type,rating,spice_level,allergens,jain_friendly})
}
const stores=read('restaurants').map(({id,name,city,cuisine,is_open,open_hours,rating})=>{
 const dishes=menus.get(id)||[]
 return {id,name,city,cuisine,is_open,open_hours,rating,count:dishes.length,cover:dishes[0]?.name||'',from:dishes.length?Math.min(...dishes.map(d=>d.price)):null}
})
export function installDirectory(app){
 app.get('/directory',(_,res)=>res.json(stores))
 app.get('/directory/:id',(req,res)=>{
  const menu=menus.get(req.params.id)
  if(!menu)return res.status(404).json({error:'Restaurant not found'})
  res.json(menu)
 })
}
