#!/usr/bin/env python3
"""Reproducible, seamless 60 fps holographic globe video for the sign-in page.
No process, user or Firestore data is read or written by this script.
"""
import math
import random
import subprocess
from pathlib import Path

import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public" / "media" / "flowtask-globo-rede-neural-loop.mp4"
ALPHA_OUTPUT = OUTPUT.with_suffix(".webm")
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
W = H = 512
FPS = 60
FRAMES = FPS * 5
CX, CY, R = 256, 255, 158
rng = random.Random(27)
nodes = [(rng.randrange(10, 502), rng.randrange(10, 502), rng.random() * math.tau) for _ in range(65)]
edges = []
for i, (x, y, _) in enumerate(nodes):
    for _, j in sorted(((x - xx) ** 2 + (y - yy) ** 2, j) for j, (xx, yy, _) in enumerate(nodes) if i != j)[:3]:
        if i < j:
            edges.append((i, j))
landmarks = []
for lat, lon in [(26,18),(-26,42),(5,88),(48,155),(-42,180),(6,230),(35,275),(-10,320),(0,150)]:
    a, b = math.radians(lat), math.radians(lon)
    landmarks.append((math.cos(a) * math.sin(b), math.sin(a), math.cos(a) * math.cos(b)))

def project(p, rot):
    x, y, z = p
    xx = x * math.cos(rot) + z * math.sin(rot)
    zz = -x * math.sin(rot) + z * math.cos(rot)
    return (round(CX + R * xx), round(CY - R * y)), zz

def segment(im, p, q, color, width=1):
    cv2.line(im, p, q, color, width, cv2.LINE_AA)

