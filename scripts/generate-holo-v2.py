#!/usr/bin/env python3
"""Offline periodic globe v2 renderer; no runtime Canvas or user data."""
import argparse
import math
import base64
import zlib
import hashlib
import os
import shutil
import subprocess
from pathlib import Path
import cv2
import numpy as np

W = H = 480
FPS, FRAMES = 24, 240
CX, CY, R = 240, 201, 158
TAU = math.tau
# Natural Earth low-resolution public-domain land geometry, sampled at 1.5 degrees.
# Embedded compressed bit mask keeps rendering offline and reproducible.
LAND_MASK = np.unpackbits(np.frombuffer(zlib.decompress(base64.b64decode("eNrVlr1vHEUUwN/cXrwHHLeRKHAki7WgcBuUhsLKXJU+XSRQPqqkR0JQcLNJJFrTU5A/IXQ05NZRpNA5/4HXpDBVWAdB9uRlh/l4M/PmdjlRITGSfbv3uzfz3pv3JeSmJeT5BppA9s+wAsjx8aAHWwBI7WM5AtEXHVvaAKvTNVoDMPvUAczFwM6IS4BkgGqlr0QquNVpCm/BTGxL6AsXBsMM2G/6057cEqVxLcz/rYX6QSu8zm59hp8skx2eHyBs+ydRMGeFX1v+aar+xhPYJRAY/P/W7kZab4Ks3ESTzTTcFoz6tNkoO6TV3Gs1JBtOawY8cHmD7O0QEawb2Hnsn4aojxcmy74VQbZH0wYmgb6IjlJZT/UU9iWtnGd5S6l9SdFnCaago1Zpt1/qUhCpTYy8/Tc0G6Q8yNJzuTWYqwqGsjFt7EfqaNOnQiYFWlSPKG0pVQ9VpJWhUj4svB4ha6WjL+118DNyLQnaJ2Rtv81OikFqI5Gd0NtEyr0y1wnNsAIRVSeTiBaEjibJ5SCbr9Hax4E9z9ES61P6a0Q7a29lY/VR/iDaGUu5obP9pzfHES0tNYE13S9pBOd2Y4YXt7MoILLXUePu/UUc+Z4ap9z7YI1qmYvOZT+na1RrIQ7Q7O24smTmS6zpGn1C6acSAn0bPiT5p7R5+LtvayXswEdR3WRF4bpVs6voXmRuWoDvdMpa4AWVzQM9LQ2dk41bCLSGBZNAaNaOJ+7coxaEqk+E8imUjh50IO53c5pEs6nf+XvJxEvaA+EqPAYnq6iaQWgCLnzIS8lNC6VbS+sa4ytRrbXXdwnt5BHt6mq9I1W5xc7eqoPj7vu+XM19VMtlj+ILV9mLE8EhDfUaIxPvWMr7JO/RvqzzFF74yu2Lk3Azh/xmp0dzuJOjRdfGoSog5fAet2NYNx0Raktm/oBnKPuEUusb/svpSWa90UXUGHxpdVzlOOgdFoT+aW1bngmkZ1S2Qe3PuT1XrpBeMPTLtfHrL39Far3eDTOepUWoRlI+0oG17MtqemSqyZVjIoxBuzRUm/QxOfgP3bonxu8q0kyZGh2SOVXPonNzgZbORnc8bUBZMSp1gJbZK9NBpzWZNVX632pNiUyfYRskg3KGgSZLlcA6eLIzovR3NctxsLzHNE1X0ag62bOmHzVqlrmqhgNJ5uRuYV869kppfVNbR+f423bnr5+1tp5x+VpI70/lxnP5/NsfnleJiR5d1T53dKkHB9XsT2WFVbYJd2EbQyruqjDPXN7tJD/pIPXzQXX3ixv6piqcX/RdbCe+lj09rrRbLFUtlisHZD9iLhxuval5yEpVYTLSjLYusAbV+Mp+czEqz8KUEqXHymjGqojuyTeSTBisiEdRRYQs/7ux+W+8U2lo")),dtype=np.uint8))[:117*240].reshape(117,240)

