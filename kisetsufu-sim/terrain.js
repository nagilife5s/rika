// 大陸から太平洋へ横切る模式断面。奥行きを傾けて同じ地形を立体表示する。
function createTerrain(canvas) {
  const screen = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  backdrop.width = canvas.width;
  backdrop.height = canvas.height;
  const ctx = backdrop.getContext('2d');
  ctx.scale(2, 2);
  screen.scale(2, 2);
  let tilt, ground, scale, season, stage, frame;
  let elapsed = 0;
  let previous = 0;
  const point = (x, z, y) => [450 + (x - 450) * scale + (z - .5) * 88 * tilt, ground - z * tilt * 122 - y];

  function fill(points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const p of points) ctx.lineTo(...p);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = .65;
    ctx.stroke();
  }
  function gradient(y, end, colors) {
    const g = ctx.createLinearGradient(0,y,0,end);
    colors.forEach((c,i) => g.addColorStop(i/(colors.length-1),c));
    return g;
  }
  function terrainHeight(x,z) {
    const peak = (center,width,height) => Math.max(0,1-Math.abs(x-center)/width)*height;
    const ridge = 12*Math.sin(8*z) + 8*Math.cos(14*z);
    const coast = 304 + 22*Math.sin(7*z);
    const island = 460 + 27*Math.sin(5*z);
    const noise = 4*Math.sin(.11*x+z*20) + 3*Math.cos(.21*x-z*11);
    if (x < coast) {
      const mountains = Math.max(peak(52+ridge,84,54),peak(150-ridge,95,78),peak(214+ridge,75,37));
      return Math.max(0, Math.min((coast-x)*.48,12+mountains*(.75+.25*Math.sin(z*12))+noise));
    }
    return Math.max(0,peak(island,72,53+ridge*.5)+noise-7);
  }
  function landscape() {
    const snow = !season;
    const rows = tilt ? 23 : 1;
    const vertex = (i,j) => {
      const x = i*10, z = tilt ? j/rows : 0;
      return {x,z,h:terrainHeight(x,z)};
    };
    const facet = (a,b,c) => {
      const height = (a.h+b.h+c.h)/3;
      const light = (a.h-b.h)*1.3 + (a.h-c.h)*.57;
      let color;
      if (!height) {
        const shimmer = Math.sin(a.x*1.7 + b.z*71)*2;
        color = 'hsl('+(196-a.z*9)+' 64% '+(43+14*a.z+shimmer)+'%)';
      } else if (height<6) color = '#ebd8a0';
      else if (height>53 || (snow && height>22)) color='hsl(204 32% '+Math.min(98,87+light*.6)+'%)';
      else color='hsl('+(snow?161:110+height*.48)+' '+(snow?17:35)+'% '+(53+light-height*.26)+'%)';
      fill([a,b,c].map(v=>point(v.x,v.z,v.h)),color);
    };
    for (let j=rows-1;j>=0;j--) {
      for(let i=0;i<90;i++) {
        const a=vertex(i,j), b=vertex(i+1,j), c=vertex(i,j+1), d=vertex(i+1,j+1);
        facet(a,b,c);
        facet(c,d,b);
      }
    }
    const sea = gradient(ground,ground+80,['#54c9db','#167ca6','#155279']);
    const soil = gradient(ground-50,ground+78,['#7e6044','#b38a61','#755443']);
    for(let i=0;i<90;i++){
      const a=vertex(i,0), b=vertex(i+1,0);
      const land = a.h+b.h>0;
      fill([point(a.x,0,a.h),point(b.x,0,b.h),point(b.x,0,-74),point(a.x,0,-74)],land?soil:sea);
      if(land) fill([point(a.x,0,a.h),point(b.x,0,b.h),point(b.x,0,b.h-8),point(a.x,0,a.h-8)],snow?'#eaf5ff':'#77aa4d');
    }
    if(tilt) fill([point(900,0,0),point(900,1,0),point(900,1,-74),point(900,0,-74)],'#166b92');
    for(let i=1;i<130;i++){
      const x=(i*97)%885,z=(i*37%100)/100;
      if(terrainHeight(x,z)>0 || (x<550 && x>380)) continue;
      const [u,v]=point(x,z,0);
      ctx.fillStyle='rgba(230,255,255,.62)';
      ctx.fillRect(u,v,4+i%13,1.7);
    }
    for(let i=0;i<44;i++){
      const x=i<34?10+i*8:420+(i-34)*8;
      const h=terrainHeight(x,0);
      if(h<8 || h>43) continue;
      const [u,v]=point(x,0,h);
      const size=10+(i*7%12);
      fill([[u-6,v],[u,v-size],[u+6,v]],'#245b4d');
      fill([[u,v],[u,v-size],[u+6,v]],snow?'#b4d7cf':'#3d8260');
    }
  }
  function badge(x,y,text,bg,fg='#fff',size=24) {
    ctx.font='bold '+size+'px "Hiragino Sans",sans-serif';
    const w=ctx.measureText(text).width+30;
    const h=size+21;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x-w/2,y-h/2,w,h,14);
    else ctx.rect(x-w/2,y-h/2,w,h);
    ctx.fillStyle=bg;
    ctx.fill();
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillStyle=fg;
    ctx.fillText(text,x,y+1);
  }
  function paintScene(){
    ctx.fillStyle=gradient(0,510,season?['#68bfe7','#def5fa','#fff2cf','#d9eaf0']:['#739dc5','#c5dfed','#f1f6fc','#c3d6e5']);
    ctx.fillRect(0,0,900,510);
    for(const x of [158,744]){
      const warm=(x<450)===season;
      if(stage>0){
        const air=ctx.createRadialGradient(x,220,10,x,220,224);
        const tone=warm?'255,151,67':'47,124,227';
        air.addColorStop(0,'rgba('+tone+',.65)');
        air.addColorStop(1,'rgba('+tone+',0)');
        ctx.fillStyle=air;
        ctx.fillRect(0,0,900,510);
        badge(x,32,warm?'気温が高い':'気温が低い',warm?'#a44719':'#165597');
      }

    }
    landscape();
    if(stage >= 3){
      for(const x of [158,744]){
        const warm=(x<450)===season;
        badge(x,ground-49,warm?'低':'高',warm?'#b03949':'#184b91','#fff',28);
      }
    }
    if(stage >= 2){
      badge(148,82,season?'上昇気流':'下降気流',season?'#a44719':'#195795','#fff',21);
      badge(752,82,season?'下降気流':'上昇気流',season?'#195795':'#a44719','#fff',21);
    }
    if(stage === 4){
      badge(450,82,'上空の戻りの流れ（模式）','#ffffffdf','#264762',19);
      badge(450,tilt?163:246,'地表付近の風','#ffffffdf','#164a61',19);
    }
    badge(44,ground+(tilt?76:96),'北西','#193c55','#fff',18);
    badge(856,ground+(tilt?76:96),'南東','#193c55','#fff',18);
    for(const [x,label] of [[150,'ユーラシア大陸'],[460,'日本'],[740,'太平洋']]){
      badge(point(x,0,0)[0],ground+39,label,'#ffffffed','#143853',23);
    }
  }
  function arrow(points,color,t,upper=false){
    const path=new Path2D();
    path.moveTo(...points[0]);
    path.bezierCurveTo(...points.slice(1).flat());
    screen.lineCap='round';
    const strokes = upper ? [[6,color]] : [[23,'#ffffffdf'],[16,color],[5,'#ffffffcc']];
    for(const [width,stroke] of strokes){
      screen.lineWidth=width;
      screen.strokeStyle=stroke;
      screen.setLineDash(upper ? [8,12] : width===5?[10,27]:[]);
      screen.lineDashOffset=-t*.065;
      screen.stroke(path);
    }
    screen.setLineDash([]);
    const [x,y]=points[3];
    screen.save();
    screen.translate(x,y);
    screen.rotate(Math.atan2(y-points[2][1],x-points[2][0]));
    screen.beginPath();
    const tip = upper ? 9 : 19;
    screen.moveTo(tip+5,0);
    screen.lineTo(-5,-tip);
    screen.lineTo(-5,tip);
    screen.closePath();
    screen.lineWidth=3;
    screen.strokeStyle='white';
    screen.stroke();
    screen.fillStyle=color;
    screen.fill();
    screen.restore();
  }
  function draw(){
    screen.drawImage(backdrop,0,0,900,510);
    if(stage < 2) return;
    const base=tilt?211:295;
    const top=116;
    if(stage === 4){
      const lower=[[145,base],[305,base+8],[595,base+8],[755,base]];
      const upper=[[145,top],[305,top-8],[595,top-8],[755,top]];
      arrow(season?[...lower].reverse():lower,'#0b586a',elapsed);
      arrow(season?upper:[...upper].reverse(),'#49647e',elapsed,true);
    }
    for(const x of [122,778]){
      const rising=(x<450)===season;
      const path=[[x,base-13],[x-17,base-45],[x-17,top+64],[x,top+35]];
      arrow(rising?path:[...path].reverse(),rising?'#b9511e':'#205baa',elapsed);
    }
  }
  function tick(time){
    if(previous) elapsed+=Math.min(time-previous,60);
    previous=time;
    draw();
    frame=requestAnimationFrame(tick);
  }
  return (mode,isSummer,step,playing)=>{
    cancelAnimationFrame(frame);
    previous=0;
    if(mode==='map') return;
    tilt=mode==='model'?1:0;
    ground=tilt?407:380;
    scale=tilt ? .85 : 1;
    season=isSummer;
    stage=step;
    paintScene();
    draw();
    if(playing && step>=2) frame=requestAnimationFrame(tick);
  };
}