proc = subprocess.Popen([
    "ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-f", "rawvideo",
    "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
    "-an", "-c:v", "libx264", "-preset", "fast", "-crf", "23",
    "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(OUTPUT),
], stdin=subprocess.PIPE)
# VP9 with an actual alpha channel: compositing no longer depends on the MP4 black background.
# The MP4 remains a fallback for browsers lacking transparent WebM support.
alpha_proc = subprocess.Popen([
    "ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-f", "rawvideo",
    "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
    "-an", "-c:v", "libvpx-vp9", "-deadline", "realtime", "-cpu-used", "6",
    "-b:v", "1800k", "-maxrate", "2400k", "-bufsize", "4800k",
    "-crf", "39", "-pix_fmt", "yuva420p", "-auto-alt-ref", "0",
    str(ALPHA_OUTPUT),
], stdin=subprocess.PIPE)
try:
    yy, xx = np.indices((H, W))
    radial = np.hypot((xx - CX) / 330, (yy - CY) / 330)
    bg = np.empty((H, W, 3), dtype=np.uint8)
    for k, (base, fade) in enumerate(((28, 19), (17, 11), (10, 6))):
        bg[:, :, k] = np.clip(base - radial * fade, 4, 255).astype(np.uint8)
    for frame_number in range(FRAMES):
        theta = math.tau * frame_number / FRAMES
        frame = bg.copy()
        glow = np.zeros_like(frame)
        points = [
            (round(x + 4 * math.sin(theta + phase)), round(y + 4 * math.cos(theta + phase)))
            for x, y, phase in nodes
        ]
        # Neural network stays behind, not over, the main globe.
        for i, j in edges:
            segment(frame, points[i], points[j], (57, 39, 18))
        for idx, (px, py) in enumerate(points):
            pulse = (1 + math.sin(2 * theta + nodes[idx][2])) * 0.5
            cv2.circle(frame, (px, py), 1 + (pulse > .7), (int(110 + 60 * pulse), 65, 26), -1, cv2.LINE_AA)
            if pulse > .82:
                cv2.circle(glow, (px, py), 4, (150, 75, 20), -1, cv2.LINE_AA)
        veil = frame.copy()
        cv2.circle(veil, (CX, CY), R, (26, 19, 10), -1, cv2.LINE_AA)
        frame = cv2.addWeighted(frame, .45, veil, .55, 0)
        # Outer hologram HUD.
        for k in range(36):
            a = math.tau * k / 36
            cv2.ellipse(frame, (CX, CY), (205, 205), 0, math.degrees(a), math.degrees(a + .105),
                        (110, 68, 31), 1, cv2.LINE_AA)
        for x, y, sx, sy in ((63,62,1,1),(449,62,-1,1),(63,448,1,-1),(449,448,-1,-1)):
            segment(frame, (x,y), (x+sx*30,y), (185,110,33))
            segment(frame, (x,y), (x,y+sy*30), (185,110,33))
        # Three dimensional geographic coordinate grid, rotating by exactly one turn.
        for latitude in range(-75, 90, 15):
            a = math.radians(latitude)
            for step in range(120):
                b = math.tau * step / 120
                c = math.tau * (step + 1) / 120
                p, z = project((math.cos(a)*math.sin(b), math.sin(a), math.cos(a)*math.cos(b)), theta)
                q, zz = project((math.cos(a)*math.sin(c), math.sin(a), math.cos(a)*math.cos(c)), theta)
                segment(frame, p, q, (125,73,29) if z > 0 and zz > 0 else (40,29,16))
        for longitude in range(0, 360, 15):
            a = math.radians(longitude)
            for step in range(100):
                b = -math.pi/2 + math.pi*step/100
                c = -math.pi/2 + math.pi*(step+1)/100
                p, z = project((math.cos(b)*math.sin(a), math.sin(b), math.cos(b)*math.cos(a)), theta)
                q, zz = project((math.cos(c)*math.sin(a), math.sin(c), math.cos(c)*math.cos(a)), theta)
                segment(frame, p, q, (125,73,29) if z > 0 and zz > 0 else (40,29,16))
        cv2.circle(frame, (CX, CY), R, (195,120,41), 2, cv2.LINE_AA)
        visible = [(project(p, theta)) for p in landmarks]
        for a, b in ((0,1),(1,2),(2,3),(3,4),(4,5),(5,6),(6,7),(7,8),(8,0),(1,6)):
            if visible[a][1] > -.2 and visible[b][1] > -.2:
                segment(frame, visible[a][0], visible[b][0], (143,100,53))
        for p, z in visible:
            if z > -.12:
                cv2.circle(glow, p, 5, (230,160,65), -1, cv2.LINE_AA)
                cv2.circle(frame, p, 2, (255,225,175), -1, cv2.LINE_AA)
        for orbit, (rx, ry, tilt) in enumerate(((218,70,-22),(197,57,41),(146,30,-50))):
            start = (math.degrees(theta)*(1 if orbit % 2 == 0 else -1) + orbit*85) % 360
            cv2.ellipse(frame, (CX,CY), (rx,ry), tilt, start, start+148, (132,84,38), 1, cv2.LINE_AA)
            cv2.ellipse(glow, (CX,CY), (rx,ry), tilt, start+54, start+78, (190,125,45), 2, cv2.LINE_AA)
        cv2.circle(glow, (round(CX + 205*math.cos(theta)), round(CY + 205*math.sin(theta))), 5,
                   (240,175,75), -1, cv2.LINE_AA)
        frame = cv2.addWeighted(frame, 1, cv2.GaussianBlur(glow, (0,0), 7), .7, 0)
        frame = cv2.add(frame, glow)
        proc.stdin.write(frame.tobytes())
        # Use the exact original backdrop as a matte reference. Pixels with no
        # holographic signal become fully transparent, including the corners.
        # Colored light and neural lines retain proportional soft alpha.
        signal = np.clip(frame.astype(np.int16) - bg.astype(np.int16), 0, 255).astype(np.float32)
        intensity = np.max(signal, axis=2)
        opacity = np.clip((intensity - 3.0) / 115.0, 0.0, 1.0)
        rgba = np.zeros((H, W, 4), dtype=np.uint8)
        rgba[:, :, :3] = np.clip(
            signal[:, :, ::-1] / np.maximum(opacity[:, :, None], .025),
            0, 255,
        ).astype(np.uint8)
        rgba[:, :, 3] = np.rint(opacity * 255).astype(np.uint8)
        alpha_proc.stdin.write(rgba.tobytes())
finally:
    proc.stdin.close()
    alpha_proc.stdin.close()
if alpha_proc.wait() != 0:
    raise SystemExit("ffmpeg failed to encode transparent VP9 WebM")
if proc.wait() != 0:
    raise SystemExit("ffmpeg failed to encode the holographic globe")
print(f"Generated: {OUTPUT} and {ALPHA_OUTPUT} ({FRAMES} frames, seamless modulo phase)")
