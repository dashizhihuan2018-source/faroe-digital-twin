'use strict';
// Equal-angle panoramas. Presets contain yaw, pitch, bank and horizontal angle of view.
function projector(canvas){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:true});
 let last;
 if(gl){
  const prog=gl.createProgram();
  function compile(type,src){
   const obj=gl.createShader(type);gl.shaderSource(obj,src);gl.compileShader(obj);
   if(!gl.getShaderParameter(obj,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(obj));
   gl.attachShader(prog,obj);
  }
  compile(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 uv;void main(){uv=p;gl_Position=vec4(p,0.,1.);}');
  compile(gl.FRAGMENT_SHADER,`precision highp float;
   varying vec2 uv;uniform vec4 a;uniform float ratio;uniform float size;uniform sampler2D world;
   void main(){
    vec2 p=uv*vec2(1.,ratio)*a.w;
    float x=dot(p,vec2(cos(a.z),sin(a.z)));
    float y=dot(p,vec2(-sin(a.z),cos(a.z)));
    vec2 yz=vec2(cos(a.y)-y*sin(a.y),sin(a.y)+y*cos(a.y));
    float u=fract(.5+(atan(x,yz.x)+a.x)/6.28318530718);
    float v=.5-atan(yz.y,length(vec2(x,yz.x)))/3.14159265359;
    gl_FragColor=texture2D(world,vec2((u*size+1.)/(size+2.),v));
   }`);
  gl.linkProgram(prog);gl.useProgram(prog);
  const vert=gl.getAttribLocation(prog,'p'),loc=k=>gl.getUniformLocation(prog,k),a=loc('a'),size=loc('size'),ratio=loc('ratio');
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(vert);gl.vertexAttribPointer(vert,2,gl.FLOAT,false,0,0);
  const t=gl.TEXTURE_2D;gl.bindTexture(t,gl.createTexture());
  for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(t,k,gl.CLAMP_TO_EDGE);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(t,k,gl.LINEAR);
  canvas.dataset.engine='webgl';
  return (img,[y,p,r,f])=>{
   if(last!==img){
    const c=document.createElement('canvas'),w=img.naturalWidth,h=img.naturalHeight;
    c.width=w+2;c.height=h;const g=c.getContext('2d');g.drawImage(img,1,0);
    g.drawImage(img,w-1,0,1,h,0,0,1,h);g.drawImage(img,0,0,1,h,w+1,0,1,h);
    gl.texImage2D(t,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,c);gl.uniform1f(size,w);last=img;
   }
   const u=Math.PI/180;gl.viewport(0,0,canvas.width,canvas.height);
   gl.uniform4f(a,y*u,p*u,r*u,Math.tan(f*u/2));gl.uniform1f(ratio,canvas.height/canvas.width);gl.drawArrays(gl.TRIANGLES,0,3);
  }
 }
 const ctx=canvas.getContext('2d',{alpha:false});let pixels;
 canvas.dataset.engine='cpu';
 return (img,values)=>{
  const W=img.naturalWidth,H=img.naturalHeight,w=canvas.width,h=canvas.height;
  if(last!==img){
   const buf=document.createElement('canvas');buf.width=W;buf.height=H;
   const g=buf.getContext('2d');g.drawImage(img,0,0);pixels=g.getImageData(0,0,W,H).data;last=img;
  }
  const [a,b,c,d]=values.map(n=>n*Math.PI/180),step=Math.tan(d/2)*2/w,cs=Math.cos(c),sn=Math.sin(c),cp=Math.cos(b),sp=Math.sin(b);
  const out=ctx.createImageData(w,h),dst=out.data;
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
   const x=(i+.5-w/2)*step,y=(h/2-j-.5)*step,u=x*cs+y*sn,v=y*cs-x*sn,t=cp-v*sp;
   const fx=((.5+(a+Math.atan2(u,t))/(2*Math.PI))%1+1)%1*W-.5,fy=Math.max(0,Math.min(H-1,(.5-Math.atan2(sp+v*cp,Math.sqrt(u*u+t*t))/Math.PI)*H-.5));
   const ix=Math.floor(fx),iy=Math.floor(fy),dx=fx-ix,dy=fy-iy;
   let l=4*(iy*W+(ix+W)%W),r=4*(iy*W+(ix+1)%W),m=iy<H-1?4*W:0;
   for(let s=0;s<3;s++,l++,r++)dst[k+s]=(pixels[l]*(1-dx)+pixels[r]*dx)*(1-dy)+(pixels[l+m]*(1-dx)+pixels[r+m]*dx)*dy;
   dst[k+3]=255;
  }
  ctx.putImageData(out,0,0);
 }
}
