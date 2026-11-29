/* Breakwater Bay. The same centerline drives the road mesh, map and local traffic. */
window.BreakwaterBay=(()=>{
  const T=THREE;
  const knots=[[736,-405],[750,-310],[739,-194],[746,-70],[738,70],[751,205],[740,350],[711,411],[677,370],[675,235],[687,92],[677,-55],[681,-195],[670,-336],[689,-423],[715,-435]];
  const curve=new T.CatmullRomCurve3(knots.map(([x,z])=>new T.Vector3(x,0,z)),true);
  const count=256,points=curve.getSpacedPoints(count).slice(0,count);
  function offset(i,side){
    const p=points[i%count],a=points[(i+count-1)%count],b=points[(i+1)%count];
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    return [p.x+side*dz/len,p.z-side*dx/len];
  }
  const center=points.map(p=>[p.x,p.z]),portals=[-276,0,276];
  const traffic=[2.9,-2.9].map((side,k)=>{
    const loop=points.filter((_,i)=>i%2===0).map((_,i)=>offset(i*2,side));
    return {style:'meadow',loop:k?loop.reverse():loop};
  });
  const spawn=offset(18,2.9),next=offset(19,2.9);
  let finishes;
  function lighting(night,wet){
    if(!finishes)return;
    finishes.road.roughness=(night?.61:.89)-wet*.32;
    finishes.road.envMapIntensity=(night?.84:.28)+wet*.36;
    finishes.shops.emissiveIntensity=night?.72:0;
    finishes.lantern.emissiveIntensity=night?2:.08;
  }
  function map(ctx){
    ctx.save();ctx.strokeStyle='#9caeba';ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=13;
    ctx.beginPath();center.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.closePath();ctx.stroke();
    for(const z of portals){ctx.beginPath();ctx.moveTo(644,z);ctx.lineTo(688,z);ctx.stroke();}
    ctx.restore();
  }
  function build(scene,solids){
    const batches=new Map(),tex=new T.TextureLoader(),boxGeo=new T.BoxGeometry(),dummy=new T.Object3D();
    function material(color,file){
      const m=new T.MeshStandardMaterial({color,roughness:.82});
      if(file){m.map=tex.load(window.foundryPhotos?.[file]||'./assets/foundry/'+file+'.jpg');m.map.encoding=T.sRGBEncoding;m.map.wrapS=m.map.wrapT=T.RepeatWrapping;m.map.anisotropy=4;}
      return m;
    }
    const road=material(0xc2c3c4,'street-color'),walk=material(0xe3dccc,'sidewalk-color');
    const cream=material(0xf2e4cc),steel=material(0x445863),copper=material(0xb86849),aqua=material(0x408b90),white=material(0xfff3cb),glass=material(0x659bb0),roof=material(0x849599),ochre=material(0xe2ae68);
    glass.metalness=.38;glass.roughness=.23;
    const upper=material(0xf4f3ef,'market-upper-bays'),shops=material(0xffffff,'market-frontages');
    shops.emissive.setHex(0xffddb6);shops.emissiveMap=shops.map;shops.emissiveIntensity=0;
    const lantern=material(0xa6dee0);lantern.emissive.setHex(0xffe8ac);lantern.emissiveIntensity=.08;
    finishes={road,shops,lantern};
    const basalt=material(0xb9ada0,'paving'),timber=material(0x9d846e),lamp=new T.MeshBasicMaterial({color:0xffe3a3});
    function batch(m,z){
      const key=m.uuid+'/'+Math.floor(z/96);
      if(!batches.has(key))batches.set(key,{m,p:[],n:[],uv:[]});return batches.get(key);
    }
    function shape(m,g,x,y,z,w,h,d,angle=0){
      dummy.position.set(x,y,z);dummy.rotation.set(0,angle,0);dummy.scale.set(w,h,d);dummy.updateMatrix();
      const pos=g.attributes.position,norm=g.attributes.normal,uv=g.attributes.uv,b=batch(m,z);
      const normal=new T.Matrix3().getNormalMatrix(dummy.matrix),v=new T.Vector3();
      const size=g.index?g.index.count:pos.count;
      for(let j=0;j<size;j++){const i=g.index?g.index.getX(j):j;v.fromBufferAttribute(pos,i).applyMatrix4(dummy.matrix);b.p.push(v.x,v.y,v.z);
        v.fromBufferAttribute(norm,i).applyNormalMatrix(normal);b.n.push(v.x,v.y,v.z);b.uv.push(uv.getX(i),uv.getY(i));}
    }
    function box(m,x,y,z,w,h,d){shape(m,boxGeo,x,y+h/2,z,w,h,d);}
    function face(m,verts,uv){
      const b=batch(m,verts[0][2]),a=new T.Vector3(...verts[0]),u=new T.Vector3(...verts[1]).sub(a),v=new T.Vector3(...verts[2]).sub(a),n=u.cross(v).normalize();
      for(const i of [0,1,2,0,2,3]){b.p.push(...verts[i]);b.n.push(n.x,n.y,n.z);b.uv.push(...uv[i]);}
    }
    function surface(m,i,left,right,y,u){
      const [a,b,c,d]=[offset(i,left),offset(i+1,left),offset(i+1,right),offset(i,right)];
      face(m,[a,b,c,d].map(([x,z])=>[x,y,z]),[[left/4,u],[left/4,u+1.6],[right/4,u+1.6],[right/4,u]]);
    }
    for(let i=0;i<count;i++){
      surface(road,i,-7.8,7.8,.085,i*1.6);
      for(const side of [-1,1]){
        const a=side*7.8,b=side*10.7;
        surface(walk,i,Math.min(a,b),Math.max(a,b),.11,i*1.6);
        surface(white,i,side*7.15-.07,side*7.15+.07,.098,i*1.6);
      }
      if(i%2===0)surface(ochre,i,-.09,.09,.098,i*1.6);
    }
    for(const z of portals)box(road,665,.055,z,44,.075,12);
    const cone=new T.CylinderGeometry(.67,1,1,20),cyl=new T.CylinderGeometry(1,1,1,20);
    // A continuous paved promenade meets the ferry piers and the raised sea wall.
    for(let z=-418;z<408;z+=18){
      face(walk,[[761,.135,z],[761,.135,z+18],[772,.135,z+18],[772,.135,z]],[[0,0],[0,6],[3.6,6],[3.6,0]]);
      box(basalt,772,.1,z+9,.52,.52,17.92);
      box(cream,772,.62,z+9,.68,.095,17.92);
      if((z+418)%54===0){
        box(timber,768,.57,z+8,.55,.09,2.3);box(timber,768.25,.69,z+8,.09,.38,2.3);
        for(const s of [-.87,.87])box(steel,768,.13,z+8+s,.44,.45,.09);
      }
    }
    for(let i=0;i<count;i+=9){
      const [x,z]=offset(i,9.25),[rx,rz]=offset(i,7.65);
      if(portals.some(p=>Math.abs(z-p)<10))continue;
      shape(steel,cone,x,2.65,z,.11,5.2,.11);
      const yaw=Math.atan2(rx-x,rz-z);shape(steel,boxGeo,(x+rx)/2,5.24,(z+rz)/2,.12,.12,1.70,yaw);
      shape(lamp,boxGeo,rx,5.18,rz,.37,.10,.65,yaw);
    }
    function solid(x,z,w,d,h){solids.push({x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,top:h});}
    function elevation(m,x,z,w,y,h,side,uv){
      const a=z-side*w/2,b=z+side*w/2;
      face(m,[[x,y,a],[x,y,b],[x,y+h,b],[x,y+h,a]],uv);
    }
    const rect=(u,v,U,V)=>[[u,v],[U,v],[U,V],[u,V]];
    // Profiles are built in the x/y plane. Real openings and roof sections retain
    // their shape in silhouette as the car passes either end of the building.
    function profile(outline,depth){
      const s=new T.Shape();
      outline.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();
      const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:8});
      g.translate(0,0,-depth/2);return g;
    }
    const pitch=profile([[-1,0],[0,1],[1,0]],1);
    const roofSkin=profile([[-1,0],[0,1],[1,0],[1,-.09],[0,.91],[-1,-.09]],1);
    const arc=[];
    for(let i=0;i<=20;i++){const a=Math.PI*i/20;arc.push([Math.cos(a),Math.sin(a)]);}
    const barrel=profile([...arc,...arc.slice().reverse().map(([x,y])=>[x*.985,y*.94])],1);
    const archPanel=profile([[-1,1.15],[1,1.15],[1,0],...arc.map(([x,y])=>[x*.88,y*.93]),[-1,0]],1);
    const tile=material(0xb6654e),shutter=material(0x306e72),canvas=material(0xe7a95f);
    function stamp(m,g,x,y,z,w,h,d,yaw=0){shape(m,g,x,y,z,w,h,d,yaw);}
    function shopfront(x,z,length,height,side,row){
      elevation(shops,x,z,length,.32,height,side,rect(.25,(3-row)/4+.003,.75,(4-row)/4-.003));
    }
    function marketHall(x,z,w,row){
      const span=7.4,bay=w/4;
      // Recessed stalls leave daylight between the arcade and the shopfront.
      box(cream,x,.18,z,8.6,4.5,w-.9);solid(x,z,8.6,w-.9,4.7);
      for(const side of [-1,1]){
        shopfront(x-side*4.32,z,w-1.15,3.55,side,row);
        for(let i=0;i<5;i++){
          const p=z-w/2+i*bay;
          box(basalt,x+side*span,.16,p,.62,.52,.68);
          box(cream,x+side*span,.68,p,.42,2.02,.46);
          solid(x+side*span,p,.58,.62,5.1);
          if(i<4)stamp(cream,archPanel,x+side*span,2.63,p+bay/2,bay/2,1.97,.48,Math.PI/2);
        }
      }
      stamp(aqua,barrel,x,4.76,z,span+.55,3.55,w+1.2);
      for(let i=0;i<=4;i++)stamp(cream,barrel,x,4.74,z-w/2+i*bay,span+.60,3.63,.19);
      // A glazed monitor carries daylight down into the central hall.
      box(glass,x,7.94,z,2.45,1.22,w*.72);stamp(copper,roofSkin,x,9.15,z,1.67,.67,w*.76);
    }
    function boatworks(x,z,w,row){
      const h=5.25,r=6.2;
      box(timber,x,.18,z,r*2,h,w);solid(x,z,r*2,w,h+.18);
      stamp(cream,pitch,x,h+.18,z,r,4.2,w);
      stamp(tile,roofSkin,x,h+.26,z,r+.68,4.45,w+1.35);
      for(const side of [-1,1]){
        shopfront(x-side*(r+.035),z,w-.6,3.8,side,row);
        // Dormer windows face the street and cut across the main roof pitch.
        for(const dz of [-w*.24,w*.24]){
          const dx=x+side*r*.57;
          box(cream,dx,h+1.04,z+dz,2.1,1.95,2.55);
          box(glass,dx+side*1.06,h+1.48,z+dz,.09,1.17,1.78);
          stamp(tile,roofSkin,dx,h+2.99,z+dz,1.57,.97,2.85,Math.PI/2);
        }
        const end=z+side*(w/2+.06);
        box(shutter,x,.22,end,4.6,3.66,.13);
        for(let j=-2;j<=2;j++)box(cream,x+j*.84,1.85,end+side*.08,.11,1.92,.13);
        shape(steel,cyl,x,h+1.44,end,.71,.71,.16,0); // attic vent trim
        box(glass,x,h+1.21,end+side*.08,1.15,.48,.12);
      }
      box(basalt,x-2.7,h+1.5,z-w*.30,.83,4.25,.94);
      box(cream,x-2.7,h+5.75,z-w*.30,1.02,.25,1.13);
    }
    function terraceHouse(x,z,w,row){
      const floors=3+(row%2),core=10.2,wing=z+w*.22;
      box(cream,x,.17,z,core,floors*3.05,w);
      solid(x,z,core,w,floors*3.05);
      for(const side of [-1,1]){
        const front=x-side*(core/2+.035);
        shopfront(front,z,w-.5,2.7,side,row);
        for(let f=1;f<floors;f++){
          elevation(upper,front,z,w-.6,.28+f*3.05,2.72,side,rect(.008,.52,.491,.98));
          const bx=front-side*1.1,y=f*3.05+.14;
          box(cream,bx,y,wing,2.55,.24,w*.46);
          box(shutter,bx-side*1.19,y+1.02,wing,.085,.095,w*.46);
          for(let j=0;j<7;j++)box(steel,bx-side*1.19,y+.23,wing+(j/6-.5)*w*.46,.07,.78,.07);
        }
      }
      // A projecting rounded stair tower interrupts the long elevation.
      const tx=x+3.9,tz=z-w*.36;
      for(let f=0;f<floors;f++){
        shape(glass,cyl,tx,1.54+f*3.05,tz,3.05,2.64,3.05);
        shape(cream,cyl,tx,2.99+f*3.05,tz,3.29,.29,3.29);
      }
      solid(tx,tz,4.8,4.8,floors*3.05);
      box(cream,x,floors*3.05+.17,z,core+.64,.32,w+.65);
      box(shutter,x-.55,floors*3.05+.49,z+1.5,4.1,1.86,w*.36);
    }
    function pavilion(z,i){
      const x=708+(i%3-1)*.85,w=16+i%4*1.9;
      box(walk,x,.01,z,19.4,.16,w+3.8);
      [marketHall,boatworks,terraceHouse][i%3](x,z,w,i%4);
    }
    face(walk,[[697,.025,-347],[697,.025,340],[720,.025,340],[720,.025,-347]],[[0,0],[0,172],[5.75,172],[5.75,0]]);
    [-329,-287,-245,-182,-144,-102,-62,22,60,111,152,191,240,282,321].forEach(pavilion);
    // Streamlined hotel with circular end bays, wraparound balconies and a roof lantern.
    for(let floor=0;floor<10;floor++){
      const tier=Math.floor(floor/4),r=6.8-tier*1.15,y=floor*3.05,half=5.7-tier*.7;
      box(glass,706,y,-8,r*2,2.84,half*2);
      box(cream,706,y+2.84,-8,r*2+.72,.24,half*2);
      for(const end of [-1,1]){
        const z=-8+end*half;
        shape(glass,cyl,706,y+1.42,z,r,2.84,r);
        shape(cream,cyl,706,y+2.96,z,r+.36,.24,r+.36);
        for(const a of [-1,0,1]){
          const t=a*Math.PI/4;box(cream,706+r*Math.sin(t),y,z+end*r*Math.cos(t),.14,2.84,.14);
        }
      }
      if(floor%4===0){solid(706,-8,r*2,half*2,30.5);for(const end of [-1,1])solid(706,-8+end*half,r*1.6,r*1.6,30.5);}
    }
    shape(aqua,cyl,706,32,-8,3.4,3,3.4);shape(lantern,cyl,706,34.05,-8,2.05,1.1,2.05);
    shape(copper,new T.ConeGeometry(1,1,20),706,35.5,-8,2.65,2,2.65);
    // Harbour beacon, working pier and moored sailboats.
    const lx=766,lz=-173;box(walk,lx,.01,lz,12,.48,12);solid(lx,lz,6,6,24);
    for(let i=0;i<4;i++)shape(i%2?copper:cream,cone,lx,3+i*5,lz,3.3-i*.42,5,3.3-i*.42);
    shape(steel,cyl,lx,21,lz,2.45,.4,2.45);shape(lantern,cyl,lx,22.35,lz,1.82,2.4,1.82);
    shape(copper,new T.ConeGeometry(1,1,16),lx,24.3,lz,2.5,1.6,2.5);
    for(const z of [-190,132]){box(copper,792,.8,z,49,.45,3.4);for(let x=770;x<819;x+=6)for(const s of [-1,1])box(steel,x,-2,z+s*1.3,.36,3.1,.36);}
    for(let i=0;i<8;i++){const x=798+(i%3)*12,z=-233+i*52,h=6+i%3;
      shape(cream,new T.SphereGeometry(1,10,6),x,.64,z,1.15,.62,3.2);
      box(steel,x,.85,z,.09,h,.09);const sail=i%3?aqua:ochre;sail.side=T.DoubleSide;
      face(sail,[[x,1.4,z],[x,1.4,z+2.7],[x,1.7,z+2.67],[x,h+.65,z]],rect(0,0,1,1));
    }
    const trees=new Map();
    for(let i=0;i<count;i+=5){
      const [x,z]=offset(i,13.5);
      if(x<655||x>762||portals.some(p=>Math.abs(z-p)<10))continue;
      const key=Math.floor(z/96);if(!trees.has(key))trees.set(key,[]);trees.get(key).push([x,z,i]);
    }
    for(const group of trees.values()){
      const [g,m]=WorldArt.tree('oak',true),mesh=new T.InstancedMesh(g,m,group.length);
      const origin=group[0];mesh.position.set(origin[0],0,origin[1]);
      group.forEach(([x,z,i],j)=>{const h=5.8+1.5*Math.sin(i);dummy.position.set(x-origin[0],.12,z-origin[1]);dummy.rotation.set(0,i*2.4,0);dummy.scale.set(h*.87,h,h*.87);dummy.updateMatrix();mesh.setMatrixAt(j,dummy.matrix);mesh.setColorAt(j,new T.Color(0xf7f4dc));});
      mesh.frustumCulled=false;scene.add(mesh);
    }
    for(const {m,p,n,uv} of batches.values()){
      const g=new T.BufferGeometry();for(const [key,array,size] of [['position',p,3],['normal',n,3],['uv',uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(array,size));
      g.computeBoundingSphere();const mesh=new T.Mesh(g,m);mesh.receiveShadow=true;mesh.castShadow=m!==road&&m!==walk&&m!==white;scene.add(mesh);
    }
  }
  return {build,map,traffic,lighting,spawn:{x:spawn[0],z:spawn[1],th:Math.atan2(next[0]-spawn[0],next[1]-spawn[1])}};
})();
