/* Meridian County. Road surfaces, traffic, pace gates and maps share surveyed centerlines. */
window.Meridian = (() => {
  const T = THREE;
  const survey = [
    [590,0],[625,370],[535,770],[300,1310],[0,1430],[-370,1450],
    [-620,1300],[-980,1530],[-1260,1720],[-1530,1480],[-1360,1160],[-1660,980],
    [-1850,835],[-1920,510],[-1690,280],[-1440,-80],[-1690,-310],
    [-1820,-710],[-1620,-1110],[-1320,-1480],[-1020,-1710],[-740,-1930],
    [-490,-1680],[-215,-1380],[160,-1060],[525,-680]
  ];
  const gatePlan=[[0,'Pacific Esplanade'],[3,'Citrus Valley'],[7,'Cedar Falls'],[11,'Timber Narrows'],[14,'Copper Mesa'],[18,'Painted Canyon'],[21,'Glacier Pass'],[24,'Lakeside Descent']];
  function road(knots,closed,width) {
    const curve = new T.CatmullRomCurve3(knots.map(([x,z])=>new T.Vector3(x,0,z)),closed);
    const count=Math.ceil(curve.getLength()/5);
    const points=curve.getSpacedPoints(count);
    return {points,width,closed};
  }
  const ring=road(survey,true,15);
  const routes=[ring,
    road([[460,0],[526,0],[590,0]],false,16),
    road([[0,460],[0,630],[180,800],[85,1030],[300,1310]],false,14),
    road([[-460,0],[-680,0],[-920,-160],[-1180,-110],[-1440,-80]],false,14),
    road([[0,-460],[0,-640],[-205,-820],[-215,-1380]],false,15),
    road([[-980,1530],[-950,1150],[-1120,940],[-1030,470],[-1190,250],[-1440,-80]],false,11),
    road([[-1440,-80],[-1170,-540],[-1250,-820],[-1080,-1100],[-800,-1270],[-490,-1680]],false,12),
    road([[-1320,-1480],[-1570,-1610],[-1760,-1810],[-1910,-1990],[-2110,-1980],[-2210,-2110]],false,12)];
  const cells=new Map(),key=(x,z)=>Math.floor(x/64)+','+Math.floor(z/64);
  for(const route of routes)for(const p of route.points){
    const k=key(p.x,p.z);
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push(p);
  }
  // Cut a roadbed into the hills. Physics and the visible terrain sample this same grade.
  function surveyGrades(ground){
    for(const r of routes){
      const points=r.points,last=points.length-1,heights=points.map(p=>ground(p.x,p.z));
      const index=i=>r.closed?(i%last+last)%last:Math.max(0,Math.min(last,i));
      for(let i=0;i<=last;i++){
        let sum=0,weights=0;
        for(let k=-12;k<=12;k++){const w=13-Math.abs(k);sum+=heights[index(i+k)]*w;weights+=w;}
        points[i].roadY=sum/weights;
      }
      // Limit sustained grades to 13 percent in either travel direction.
      for(let pass=0;pass<2;pass++){
        for(let i=1;i<=last;i++)points[i].roadY=Math.min(points[i].roadY,points[i-1].roadY+.65);
        if(r.closed)points[0].roadY=points[last].roadY=Math.min(points[last].roadY,points[0].roadY);
        for(let i=last-1;i>=0;i--)points[i].roadY=Math.min(points[i].roadY,points[i+1].roadY+.65);
      }
    }
  }
  function roadbed(x,z,ground){
    let total=0,weights=0,nearest=Infinity;
    for(let i=Math.floor((x-36)/64);i<=Math.floor((x+36)/64);i++)for(let j=Math.floor((z-36)/64);j<=Math.floor((z+36)/64);j++){
      const ps=cells.get(i+','+j);if(!ps)continue;
      for(const p of ps){
        const dist=Math.hypot(x-p.x,z-p.z);if(dist>=36)continue;
        const w=1/(16+dist*dist);total+=p.roadY*w;weights+=w;nearest=Math.min(nearest,dist);
      }
    }
    if(!weights)return ground;
    const t=Math.max(0,Math.min(1,(36-nearest)/23));
    return ground+(total/weights-ground)*t*t*(3-2*t);
  }
  function near(x,z,r){
    for(let i=Math.floor((x-r)/64);i<=Math.floor((x+r)/64);i++)for(let j=Math.floor((z-r)/64);j<=Math.floor((z+r)/64);j++){
      const cell=cells.get(i+','+j);
      if(cell&&cell.some(p=>(p.x-x)**2+(p.z-z)**2<r*r))return true;
    }
    return false;
  }
  function sample(route,i,side=0){
    const a=route.points,n=a.length-1,p=a[i],lo=a[i===0?(route.closed?n-1:0):i-1],hi=a[i===n?(route.closed?1:n):i+1];
    const th=Math.atan2(hi.x-lo.x,hi.z-lo.z);
    return {x:p.x+Math.cos(th)*side,z:p.z-Math.sin(th)*side,th};
  }
  const gates=gatePlan.map(([idx,name])=>{
    const [x,z]=survey[idx];
    let best=0;
    ring.points.forEach((p,i)=>{if(Math.hypot(p.x-x,p.z-z)<Math.hypot(ring.points[best].x-x,ring.points[best].z-z))best=i;});
    return {...sample(ring,best),name};
  });
  // Resolve each overlook against the rendered road, including the approach tangent.
  function roadside(knot,side){
    const [x,z]=survey[knot];
    let best=0;ring.points.forEach((p,i)=>{if(Math.hypot(p.x-x,p.z-z)<Math.hypot(ring.points[best].x-x,ring.points[best].z-z))best=i;});
    return {...sample(ring,best,side),road:sample(ring,best),approach:sample(ring,(best+ring.points.length-20)%(ring.points.length-1),3)};
  }
  const traffic=[3.3,-3.3].map((side,k)=>{
    const loop=[];
    for(let i=0;i<ring.points.length-1;i+=3){const {x,z}=sample(ring,i,side);loop.push([x,z]);}
    return {style:'meadow',loop:k?loop.reverse():loop};
  });
  function map(ctx){
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    for(const r of routes){
      ctx.strokeStyle=r===ring?'#e6a95a':'#b8c8bf';ctx.lineWidth=r.width;
      ctx.beginPath();r.points.forEach((p,i)=>{if(!i)ctx.moveTo(p.x,p.z);else if(i%5===0||i===r.points.length-1)ctx.lineTo(p.x,p.z);});ctx.stroke();
    }
    ctx.restore();
  }
  function build(scene,height){
    const finish=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.91});
    const file='street-color';
    const grain=new T.TextureLoader().load(window.foundryPhotos?.[file]||'./assets/foundry/'+file+'.jpg');
    grain.encoding=T.sRGBEncoding;grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.anisotropy=4;
    finish.map=grain;
    let pos=[],rgb=[],uv=[],idx=[];
    function strip(r,i,left,right,color,lift){
      const base=pos.length/3;
      for(const j of [i,i+1])for(const s of [left,right]){
        const p=sample(r,j,s);pos.push(p.x,height(p.x,p.z)+lift,p.z);uv.push(p.x/8,p.z/8);rgb.push(color.r,color.g,color.b);
      }
      idx.push(base,base+2,base+1,base+1,base+2,base+3);
    }
    function finishChunk(){
      if(!idx.length)return;
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    const asphalt=new T.Mesh(g,finish);asphalt.receiveShadow=true;scene.add(asphalt);
      pos=[];rgb=[];uv=[];idx=[];
    }
    const tar=new T.Color(0xd2d5d8),edge=new T.Color(0xf4ede1),amber=new T.Color(0xffc259),gravel=new T.Color(0xbab398);
    for(const r of routes)for(let i=0;i<r.points.length-1;i++){
      if(i%60===0)finishChunk();
      const w=r.width/2;
      strip(r,i,-w,w,tar,.24);
      for(const sign of [-1,1]){
        strip(r,i,sign*w,sign*(w+1.2),gravel,.23);
        strip(r,i,sign*(w-.44),sign*(w-.24),edge,.29);
      }
      if(i%3===0)strip(r,i,-.11,.11,amber,.30);
    }
    finishChunk();
    const beam=new T.BoxGeometry(),pole=new T.CylinderGeometry(.45,1,1,10);
    function piece(parent,geo,mat,x,y,z,w,h,d){
      const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
    }
    const metal=new T.MeshStandardMaterial({color:0x233c48}),ivory=new T.MeshStandardMaterial({color:0xfff3d2});
    for(const [i,p] of gates.entries()){
      const arch=new T.Group();arch.position.set(p.x,height(p.x,p.z),p.z);arch.rotation.y=p.th;scene.add(arch);
      const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=128;
      const ctx=canvas.getContext('2d');ctx.fillStyle=i%2?'#137366':'#aa4832';ctx.fillRect(0,0,1024,128);
      ctx.fillStyle='#fff7df';ctx.textAlign='center';ctx.font='bold 66px system-ui';ctx.fillText(p.name.toUpperCase(),512,88);
      const label=new T.CanvasTexture(canvas);label.encoding=T.sRGBEncoding;
      const sign=new T.MeshBasicMaterial({map:label});
      for(const x of [-10,10])piece(arch,beam,metal,x,4,0,.55,8,.7);
      piece(arch,beam,metal,0,8,0,21,2.4,.6);
      piece(arch,beam,sign,0,8,-.32,20.9,2.34,.04).rotation.y=Math.PI;
      piece(arch,beam,sign,0,8,.32,20.9,2.34,.04);
    }
    for(let i=0;i<7;i++){
      const x=-2070-i%3*55,z=60+i*78,y=height(x,z);
      piece(scene,pole,ivory,x,y+22,z,2,44,2);
      const hub=new T.Group();hub.position.set(x,y+44,z);hub.rotation.z=i*.7;scene.add(hub);
      for(let j=0;j<3;j++){const arm=new T.Group();arm.rotation.z=j*Math.PI*2/3;hub.add(arm);piece(arm,pole,ivory,0,8,0,1.3,16,.8);}
    }
  }
  return {routes,roadside,gates,near,traffic,map,build,surveyGrades,roadbed};
})();

