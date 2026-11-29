window.LandmarkBounds={"chrysler": [110, 319.3, 100], "capitol-records-building": [36.19, 70.714, 55.326], "flatiron-building": [39.776, 26.0, 24.164], "griffith-observatory": [72.288, 23.273, 79.452], "marina-city": [93.587, 179.2, 66.885], "willis-tower": [96.904, 527.0, 121.224], "wrigley-building": [70.606, 134.0, 84.3]};
/* Unique city blocks use the publishers' GLBs, uniformly scaled to fit the streets. */
window.CityLandmarks=(()=>{
  const sites=[];
  function plan(){
    for(const [id,name,knot,offset,width,height] of [
      ['chrysler','Chrysler Building',0,-65,57,185],
      ['marina-city','Marina City',1,-65,64,130],
      ['wrigley-building','Wrigley Building',2,62,62,86],
      ['flatiron-building','Gooderham Building',4,60,57,35],
      ['griffith-observatory','Griffith Observatory',10,-68,64,44],
      ['willis-tower','Willis Tower',19,65,58,205],
      ['capitol-records-building','Capitol Records',25,-58,53,60]
    ])sites.push({id,name,width,height,...Meridian.roadside(knot,offset)});
  }
  function reserve(x,z){return sites.some(p=>(p.x-x)**2+(p.z-z)**2<75**2);}
  function map(ctx,labels=false){
    ctx.save();ctx.fillStyle='#ffe4a8';
    for(const p of sites){ctx.beginPath();ctx.arc(p.x,p.z,labels?11:7,0,Math.PI*2);ctx.fill();}
    ctx.restore();
  }
  const loader=new THREE.GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  function place(scene,solids,site,grade){
    const {x,z,id,width,height:maxHeight}=site;
    const holder=new THREE.Group();holder.name=id;scene.add(holder);
    site.holder=holder;
    const b=window.LandmarkBounds[id],k=Math.min(width/Math.max(b[0],b[2]),maxHeight/b[1]);
    solids.push({x0:x-b[0]*k/2,x1:x+b[0]*k/2,z0:z-b[2]*k/2,z1:z+b[2]*k/2,top:grade+.36+b[1]*k});
    site.models={};site.pending=new Set();
    site.load=tier=>{
      if(site.models[tier]||site.pending.has(tier))return;
      site.pending.add(tier);
      const install=gltf=>{
        const model=gltf.scene,box=new THREE.Box3().setFromObject(model),v=box.getSize(new THREE.Vector3());
        const scale=Math.min(width/Math.max(v.x,v.z),maxHeight/v.y);
        model.scale.setScalar(scale);model.position.set(x-(box.min.x+box.max.x)*scale/2,grade+.36-box.min.y*scale,z-(box.min.z+box.max.z)*scale/2);
        model.traverse(m=>{if(m.isMesh){m.castShadow=tier==='near';m.receiveShadow=tier==='near';}});
        site.pending.delete(tier);site.models[tier]=model;holder.add(model);showTier(site);
      };
      const error=e=>{site.pending.delete(tier);console.warn('Landmark unavailable',id,tier,e);};
      const pack=tier==='near'?window.PackedLandmarks:window.PackedFarLandmarks;
      if(pack?.[id])loader.parse(RedlineHybrid.decodeBytes(pack[id]).buffer,'',install,error);
      else loader.load('./assets/landmarks/'+id+'-'+tier+'.glb',install,undefined,error);
    };
    return true;
  }
  function showTier(site){
    const models=site.models,active=models[site.tier]||models.far||models.near;
    for(const m of Object.values(models))m.visible=m===active;
  }
  function update(x,z,high){
    for(const site of sites){
      if(!site.holder)continue;
      const distance=Math.hypot(site.x-x,site.z-z);
      site.holder.visible=distance<(high?1850:1350);
      if(!site.holder.visible)continue;
      const cutoff=(high?340:230)+(site.tier==='near'?65:0);
      site.tier=site.id==='chrysler'||distance<cutoff?'near':'far';
      site.load(site.tier);showTier(site);
    }
  }
  return {sites,plan,reserve,map,place,update};
})();