def sphere(lon, lat):
    a,b=np.radians([lon,lat]);return (math.cos(b)*math.sin(a),math.sin(b),math.cos(b)*math.cos(a))

dots=[]
for row,lat in enumerate(np.arange(-87,88,1.5)):
    stride=max(1,round(1/max(.2,math.cos(math.radians(lat)))))
    for col in range(0,240,stride):
        if LAND_MASK[row,col]:dots.append(sphere(-180+col*1.5,lat))
DOTS=np.asarray(dots)
GRID=[np.asarray([sphere(lon,lat) for lon in range(0,361,4)]) for lat in range(-75,76,15)]+[np.asarray([sphere(lon,lat) for lat in range(-90,91,4)]) for lon in range(0,360,15)]
HUBS=np.asarray([sphere(lon,lat) for lon,lat in [(-74,41),(-122,37),(-47,-15),(-58,-34),(-99,19),(-1,51),(15,49),(30,-26),(55,25),(77,20),(104,1),(139,36),(151,-33)]])
LINKS=[(0,1),(0,4),(0,5),(0,2),(2,3),(2,7),(4,2),(5,6),(6,7),(6,8),(8,9),(9,10),(10,11),(10,12),(11,12)]
ORBITS=[(191,65,-28),(183,73,31),(172,95,-53)]
RNG=np.random.default_rng(27)
PARTICLES=RNG.uniform([8,8,0],[472,472,TAU],(85,3))

def project(p,a):
    cs,sn=math.cos(a),math.sin(a); x,y,z=p.T
    xx=x*cs+z*sn;zz=-x*sn+z*cs
    return np.column_stack((CX+R*xx,CY-R*(y*.9916-zz*.1296),y*.1296+zz*.9916))

def xy(p):return tuple(np.rint(p[:2]).astype(int))
def ring(im,center,axes,tilt,start,end,color,width=1):cv2.ellipse(im,center,axes,tilt,start,end,color,width,cv2.LINE_AA)
def line(im,p,q,color,width=1):cv2.line(im,xy(p),xy(q),color,width,cv2.LINE_AA)
def dot(im,p,r,color):cv2.circle(im,xy(p),r,color,-1,cv2.LINE_AA)

