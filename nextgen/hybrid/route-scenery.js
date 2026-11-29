/* Roadside scenery planted in runs so the landscape changes over the length of each drive. */
window.RouteScenery=(()=>{
  const T=THREE;
  function palms(){
    const p=[],c=[],idx=[];
    for(let frond=0;frond<11;frond++){
      const a=frond*2.39996,dx=Math.cos(a),dz=Math.sin(a),rise=1.1+frond%3*.45;
      for(let j=0;j<18;j++){
        const t=(j+.2)/18,r=t*4.6,y=6.8+rise*Math.sin(t*Math.PI)-1.9*t*t;
        const length=.15+1.05*Math.sin(Math.PI*t);
        for(const side of [-1,1]){
          const i=p.length/3;
          p.push(dx*r,y,dz*r,dx*(r+.65*t)-side*dz*length,y-.3-.4*t,dz*(r+.65*t)+side*dx*length,dx*(r+.50),y-.08,dz*(r+.50));
          for(let k=0;k<3;k++)c.push(.09+.03*t,.24+.10*t,.052);
          idx.push(i,i+1,i+2);
        }
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(idx);g.computeVertexNormals();return g;
  }
  function build(scene,ground,obstacles,blocked){
    const o=new T.Object3D(),batch=new Map(),mat=c=>new T.MeshLambertMaterial({color:c});
    const bark=new T.CylinderGeometry(.20,.36,7,8);bark.translate(0,3.5,0);
    const leaves=palms(),green=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),trunk=mat(0x846c4f);
    const rocky=new T.MeshStandardMaterial({map:WorldArt.texture('falls-cliff.jpg'),color:0xac6850,roughness:.95});
    const shelf=new T.CylinderGeometry(.95,1,1,10,1),pillar=new T.CylinderGeometry(.74,1,1,8,1);
    const granite=new T.MeshLambertMaterial({map:WorldArt.texture('falls-cliff.jpg'),color:0x898b91});
    const snow=mat(0xe7edf2),peak=new T.ConeGeometry(1,1,6);
    const orchard=WorldArt.tree('oak'),fruit=new T.IcosahedronGeometry(.22,0),orange=mat(0xe48924);
    function stamp(id,geo,m,x,y,z,w,h,d,angle=0){
      if(!batch.has(id))batch.set(id,{geo,m,items:[]});
      o.position.set(x,y,z);o.rotation.set(0,angle,0);o.scale.set(w,h,d);o.updateMatrix();batch.get(id).items.push(o.matrix.clone());
    }
    function solid(x,y,z,r,h){obstacles.push({x0:x-r,x1:x+r,z0:z-r,z1:z+r,top:y+h});}
    for(let i=0;i<55;i++){
      const z=-420+i*22,x=617+27*Math.sin(z*.003)+12*Math.cos(i*1.2),h=.92+.17*Math.sin(i);if(blocked(x,z,16))continue;
      const y=ground(x,z);stamp('palm bark',bark,trunk,x,y,z,h,h,h);stamp('fronds',leaves,green,x,y,z,h,h,h,i*1.31);solid(x,y,z,.4,7*h);
    }
    for(let row=0;row<7;row++)for(let i=0;i<22;i++){
      const x=210+row*9,z=1190+i*10;if(blocked(x,z,14))continue;
      const y=ground(x,z);stamp('orchard',orchard[0],orchard[1],x,y,z,5,4.9,5,i*1.73);
      solid(x,y,z,.4,4.9);
      for(let j=0;j<7;j++){const a=j*2.4+i;stamp('fruit',fruit,orange,x+1.65*Math.sin(a),y+2.6+.55*Math.cos(j),z+1.65*Math.cos(a),1,1,1);}
    }
    for(let i=0;i<42;i++){
      const x=-1560+Math.sin(i*2.4)*153,z=-1210+i*17;if(blocked(x,z,38))continue;
      const y=ground(x,z),r=4.5+i%6,h=11+(i%8)*2.3;
      stamp('sandstone base',pillar,rocky,x,y+h*.32,z,r,h*.74,r*.9,i);
      stamp('sandstone cap',shelf,rocky,x+.5,y+h*.76,z,r*1.14,h*.26,r,i);solid(x,y,z,r*.78,h);
    }
    for(let i=0;i<25;i++){
      const x=-690+Math.sin(i*2.4)*320,z=-2120+Math.cos(i*2.4)*95;
      const y=ground(x,z),r=24+i%5*7,h=44+i%6*9;if(blocked(x,z,r+14))continue;
      stamp('alpine spires',peak,granite,x,y+h*.39,z,r,h,r*.77,i);
      stamp('snow cornices',peak,snow,x,y+h*.695,z,r*.40,h*.40,r*.77*.40,i);solid(x,y,z,r*.6,h*.9);
    }
    for(const {geo,m,items} of batch.values()){
      const mesh=new T.InstancedMesh(geo,m,items.length);items.forEach((mt,i)=>mesh.setMatrixAt(i,mt));
      mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;scene.add(mesh);
      // r128 lacks per-instance frustum bounds. Cull the whole localized stand by its footprint.
      const bounds=new T.Box3();
      for(const mt of items)bounds.expandByPoint(new T.Vector3().setFromMatrixPosition(mt));
      const sphere=bounds.getBoundingSphere(new T.Sphere());sphere.radius+=130;mesh.geometry=geo.clone();mesh.geometry.boundingSphere=sphere;mesh.frustumCulled=true;
    }
  }
  return {build};
})();
