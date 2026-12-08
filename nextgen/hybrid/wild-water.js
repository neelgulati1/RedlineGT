window.WildWater=(()=>{
  const T=THREE,fx=Meridian.compact(-1010),fz=Meridian.compact(1648);
  const clamp=n=>Math.max(0,Math.min(1,n));
  const smooth=n=>{const t=clamp(n);return t*t*(3-2*t);};
  const river=z=>90+33*Math.sin((z-1050)/70)+12*Math.sin((z-1070)/32);
  const bed=z=>13-(z-1030)*.006;
  function terrain(x,z,h){
    const dx=x-fx,dz=z-fz;
    if(Math.abs(dx)<115&&Math.abs(dz)<130){
      const blend=smooth((112-Math.abs(dx))/45)*smooth((128-Math.abs(dz))/48);
      const lip=32*smooth((dz-5)/9);
      const banks=13*smooth((Math.abs(dx)-23)/43);
      h+=(52+lip+banks-h)*blend;
    }
    if(z>960&&z<1530){
      const offset=Math.abs(x-river(z)),weight=smooth((175-offset)/66)*smooth((z-960)/68)*smooth((1530-z)/62);
      const slope=43*smooth((offset-11)/102);
      h+=(bed(z)-1.1+slope-h)*weight;
    }
    return h;
  }
  function wet(x,z){return ((x-fx)/26)**2+((z-(fz-9))/19)**2<1||(z>1032&&z<1465&&Math.abs(x-river(z))<8);}
  function reserve(x,z){return Math.abs(x-fx)<28&&z>fz-63&&z<fz+34||z>1022&&z<1475&&Math.abs(x-river(z))<16;}
  let clock,foam;
  function build(scene,ripple){
    const water=new T.MeshStandardMaterial({color:0x166666,bumpMap:ripple,bumpScale:.5,roughness:.28,metalness:.22,side:T.DoubleSide});
    const pool=new T.Mesh(new T.CircleGeometry(1,60),water);pool.geometry.rotateX(-Math.PI/2);pool.scale.set(27,1,20);pool.position.set(fx,52.9,fz-9);scene.add(pool);
    const headwater=new T.Mesh(new T.CircleGeometry(1,48),water);headwater.geometry.rotateX(-Math.PI/2);headwater.scale.set(21,1,32);headwater.position.set(fx,84.25,fz+42);scene.add(headwater);
    const pos=[],ix=[];
    for(let i=0;i<=90;i++){const z=1030+i*4.8,w=9+Math.sin(i*.17)*1.3;pos.push(river(z)-w,bed(z),z,river(z)+w,bed(z),z);if(i){const j=i*2;ix.push(j-2,j,j-1,j-1,j,j+1);}}
    const rg=new T.BufferGeometry();rg.setAttribute('position',new T.Float32BufferAttribute(pos,3));rg.setIndex(ix);rg.computeVertexNormals();scene.add(new T.Mesh(rg,water));
    const sheet=new T.PlaneGeometry(35,32,40,18),v=sheet.attributes.position,uv=sheet.attributes.uv;
    for(let i=0;i<v.count;i++){
      const x=v.getX(i),t=uv.getY(i);
      v.setXYZ(i,fx+x,52.5+t*32+(1-t)*Math.sin(x*.6)*.55,fz+14-15*Math.sqrt(1-t)+Math.cos(x*.7)*.45);
    }
    sheet.computeVertexNormals();clock={value:0};
    const falls=new T.ShaderMaterial({uniforms:{time:clock},side:T.DoubleSide,transparent:true,depthWrite:false,
      vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec2 p;uniform float time;
        float hash(vec2 p){return fract(sin(dot(p,vec2(73.7,117.3)))*43758.54);}
        float noise(vec2 p){vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);}
        void main(){
          float broad=noise(vec2(p.x*13.,p.y*2.+time*.6));
          float streak=noise(vec2(p.x*110.+broad*1.7,p.y*7.+time*2.8));
          float stream=smoothstep(.11,.3,abs(p.x-.61)+.16*broad);
          float edge=smoothstep(.01,.09,min(p.x,1.-p.x)-.035*broad);
          float mist=pow(1.-p.y,3.);
          vec3 col=mix(vec3(.26,.53,.55),vec3(.90,.95,.94),.15+.72*streak+.11*mist);
          gl_FragColor=vec4(col,edge*stream*(.40+.50*streak));}`});
    scene.add(new T.Mesh(sheet,falls));
    const spray=new T.BufferGeometry(),drops=[];for(let i=0;i<125;i++){const a=i*2.39996,r=Math.sqrt((i+.5)/125);drops.push(Math.sin(a)*r*20,1+3*(1-r),Math.cos(a)*r*6);}
    spray.setAttribute('position',new T.Float32BufferAttribute(drops,3));
    const canvas=document.createElement('canvas');canvas.width=canvas.height=32;const c=canvas.getContext('2d'),g=c.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'rgba(244,255,255,.85)');g.addColorStop(1,'rgba(245,255,255,0)');c.fillStyle=g;c.fillRect(0,0,32,32);
    foam=new T.Points(spray,new T.PointsMaterial({size:4.3,map:new T.CanvasTexture(canvas),transparent:true,opacity:.55,depthWrite:false}));foam.position.set(fx,52.9,fz-2);scene.add(foam);
    // Rock shelves frame the lip and conceal the seam between the cliff and the falling sheet.
    const rocks=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshStandardMaterial({color:0x837c6a,map:WorldArt.texture('falls-cliff.jpg'),roughness:.96,flatShading:true}),35),o=new T.Object3D();
    for(let i=0;i<35;i++){const side=i%2?1:-1;const j=i>>1;
      if(i<16){o.position.set(fx+side*(16+j*3.4),61+j*1.8,fz+10+j*1.1);o.scale.set(7+j*.65,17+j*.6,7+j*.72);}
      else if(i===16){o.position.set(fx+4,67,fz+11);o.scale.set(6.4,16,4);}
      else {const a=i*2.40;o.position.set(fx+Math.cos(a)*25,52.7,fz-8+Math.sin(a)*17);o.scale.set(1.4+i%3,1+i%2,2.6);}
      o.rotation.set(.16*Math.sin(i),i*1.73,side*.22);o.updateMatrix();rocks.setMatrixAt(i,o.matrix);}
    rocks.castShadow=rocks.receiveShadow=true;scene.add(rocks);
  }
  function tick(t){if(clock){clock.value=t;foam.material.opacity=.52+.08*Math.sin(t*2.5);}}
  function map(ctx){ctx.save();ctx.fillStyle='#57a8b4';ctx.strokeStyle='#57a8b4';ctx.lineWidth=16;ctx.beginPath();for(let z=1030;z<=1462;z+=8){if(z===1030)ctx.moveTo(river(z),z);else ctx.lineTo(river(z),z);}ctx.stroke();ctx.beginPath();ctx.ellipse(fx,fz-9,27,20,0,0,Math.PI*2);ctx.fill();ctx.restore();}
  return {terrain,map,wet,reserve,build,tick,overlook:{x:fx,z:fz-52,th:0},valley:{x:river(1240)+38,z:1240,th:-2.55}};
})();