def paint(theta):
    a=theta+math.radians(70)
    im=np.zeros((H,W,3),np.uint8); glow=im.copy()
    for x,y,p in PARTICLES:
        brightness=int(17+28*(1+math.sin(theta+p))/2)
        dot(im,(x,y+2*math.sin(theta+p)),1,(brightness//3,brightness,brightness//5))
    for rx,ry,tilt in ORBITS:ring(im,(CX,CY),(rx,ry),tilt,0,360,(19,86,13))
    for grid in GRID:
        pts=project(grid,a)
        for p,q in zip(pts[:-1],pts[1:]):
            front=p[2]>=0 and q[2]>=0
            line(im,p,q,(31,124,18) if front else (8,28,5))
    for p in project(DOTS,a):
        if p[2]>0:
            v=int(145+110*p[2]); cv2.circle(im,tuple(np.rint(p[:2]*16).astype(int)),11,(int(v*.50),v,int(v*.35)),-1,cv2.LINE_AA,shift=4)
    ring(im,(CX,CY),(R,R),0,0,360,(65,255,36),2)
    ring(glow,(CX,CY),(R,R),0,0,360,(53,230,24),3)
    ring(im,(CX,CY),(R+4,R+4),0,0,360,(16,91,8))
    nodes=project(HUBS,a)
    for i,j in LINKS:
        p,q=nodes[i],nodes[j]
        if p[2]>0 and q[2]>0:
            line(im,p,q,(47,185,25));t=(theta/TAU+i*.17)%1;dot(im,p+(q-p)*t,1,(169,255,154))
    for i,p in enumerate(nodes):
        if p[2]>0:
            pulse=(1+math.sin(2*theta+i))/2
            dot(glow,p,4,(80,220,40));dot(im,p,2,(200,255,175))
            ring(im,xy(p),(int(4+2*pulse),int(4+2*pulse)),0,0,360,(67,230,48))
    for i,(rx,ry,tilt) in enumerate(ORBITS):
        t=(theta*(1 if i%2==0 else -1)+i*2)%TAU
        start=math.degrees(t);ring(im,(CX,CY),(rx,ry),tilt,start,start+83,(37,208,20))
        x,y=rx*math.cos(t),ry*math.sin(t);b=math.radians(tilt)
        p=(CX+x*math.cos(b)-y*math.sin(b),CY+x*math.sin(b)+y*math.cos(b))
        dot(im,p,2,(190,255,170));dot(glow,p,4,(55,220,30))
    for x in (CX-48,CX+48):line(im,(x,CY+R),(CX,414),(10,42,7))
    for i in range(5):
        rx,ry=26+39*i,5+6*i
        t=math.degrees(theta*(1 if i%2==0 else -1)+i*1.9)%360
        ring(im,(CX,414),(rx,ry),0,0,360,(26,112,14))
        for shift in (0,180):
            ring(im,(CX,414),(rx,ry),0,t+shift,t+shift+54,(65,255,36),2)
            ring(glow,(CX,414),(rx,ry),0,t+shift,t+shift+54,(40,210,20),3)
    dot(im,(CX,414),4,(190,255,180));dot(glow,(CX,414),6,(95,240,50))
    return cv2.add(im,cv2.GaussianBlur(glow,(0,0),5))

def alpha_frame(im):
    opacity=im.max(axis=2).astype(np.float32)/255
    rgb=np.clip(im[:,:,::-1].astype(np.float32)/np.maximum(opacity[:,:,None],1/255),0,255).astype(np.uint8)
    return np.dstack((rgb,np.rint(opacity*255).astype(np.uint8)))

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--output-dir',type=Path,default=Path(__file__).resolve().parents[1]/'public/media');ap.add_argument('--preview',action='store_true');args=ap.parse_args();out=args.output_dir;out.mkdir(parents=True,exist_ok=True)
    first=paint(0);assert np.array_equal(first,paint(TAU)), 'Cycle endpoints differ'
    if args.preview:
        cv2.imwrite(str(out/'globo-v2-preview.png'),first);return
    ffmpeg=shutil.which('ffmpeg')
    if not ffmpeg:
        import imageio_ffmpeg
        ffmpeg=imageio_ffmpeg.get_ffmpeg_exe()
    paths=[out/'flowtask-globo-v2-loop.mp4',out/'flowtask-globo-v2-loop.webm']
    temp=[p.with_name(p.stem+'.rendering'+p.suffix) for p in paths]
    common=[ffmpeg,'-y','-hide_banner','-loglevel','error','-f','rawvideo']
    def encoder(pix,opts,path):return subprocess.Popen(common+['-pix_fmt',pix,'-s',f'{W}x{H}','-r',str(FPS),'-i','-','-an']+opts+[str(path)],stdin=subprocess.PIPE)
    processes=[]
    try:
        processes.append(encoder('bgr24',['-c:v','libx264','-threads','2','-preset','fast','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart'],temp[0]))
        processes.append(encoder('rgba',['-c:v','libvpx-vp9','-threads','2','-deadline','realtime','-cpu-used','5','-b:v','1200k','-crf','35','-pix_fmt','yuva420p','-auto-alt-ref','0'],temp[1]))
        for n in range(FRAMES):
            frame=paint(TAU*n/FRAMES);processes[0].stdin.write(frame.tobytes());processes[1].stdin.write(alpha_frame(frame).tobytes())
        for p in processes:p.stdin.close()
        codes=[p.wait() for p in processes]
        if any(codes):raise RuntimeError('Encoding failed: '+str(codes))
        if not all(p.stat().st_size>1024 for p in temp):raise RuntimeError('Incomplete video')
        for source,destination in zip(temp,paths):os.replace(source,destination)
        stamp=out/'flowtask-globo-v2-loop.sha256'
        stamp.write_text(hashlib.sha256(Path(__file__).read_bytes()).hexdigest()+'\n',encoding='ascii')
    finally:
        for p in processes:
            if not p.stdin.closed:p.stdin.close()
            if p.poll() is None:p.kill();p.wait()
        for p in temp:p.unlink(missing_ok=True)
    print(f'Generated {FRAMES} frames at {FPS} FPS; exact periodic endpoint.')
if __name__=='__main__':main()
