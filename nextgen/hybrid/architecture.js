/* CC0 Kenney geometry, normalized to the building footprints used by the driving map. */
window.CityArchitecture=(()=>{
  const geometries=new Map(),lots=new Map(),batches=[],night={value:0};
  const material=new THREE.MeshLambertMaterial({vertexColors:true});
  material.onBeforeCompile=shader=>{
    shader.uniforms.cityNight=night;
    shader.fragmentShader='uniform float cityNight;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',
      'float glazing=smoothstep(.04,.19,vColor.b-vColor.r);gl_FragColor.rgb+=cityNight*glazing*vec3(.22,.18,.12);\n#include <tonemapping_fragment>');
  };
  // Sample in metres so a tall building gains floors instead of stretching its windows.
  const streets=material.clone();
  const masonry=new THREE.TextureLoader().load(window.foundryPhotos?.['upper-bays']||'./assets/foundry/upper-bays.jpg');
  masonry.encoding=THREE.sRGBEncoding;masonry.wrapS=masonry.wrapT=THREE.RepeatWrapping;masonry.anisotropy=4;
  streets.onBeforeCompile=shader=>{
    material.onBeforeCompile(shader);
    shader.uniforms.masonry={value:masonry};
    shader.uniforms.bond={value:WorldArt.texture('masonry-brick.jpg')};
    shader.uniforms.curtain={value:WorldArt.texture('glass-day.jpg')};
    shader.vertexShader='varying vec3 streetPos; varying vec3 wallNormal; varying float streetTower;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nstreetPos=(instanceMatrix*vec4(position,1.)).xyz;wallNormal=mat3(instanceMatrix)*normal;streetTower=step(38.,length(instanceMatrix[1].xyz));');
    shader.fragmentShader='uniform sampler2D masonry,curtain,bond; varying vec3 streetPos,wallNormal; varying float streetTower;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 wall=normalize(wallNormal);
      float u=abs(wall.x)>abs(wall.z)?streetPos.z:streetPos.x;
      vec2 meters=vec2(u,streetPos.y);
      vec3 brick=texture2D(masonry,meters/vec2(5.8,3.45)).rgb;
      vec2 bay=fract(meters/vec2(5.8,3.45));
      float pier=max(1.-smoothstep(.05,.12,min(bay.x,1.-bay.x)),1.-smoothstep(.08,.18,bay.y));
      brick=mix(brick,texture2D(bond,meters/3.).rgb,pier);
      vec3 glass=texture2D(curtain,meters/vec2(15.,12.)).rgb;
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(brick,glass,streetTower)*vec3(.86,.89,.90),.88*(1.-smoothstep(.28,.76,abs(wall.y))));`);
  };
  const houses=Object.keys(RedlineCityModels).filter(s=>s.startsWith('building-type-'));
  const offices=Object.keys(RedlineCityModels).filter(s=>/^building-[a-n]$/.test(s));
  const towers=Object.keys(RedlineCityModels).filter(s=>s.startsWith('building-skyscraper'));
  function array(data,Type){return new Type(RedlineHybrid.decodeBytes(data).buffer);}
  function geometry(id){
    if(geometries.has(id))return geometries.get(id);
    const [p,n,c,i]=RedlineCityModels[id],g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(Float32Array.from(array(p,Int16Array),v=>v/30000),3));
    g.setAttribute('normal',new THREE.BufferAttribute(array(n,Int8Array),3,true));
    const linear=Float32Array.from(array(c,Uint8Array),v=>v<=10?v/3294.6:((v/255+.055)/1.055)**2.4);
    g.setAttribute('color',new THREE.BufferAttribute(linear,3));g.setIndex(new THREE.BufferAttribute(array(i,Uint16Array),1));
    g.computeBoundingSphere();geometries.set(id,g);return g;
  }
  function place(x,z,w,d,h,suburb){
    const key=Math.abs(Math.imul(Math.round(x*10),31)^Math.imul(Math.round(z*10),139));
    const family=suburb?houses:(h>39?towers:offices),id=family[key%family.length];
    const yaw=(key%4)*Math.PI/2,swap=key%2===1;
    const o=new THREE.Object3D();o.position.set(x,.35,z);o.rotation.y=yaw;o.scale.set(swap?d:w,h,swap?w:d);o.updateMatrix();
    if(!lots.has(id))lots.set(id,[]);lots.get(id).push({x,z,m:o.matrix});
  }
  function finish(scene){
    for(const [id,list] of lots){
      const mesh=new THREE.InstancedMesh(geometry(id),id.startsWith('building-type-')?material:streets,list.length);mesh.count=0;mesh.frustumCulled=false;
      mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);
      let far=null;
      if(!id.startsWith('building-type-')){
        far=new THREE.InstancedMesh(geometry(id.startsWith('building-skyscraper')?'low-detail-building-f':'low-detail-building-a'),material,list.length);
        far.count=0;far.frustumCulled=false;scene.add(far);
      }
      batches.push({mesh,far,list});
    }
    lots.clear();
  }
  function update(x,z,r,facing){
    for(const {mesh,far,list} of batches){
      mesh.count=0;if(far)far.count=0;
      for(const lot of list){const dist=(lot.x-x)**2+(lot.z-z)**2;
        if((lot.x-x)*facing.x+(lot.z-z)*facing.z < -185)continue;
        const m=dist<r*r?mesh:dist<1150**2?far:null;if(m)m.setMatrixAt(m.count++,lot.m);}
      for(const m of [mesh,far])if(m){m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;}
    }
  }
  function prefab(k,id){
    const [w,,d]=k.parts[0].scl;const h=k.hgt;
    k.parts=[{geo:geometry(id),mat:material,scl:[w,h,d],off:[0,0,0],mesh:null,cap:0}];
  }
  return {place,finish,update,prefab,setNight:on=>night.value=on?1:0};
})();
