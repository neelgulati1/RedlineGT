window.CitySections=(()=>{
  const T=THREE;
  const groups=[];
  const clamp=n=>Math.max(0,Math.min(1,n));
  function pad(x,z){
    for(const a of StreetBlocks){
      const reach=Math.max(Math.abs(z-a.z)-137,a.x-119-x,x-(a.x+230));
      if(reach<25)return clamp(1-reach/25);
    }
    return 0;
  }
  function build(scene,solids){
    function photo(file){const t=new T.TextureLoader().load(window.foundryPhotos?.[file]||'./assets/foundry/'+file+'.jpg');t.encoding=T.sRGBEncoding;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t;}
    const mat=(color,map)=>new T.MeshLambertMaterial({color,map:map||null,side:T.DoubleSide});
    const materials=[mat(0xddc4ab,WorldArt.texture('masonry-brick.jpg')),mat(0xffffff,photo('upper-bays')),mat(0x9faeb9,WorldArt.texture('glass-day.jpg')),mat(0x62696a,photo('paving')),mat(0xe7e3d4,WorldArt.texture('city-pavement.jpg')),mat(0x9d9fa4,WorldArt.texture('county-asphalt.jpg')),mat(0xffffff,photo('market-frontages'))];
    const c=document.createElement('canvas');c.width=512;c.height=512;
    const ctx=c.getContext('2d');
    ['MIDNIGHT','LIVE IN NYC','REDLINE','ON BROADWAY'].forEach((word,i)=>{
      const y=i*128,g=ctx.createLinearGradient(0,y,510,y+120);g.addColorStop(0,['#ad1557','#101d75','#e13e15','#25194e'][i]);g.addColorStop(1,['#381124','#1591af','#812b14','#9755ac'][i]);
      ctx.fillStyle=g;ctx.fillRect(0,y,512,128);ctx.fillStyle='#fff0ca';ctx.font='bold 52px system-ui';ctx.textAlign='center';ctx.fillText(word,256,y+82);
    });
    const led=new T.CanvasTexture(c);led.encoding=T.sRGBEncoding;materials.push(new T.MeshBasicMaterial({map:led,side:T.DoubleSide}));
    materials.push(mat(0xe2d4a8));
    for(const a of StreetBlocks){
      const group=new T.Group();group.name=a.name;group.position.set(a.x,0,a.z);scene.add(group);groups.push(group);
      const batch=materials.map(()=>({p:[],uv:[]}));
      function triangle(j,points,uv){batch[j].p.push(...points.flat());batch[j].uv.push(...uv.flat());}
      function floor(rings,h,j,scale){
        const vectors=rings.map(r=>r.map(([x,z])=>new T.Vector2(x,z))),all=vectors.flat();
        for(const f of T.ShapeUtils.triangulateShape(vectors[0],vectors.slice(1))){
          const vs=f.slice().reverse().map(i=>all[i]);triangle(j,vs.map(p=>[p.x,h,p.y]),vs.map(p=>[p.x/scale,p.y/scale]));
        }
      }
      function wall(j,p,q,y,h,repeat,v0=0,v1=1){
        const v=[[p[0],y,p[1]],[q[0],y,q[1]],[q[0],h,q[1]],[p[0],h,p[1]]],uv=[[0,v0],[repeat,v0],[repeat,v1],[0,v1]];
        for(const f of [[0,1,2],[0,2,3]])triangle(j,f.map(i=>v[i]),f.map(i=>uv[i]));
      }
      floor([[[-115,-133],[115,-133],[115,133],[-115,133]]],.06,4,1.8);
      for(const ring of a.surface)floor(ring,.13,5,4);
      for(const road of a.roads){
        if(road.ped||road.width<8)continue;
        let carried=0;
        for(let k=1;k<road.points.length;k++){
          const [x,z]=road.points[k-1],[ex,ez]=road.points[k],length=Math.hypot(ex-x,ez-z);
          if(length<.01)continue;
          const dx=(ex-x)/length,dz=(ez-z)/length;
          for(let t=(9-carried)%9;t+3<length;t+=9){
            const a=x+dx*t,b=z+dz*t;
            floor([[[a-dz*.1,b+dx*.1],[a+dz*.1,b-dx*.1],[a+dx*3+dz*.1,b+dz*3-dx*.1],[a+dx*3-dz*.1,b+dz*3+dx*.1]]],.15,8,1);
          }
          carried=(carried+length)%9;
        }
      }
      for(const [i,b] of a.buildings.entries()){
        for(const part of b.parts||[b]){
        const h=part.h,glass=b.material==='glass'||(h>90&&i%3!==0);
        floor(part.rings,h,3,6);
        for(const ring of part.rings)for(let k=0;k<ring.length;k++){
          const p=ring[k],q=ring[(k+1)%ring.length],w=Math.hypot(q[0]-p[0],q[1]-p[1]);if(w<.1)continue;
          const ground=Math.min(h*.45,4.4);
          if(a.id==='loop')wall(glass?2:1,p,q,.17,ground,w/(glass?9:5.8),0,1);
          else {const row=(i%4)/4;wall(6,p,q,.17,ground,Math.max(1,Math.round(w/18)),row,row+.25);}
          // Blank party walls expose the masonry scan, street elevations get windows.
          const blank=!glass&&(w<4||k%5===3),j=blank?0:glass?2:1;
          wall(j,p,q,ground,h,w/(blank?3:glass?13:5.8),0,(h-ground)/(blank?3:glass?11:3.6));
          if(a.id==='times'&&w>15&&h>18&&Math.hypot((p[0]+q[0])/2,(p[1]+q[1])/2)<84){
            const sign=(T.ShapeUtils.isClockWise(ring.map(v=>new T.Vector2(...v)))?1:-1);
            const dx=sign*(p[1]-q[1])/w*.18,dz=sign*(q[0]-p[0])/w*.18;
            const screen=t=>[p[0]+t*(q[0]-p[0])+dx,p[1]+t*(q[1]-p[1])+dz];
            wall(7,screen(.08),screen(.92),ground+1,Math.min(h-1,15),1,(i%4)/4,(i%4+1)/4);
          }
        }
        }
        for(const [l,r,t,bottom] of b.boxes)solids.push({x0:a.x+l,x1:a.x+r,z0:a.z+t,z1:a.z+bottom,top:b.h});
      }
      batch.forEach(({p,uv},i)=>{if(!p.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();const m=new T.Mesh(g,materials[i]);m.castShadow=i<4;m.receiveShadow=true;group.add(m);});
    }
  }
  function map(ctx){ctx.save();for(const a of StreetBlocks){ctx.strokeStyle='#a7a8a6';for(const r of a.roads){ctx.lineWidth=r.width;ctx.beginPath();r.points.forEach(([x,z],i)=>i?ctx.lineTo(x+a.x,z+a.z):ctx.moveTo(x+a.x,z+a.z));ctx.stroke();}ctx.fillStyle='#47576a';for(const b of a.buildings){ctx.beginPath();for(const ring of b.rings){ring.forEach(([x,z],i)=>i?ctx.lineTo(x+a.x,z+a.z):ctx.moveTo(x+a.x,z+a.z));ctx.closePath();}ctx.fill('evenodd');}}ctx.restore();}
  return {pad,build,map};
})();
