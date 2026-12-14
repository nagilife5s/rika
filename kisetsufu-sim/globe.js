// Coordinates are in the local Mercator tile plane. North points toward -Z.
function createRelief(panel) {
  const canvas = panel.querySelector('canvas');
  const context = canvas.getContext('webgl2', {alpha:true, antialias:true});
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-8,8,5,-5,.1,80);
  const vector = THREE.Vector3;
  let yaw = -.42, pitch = .66;
  let visible = false, running = false, frame, last = 0, time = 0;
  const textureLoader = new THREE.TextureLoader();
  function load(url) {
    const texture = textureLoader.load(url, () => requestAnimationFrame(draw));
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return texture;
  }
  const textures = [load(relief.winter),load(relief.summer)];
  textures.forEach(t => t.colorSpace = THREE.SRGBColorSpace);
  const geometry = new THREE.PlaneGeometry(10,8,320,256);
  geometry.rotateX(-Math.PI/2);
  const surface = new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({
    map:textures[1],roughness:.9,metalness:0
  }));
  scene.add(surface);
  const height = new Image();
  height.onload = () => {
    const buffer = document.createElement('canvas');
    buffer.width=321;
    buffer.height=257;
    const ctx=buffer.getContext('2d');
    ctx.drawImage(height,0,0);
    const pixels=ctx.getImageData(0,0,321,257).data;
    const vertices=geometry.attributes.position;
    for(let i=0;i<vertices.count;i++) vertices.setY(i,pixels[4*i]*.0034);
    vertices.needsUpdate=true;
    geometry.computeVertexNormals();
    // Continue the outer ridges down to the cut faces of the model.
    for(const [start,stride,count] of [[0,1,321],[256*321,1,321],[0,321,257],[320,321,257]]){
      const points=[],indices=[];
      for(let i=0;i<count;i++){
        const v=new vector().fromBufferAttribute(vertices,start+i*stride);
        points.push(v.x,v.y,v.z,v.x,-.04,v.z);
        const n=i*2;
        if(i) indices.push(n-2,n-1,n,n,n-1,n+1);
      }
      const wall=new THREE.BufferGeometry();
      wall.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
      wall.setIndex(indices);
      scene.add(new THREE.Mesh(wall,new THREE.MeshBasicMaterial({color:0x686f55,side:THREE.DoubleSide})));
    }
    draw();
  };
  height.src=relief.height;
  const base=new THREE.Mesh(new THREE.BoxGeometry(10,.32,8),new THREE.MeshStandardMaterial({color:0x245477}));
  base.position.y=-.165;
  scene.add(base,new THREE.HemisphereLight(0xf8fbff,0xa1b1c3,1.75));
  const sun=new THREE.DirectionalLight(0xfff4db,2.05);
  sun.position.set(-5,8,3);
  scene.add(sun);
  const wind=new THREE.Group();
  const vertical=new THREE.Group();
  wind.add(vertical);
  scene.add(wind);
  const tracks=[];
  function stream(start,end,color,thickness,parent=wind) {
    const axis=end.clone().sub(start);
    const length=axis.length();
    const group=new THREE.Group();
    group.position.copy(start);
    group.quaternion.setFromUnitVectors(new vector(0,1,0),axis.normalize());
    const material=new THREE.MeshBasicMaterial({color});
    const shaft=new THREE.Mesh(new THREE.CylinderGeometry(thickness,thickness,length-.4,16),material);
    shaft.position.y=(length-.4)/2;
    const tip=new THREE.Mesh(new THREE.ConeGeometry(thickness*2.45,.5,24),material);
    tip.position.y=length-.25;
    group.add(shaft,tip);
    const dots=[];
    for(let i=0;i<Math.ceil(length/.72);i++){
      const dot=new THREE.Mesh(new THREE.CylinderGeometry(thickness*1.04,thickness*1.04,.14,12),new THREE.MeshBasicMaterial({color:0xffffff}));
      group.add(dot);
      dots.push(dot);
    }
    parent.add(group);
    tracks.push({dots,length:length-.55});
  }
  // Winter direction. Rotating the flow around the vertical axis reverses both motions.
  for(const delta of [-1,0,1]) {
    stream(new vector(-2.1+delta*.68,1.13,-2.1-delta*.68),new vector(2.1+delta*.68,1.13,2.1-delta*.68),0x00dad4,.078);
  }
  stream(new vector(-3.45,2.55,-2.3),new vector(-3.45,.78,-2.3),0x1560c3,.1,vertical);
  stream(new vector(3.45,.48,2.3),new vector(3.45,2.55,2.3),0xf35d27,.1,vertical);
  const labels = ['大陸','日本','太平洋','北'].map((name,i)=>{
    const el=document.createElement('div');
    el.className='place';
    el.innerHTML='<b>'+name+'</b><span></span><strong></strong>';
    panel.append(el);
    return {el,point:[new vector(-3.8,.4,-.85),new vector(.73,.48,1.24),new vector(3.85,.1,1),new vector(0,0,-4)][i]};
  });
  const currentLabels = [-1,1].map(sign => {
    const el = document.createElement('div');
    el.className = 'place current';
    panel.append(el);
    const point = new vector(sign*3.45,2.55,sign*2.3);
    return {el,point,sign};
  });
  function draw(){
    if(!visible || !panel.clientWidth) return;
    const w=panel.clientWidth,h=panel.clientHeight;
    const sin=Math.abs(Math.sin(yaw)),cos=Math.abs(Math.cos(yaw));
    const projectedHeight=(8*cos+10*sin)*Math.sin(pitch)+2.8*Math.cos(pitch);
    const half=Math.max(projectedHeight*.54,(10*cos+8*sin)*.55*h/w);
    camera.top=half;
    camera.bottom=-half;
    camera.right=half*w/h;
    camera.left=-camera.right;
    const target=new vector(0,.95*Math.cos(pitch),0);
    camera.position.setFromSphericalCoords(24,Math.PI/2-pitch,yaw).add(target);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    vertical.visible = wind.visible;
    for(const arrow of vertical.children) arrow.visible = pitch < 1.43;
    renderer.render(scene,camera);
    const placed=[];
    // Keep the vertical currents visible from either side of the terrain.
    if(wind.visible){
      for (const sign of [-1,1]){
        const top=new vector(sign*3.45,2.55,sign*2.3).project(camera);
        const bottom=new vector(sign*3.45,.48,sign*2.3).project(camera);
        placed.push({x:(1+top.x)*w/2,y:(2-top.y-bottom.y)*h/4,
          dx:.26*h/half,dy:Math.abs(top.y-bottom.y)*h/4+3});
      }
    }
    for(const {el,point} of [...currentLabels,...labels]){
      if(el.hidden) continue;
      const p=point.clone().project(camera);
      const dx=el.offsetWidth/2+3,dy=el.offsetHeight/2+3;
      let x=THREE.MathUtils.clamp((1+p.x)*w/2,dx,w-dx);
      let y=THREE.MathUtils.clamp((1-p.y)*h/2,dy,h-dy);
      const collides = (px,py) => placed.some(box =>
        Math.abs(box.x-px)<dx+box.dx && Math.abs(box.y-py)<dy+box.dy);
      for(const prev of placed){
        if(Math.abs(prev.x-x)<dx+prev.dx && Math.abs(prev.y-y)<dy+prev.dy){
          const options=[prev.y+prev.dy+dy,prev.y-prev.dy-dy];
          const free=options.filter(v=>v>=dy && v<=h-dy && !collides(x,v));
          if(free.length) y=free.sort((a,b)=>Math.abs(a-y)-Math.abs(b-y))[0];
        }
      }
      if(collides(x,y)){
        for(const prev of placed){
          const free=[prev.x+prev.dx+dx,prev.x-prev.dx-dx].find(v=>v>=dx && v<=w-dx && !collides(v,y));
          if(free!==undefined){x=free;break;}
        }
      }
      placed.push({x,y,dx,dy});
      el.style.left=x+'px';
      el.style.top=y+'px';
    }
  }
  function animate(now){
    if(last) time+=Math.min(80,now-last)/1000;
    last=now;
    for(const {dots,length} of tracks) dots.forEach((dot,i)=>{
      dot.position.y=(time*1.15+i*length/dots.length)%length;
    });
    draw();
    if(running) frame=requestAnimationFrame(animate);
  }
  new ResizeObserver(()=>{
    if(!panel.clientWidth) return;
    renderer.setSize(panel.clientWidth,panel.clientHeight,false);
    draw();
  }).observe(panel);
  function turn(x,y){
    yaw-=x;
    pitch=THREE.MathUtils.clamp(pitch+y,.18,1.56);
    draw();
  }
  let drag;
  canvas.onpointerdown=e=>{
    if(drag) return;
    canvas.setPointerCapture(e.pointerId);
    drag=e;
  };
  canvas.onlostpointercapture=e=>{if(drag?.pointerId===e.pointerId) drag=null;};
  canvas.onpointermove=e=>{
    if(drag?.pointerId!==e.pointerId) return;
    turn((e.clientX-drag.clientX)*5/canvas.clientWidth,(e.clientY-drag.clientY)*2/canvas.clientHeight);
    drag=e;
  };
  canvas.onkeydown=e=>{
    const arrows={ArrowLeft:[-.18,0],ArrowRight:[.18,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]};
    if(arrows[e.key]){e.preventDefault();turn(...arrows[e.key]);}
  };
  function reset(){
    yaw=-.42;
    pitch=.66;
    draw();
  }
  document.getElementById('home').onclick=reset;
  document.getElementById('overhead').onclick=()=>{yaw=0;pitch=1.56;draw();};
  document.getElementById('reverse').onclick=()=>{yaw+=Math.PI;draw();};
  return {reset,update(mode,summer,step,playing){
    cancelAnimationFrame(frame);
    visible=mode==='model';
    running=visible && playing && step>=2;
    if(!visible) return;
    surface.material.map=textures[Number(summer)];
    wind.rotation.y=summer?Math.PI:0;
    wind.visible=step>=2;
    for(const child of wind.children) child.visible = child === vertical || step===4;
    for(const {el,sign} of currentLabels){
      const rising=(sign<0)===summer;
      el.hidden=step<2;
      el.textContent=rising?'上昇気流':'下降気流';
      el.classList.toggle('warm',rising);
    }
    for(const i of [0,2]){
      const el=labels[i].el;
      const warm=(i===0)===summer;
      el.classList.toggle('warm',warm);
      el.querySelector('span').textContent=step>=1?(warm?'気温が高い':'気温が低い'):'';
      el.querySelector('strong').textContent=step>=3?(warm?'気圧が低い':'気圧が高い'):'';
    }
    last=0;
    animate(performance.now());
  }};
}
