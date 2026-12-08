/* Roads are bidirectional. Edge costs are travel time at the nominal speed for that road. */
window.CountyRoads=function(lines){
  const nodes=[],edges=[],segments=[],byPosition=new Map(),cells=new Map();
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function node(x,z){
    const key=Math.round(x*50)+','+Math.round(z*50);
    if(!byPosition.has(key)){byPosition.set(key,nodes.length);nodes.push({x,z,links:[]});}
    return byPosition.get(key);
  }
  function link(a,b,speed,name){
    if(a===b)return;
    const edge={a,b,speed,name,order:edges.length,length:distance(nodes[a],nodes[b])};
    edges.push(edge);nodes[a].links.push(edge);nodes[b].links.push(edge);
  }
  function projection(p,a,b){
    const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)));
    return {t,x:a.x+t*dx,z:a.z+t*dz};
  }
  // Split real intersections and weld surveyed endpoints within the width of a lane.
  for(const line of lines)for(let i=1;i<line.points.length;i++){
    const a=line.points[i-1],b=line.points[i];if(distance(a,b)<.04)continue;
    const seg={a,b,line,cuts:[{t:0,n:node(a.x,a.z)},{t:1,n:node(b.x,b.z)}]};
    const keys=[],others=new Set();
    for(let x=Math.floor((Math.min(a.x,b.x)-2)/48);x<=Math.floor((Math.max(a.x,b.x)+2)/48);x++)
      for(let z=Math.floor((Math.min(a.z,b.z)-2)/48);z<=Math.floor((Math.max(a.z,b.z)+2)/48);z++){
        const key=x+','+z;keys.push(key);for(const s of cells.get(key)||[])others.add(s);
      }
    for(const old of others){
      if(old.line===line)continue;
      const dx=b.x-a.x,dz=b.z-a.z,ex=old.b.x-old.a.x,ez=old.b.z-old.a.z,det=dx*ez-dz*ex;
      if(Math.abs(det)>1e-7){
        const ox=old.a.x-a.x,oz=old.a.z-a.z,t=(ox*ez-oz*ex)/det,u=(ox*dz-oz*dx)/det;
        if(t>=0&&t<=1&&u>=0&&u<=1){const n=node(a.x+dx*t,a.z+dz*t);seg.cuts.push({t,n});old.cuts.push({t:u,n});continue;}
      }
      for(const [from,to] of [[seg,old],[old,seg]])for(const end of [from.a,from.b]){
        if(end!==from.line.points[0]&&end!==from.line.points.at(-1))continue;
        const q=projection(end,to.a,to.b);
        if(distance(q,end)<2){const n=node(q.x,q.z);to.cuts.push({t:q.t,n});link(node(end.x,end.z),n,8,'Junction');}
      }
    }
    for(const key of keys){if(!cells.has(key))cells.set(key,[]);cells.get(key).push(seg);}
    segments.push(seg);
  }
  for(const seg of segments){
    seg.cuts.sort((a,b)=>a.t-b.t);
    for(let i=1;i<seg.cuts.length;i++)link(seg.cuts[i-1].n,seg.cuts[i].n,seg.line.speed,seg.line.name);
  }
  function indexEdges(list){
    if(!list.length)return null;
    let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
    for(const edge of list){
      const a=nodes[edge.a],b=nodes[edge.b];
      x0=Math.min(x0,a.x,b.x);x1=Math.max(x1,a.x,b.x);
      z0=Math.min(z0,a.z,b.z);z1=Math.max(z1,a.z,b.z);
    }
    const box={x0,x1,z0,z1};
    if(list.length<=12)return {...box,list};
    const axis=x1-x0>=z1-z0?'x':'z',middle=list.length>>1;
    list.sort((a,b)=>nodes[a.a][axis]+nodes[a.b][axis]-nodes[b.a][axis]-nodes[b.b][axis]);
    return {...box,left:indexEdges(list.slice(0,middle)),right:indexEdges(list.slice(middle))};
  }
  const root=indexEdges(edges.slice());
  function snap(p){
    let best,dist=Infinity;
    function bound(box){
      const dx=Math.max(0,box.x0-p.x,p.x-box.x1),dz=Math.max(0,box.z0-p.z,p.z-box.z1);
      return dx*dx+dz*dz;
    }
    function visit(box){
      if(box.list){
        for(const e of box.list){
          const q=projection(p,nodes[e.a],nodes[e.b]),d=(p.x-q.x)**2+(p.z-q.z)**2;
          if(d<dist||(d===dist&&e.order<best.e.order)){best={...q,e};dist=d;}
        }
      }else{
        const l=bound(box.left),r=bound(box.right);
        if(l<=r){if(l<=dist)visit(box.left);if(r<=dist)visit(box.right);}
        else{if(r<=dist)visit(box.right);if(l<=dist)visit(box.left);}
      }
    }
    visit(root);return best;
  }
  let destination=null,end,cost,next;
  function prepare(p){
    destination={x:p.x,z:p.z};end=snap(p);
    cost=new Float64Array(nodes.length).fill(Infinity);next=new Int32Array(nodes.length).fill(-1);
    const heap=[];
    function offer(n,time,via){
      if(time>=cost[n])return;cost[n]=time;next[n]=via;
      let i=heap.length;heap.push(null);
      while(i){const j=(i-1)>>1;if(heap[j].time<=time)break;heap[i]=heap[j];i=j;}heap[i]={n,time};
    }
    for(const n of [end.e.a,end.e.b])offer(n,distance(nodes[n],end)/end.e.speed,-1);
    while(heap.length){
      const first=heap[0],tail=heap.pop();
      if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1].time<heap[j].time)j++;if(heap[j].time>=tail.time)break;heap[i]=heap[j];i=j;}heap[i]=tail;}
      if(first.time!==cost[first.n])continue;
      for(const e of nodes[first.n].links)offer(e.a===first.n?e.b:e.a,first.time+e.length/e.speed,first.n);
    }
  }
  return function route(from,to){
    if(!root)return null;
    if(!destination||distance(to,destination)>.1)prepare(to);
    const start=snap(from),e=start.e;
    const time=n=>distance(start,nodes[n])/e.speed+cost[n];
    let n=time(e.a)<time(e.b)?e.a:e.b;
    if(!Number.isFinite(time(n)))return null;
    const points=[start];
    if(e!==end.e||distance(start,end)/e.speed>time(n))while(n!==-1){points.push(nodes[n]);n=next[n];}
    points.push(end);
    return points.filter((p,i)=>!i||distance(p,points[i-1])>.05);
  };
};
