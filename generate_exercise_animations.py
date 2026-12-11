#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""مولّد أنيميشن التمارين — دفعات + استئناف + تقرير CSV"""
import json, math, os, re, subprocess, sys, argparse, csv
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.abspath(__file__))
EX_FILE, MEDIA = os.path.join(ROOT,"exercises.js"), os.path.join(ROOT,"exercises-media")
W, H, FPS, SECONDS = 640, 360, 24, 4
os.makedirs(MEDIA, exist_ok=True)

src = open(EX_FILE, encoding="utf-8").read()
EXERCISES = json.loads(re.search(r'const EXERCISES=(\[.*\]);', src, re.S).group(1))

def classify(e):
    t = (e.get("en","")+" "+e.get("ar","")+" "+e.get("alias","")+" "+e.get("eg","")).lower()
    rules = [("neck","رقبة|neck"),("calf","سمانة|calf raise"),("crunch","كرانش|crunch"),
        ("plank","بلانك|plank"),("squat","سكوات|squat|leg press|هاك"),
        ("lunge","لانج|lunge"),("hinge","ديدلفت|deadlift|روماني|rdl|good morning|هيب ثرست"),
        ("olympic","كلين|clean|snatch|سناتش|jerk|ثراستر|thruster|get-up|تركش"),
        ("row","سحب|row|بول أوفر|pull over|لاندماين"),("pulldown","عقلة|pull.?down|lat pull|chin up"),
        ("press","ضغط|press|تراي|extension.*تراي"),("fly","فلاي|fly|تفتيح|كروس"),
        ("curl","كيرل|curl|بايسبس"),("lateral","رفرفة|رفع جانبي|lateral raise"),
        ("abduct","مقرب|مبعد|abduct|adduct"),("shrug","شرج|shrug"),
        ("pushup","ضغط أرض|push.?up|بيربي|burpee"),("rope","حبل|jump rope"),
        ("twist","تطويق|twist|روسي|palov"),("raise","raise|رفع")]
    for name, pat in rules:
        if re.search(pat, t): return name
    return "press"

MUSCLE_SEG = {  # المفاصل التي تُظلَّل كعضلة أساسية
 "press":[("ua",1),("fa",1)],"fly":[("ua",1)],"row":[("ua",1),("fa",1)],
 "pulldown":[("ua",1),("fa",1)],"curl":[("fa",1)],"squat":[("thigh",1),("shank",1)],
 "lunge":[("thigh",1)],"hinge":[("torso",1),("thigh",1)],"calf":[("shank",1)],
 "crunch":[("torso",1)],"plank":[("torso",1)],"lateral":[("ua",1)],
 "shrug":[("torso",1)],"neck":[("head",1)],"olympic":[("thigh",1),("torso",1),("ua",1)],
 "abduct":[("thigh",1)],"rope":[("shank",1)],"twist":[("torso",1)],"raise":[("thigh",1)],"pushup":[("ua",1),("fa",1)]}

def smooth(p): return 0.5 - 0.5*math.cos(2*math.pi*p)  # 0→1→0 حلقة ناعمة

def figure(phase, cls):
    """يعيد إحداثيات مفاصل لشخصية جانبية بسيطة"""
    cx = W*0.5
    if cls in ("press","pushup"):
        # مستلقٍ على مقعد/أرض: الكتف ثابت والذراع يتحرك
        sh = (cx-90, H*0.42)
        ang = math.radians(20 + 120*smooth(phase))
        elb = (sh[0]+55*math.cos(ang), sh[1]+55*math.sin(ang))
        wr  = (elb[0]+50*math.cos(ang), elb[1]+50*math.sin(ang))
        hip, knee, ank = (cx-140,sh[1]+40),(cx-40,sh[1]+95),(cx+70,sh[1]+98)
        head = (sh[0]-30, sh[1]-18)
        bar = (wr[0]-70, wr[1])
        return dict(head=head,neck=(sh[0]-12,sh[1]-8),shoulder=sh,elbow=elb,wrist=wr,
                    hip=hip,knee=knee,ankle=ank,bar=bar,
                    torso=( (sh[0]-10,sh[1]), hip ),thigh=(hip,knee),shank=(knee,ank),
                    ua=(sh,elb),fa=(elb,wr),bench=((cx-200,sh[1]+42),(cx+160,sh[1]+98)))
    # وضعية واقفة افتراضية بحركة تعتمد على النمط
    hip = (cx, H*0.58); sh = (cx, H*0.30); head = (cx, H*0.20)
    a = smooth(phase)
    if cls in ("squat","lunge"):
        d = 55*a
        knee=(cx+45, H*0.58+ d*0.6); ank=(cx+50, H*0.93); knee2=(cx-30,H*0.60+d*0.5); ank2=(cx-45,H*0.93)
        return dict(stand=True,head=head,shoulder=(cx,H*0.32+d*0.85),hip=(cx,H*0.58+d*0.35),
                    elbow=(cx+25,H*0.42+d*0.8),wrist=(cx+30,H*0.55+d*0.7),
                    kneeF=knee,ankleF=ank,kneeB=knee2,ankleB=ank2,
                    torso=((cx,H*0.32+d*0.85),(cx,H*0.58+d*0.35)),
                    thighF=( (cx,H*0.58+d*0.35), knee),shankF=(knee,ank),
                    thighB=( (cx,H*0.58+d*0.35), knee2),shankB=(knee2,ank2),
                    ua=((cx,H*0.32+d*0.85),(cx+25,H*0.42+d*0.8)),fa=((cx+25,H*0.42+d*0.8),(cx+30,H*0.55+d*0.7)),
                    bar=((cx-70,H*0.30+d*0.85),(cx+70,H*0.30+d*0.85)))
    if cls in ("hinge","row","olympic"):
        t = math.radians(25+55*a)  # ميل الجذع
        sh=(cx-80*math.sin(t), H*0.30+80*(1-math.cos(t))*0.6); hip=(cx,H*0.58)
        knee=(cx+40,H*0.76); ank=(cx+45,H*0.93)
        hang=(hip[0]+60*math.sin(t), hip[1]+40)
        elb=(sh[0]+35,sh[1]+45); wr=(elb[0]+25*math.sin(t),elb[1]+55) if cls!="row" else (sh[0]-15,sh[1]+35)
        if cls=="row": wr=(sh[0]+10,sh[1]+30)  # السحب نحو الجسم
        head=(sh[0]-12*math.sin(t),sh[1]-24)
        return dict(head=head,shoulder=sh,hip=hip,kneeF=knee,ankleF=ank,
                    torso=(sh,hip),thighF=(hip,knee),shankF=(knee,ank),
                    ua=(sh,elb),fa=(elb,wr),bar=(wr[0]-60,wr[1]) if cls!="olympic" else (hang[0],hang[1]-70))
    if cls=="curl":
        elb=(cx+30,H*0.52); ang=math.radians(150-115*a)
        wr=(elb[0]+48*math.cos(ang),elb[1]-48*math.sin(ang))
        dumb=(wr[0]+10,wr[1]+14)
        return dict(stand=True,head=head,shoulder=sh,hip=hip,elbow=elb,wrist=wr,
                    torso=(sh,hip),thighF=((cx,H*0.58),(cx+35,H*0.76)),shankF=((cx+35,H*0.76),(cx+40,H*0.93)),
                    ua=(sh,elb),fa=(elb,wr),dumb=dumb,thighB=((cx,H*0.58),(cx-35,H*0.76)),shankB=((cx-35,H*0.76),(cx-40,H*0.93)))
    if cls in ("lateral","shrug","neck"):
        ang=math.radians(20+70*a)
        elb=(sh[0]+55*math.cos(ang),sh[1]+55*math.sin(ang)); wr=(elb[0]+45*math.cos(ang),elb[1]+45*math.sin(ang))
        return dict(stand=True,head=head,shoulder=sh,hip=hip,elbow=elb,wrist=wr,
                    torso=(sh,hip),thighF=((cx,H*0.58),(cx+30,H*0.76)),shankF=((cx+30,H*0.76),(cx+35,H*0.93)),
                    thighB=((cx,H*0.58),(cx-30,H*0.76)),shankB=((cx-30,H*0.76),(cx-35,H*0.93)),
                    ua=(sh,elb),fa=(elb,wr),dumb=(wr[0]+8,wr[1]+12))
    if cls=="calf":
        r=18*a
        ank=(cx+25,H*0.93-r*0.2); toe=(cx+42,H*0.93-r)
        return dict(stand=True,head=head,shoulder=sh,hip=hip,elbow=(cx+28,H*0.45),wrist=(cx+30,H*0.60),
                    torso=(sh,hip),thighF=(hip,(cx+22,H*0.75)),shankF=((cx+22,H*0.75),(toe[0]-10,toe[1]-30+r)),
                    thighB=(hip,(cx-22,H*0.75)),shankB=((cx-22,H*0.75),(cx-25,H*0.93)),
                    ua=(sh,(cx+28,H*0.45)),fa=((cx+28,H*0.45),(cx+30,H*0.60)))
    if cls=="crunch":
        t=math.radians(75-45*a)
        hip=(cx,H*0.72); sh=(cx-90*math.cos(t),hip[1]-90*math.sin(t)); head=(sh[0]-20,sh[1]-12)
        knee=(cx+15,H*0.55); ank=(cx+55,H*0.50)
        return dict(head=head,shoulder=sh,hip=hip,kneeF=knee,ankleF=ank,
                    torso=(sh,hip),thighF=(hip,knee),shankF=(knee,ank),ua=(sh,(sh[0]+40,sh[1]+25)),fa=((sh[0]+40,sh[1]+25),(sh[0]+75,sh[1]+40)))
    if cls=="plank":
        sh=(cx-70,H*0.35); hip=(cx+40,H*0.36); ank=(cx+140,H*0.36); head=(sh[0]-25,sh[1]-12)
        return dict(head=head,shoulder=sh,hip=hip,kneeF=(cx+90,H*0.36),ankleF=ank,
                    torso=(sh,hip),thighF=(hip,(cx+90,H*0.36)),shankF=((cx+90,H*0.36),ank),
                    ua=(sh,(sh[0]-40,sh[1]+55)),fa=((sh[0]-40,sh[1]+55),(sh[0]+10,sh[1]+88)))
    if cls=="rope":
        y=H*0.62-14*abs(math.sin(2*math.pi*phase))
        return dict(stand=True,head=head,shoulder=sh,hip=hip,elbow=(cx+28,H*0.45),wrist=(cx+30,H*0.60),
                    torso=(sh,hip),thighF=(hip,(cx+25,H*0.76)),shankF=((cx+25,H*0.76),(cx+28,y+25)),
                    thighB=(hip,(cx-25,H*0.76)),shankB=((cx-25,H*0.76),(cx-28,H*0.93)),
                    ua=(sh,(cx+28,H*0.45)),fa=((cx+28,H*0.45),(cx+30,H*0.60)),
                    rope_arc=(cx, y, 200, 130))
    if cls=="abduct":
        hip=(cx,H*0.58); sh=(cx,H*0.30)
        ang=math.radians(10+35*a)
        knee=(cx+80*math.cos(ang),H*0.58+80*math.sin(ang)); ank=(cx+130*math.cos(ang),H*0.58+130*math.sin(ang))
        return dict(stand=True,head=head,shoulder=sh,hip=hip,elbow=(cx+28,H*0.45),wrist=(cx+30,H*0.60),
                    torso=(sh,hip),thighF=(hip,knee),shankF=(knee,ank),
                    thighB=(hip,(cx-30,H*0.76)),shankB=((cx-30,H*0.76),(cx-35,H*0.93)),
                    ua=(sh,(cx+28,H*0.45)),fa=((cx+28,H*0.45),(cx+30,H*0.60)))
    if cls=="twist":
        d=40*a
        return dict(stand=True,head=(cx+d*0.5,H*0.20),shoulder=(cx+d,H*0.30),hip=hip,
                    elbow=(cx+30+d,H*0.45),wrist=(cx+32+d,H*0.60),
                    torso=((cx+d,H*0.30),hip),thighF=(hip,(cx+30,H*0.76)),shankF=((cx+30,H*0.76),(cx+35,H*0.93)),
                    thighB=(hip,(cx-30,H*0.76)),shankB=((cx-30,H*0.76),(cx-35,H*0.93)),
                    ua=((cx+d,H*0.30),(cx+30+d,H*0.45)),fa=((cx+30+d,H*0.45),(cx+32+d,H*0.60)))
    if cls=="pulldown":
        ang=math.radians(40+110*a)
        elb=(sh[0]+50*math.cos(ang),sh[1]+50*math.sin(ang)); wr=(elb[0]+50*math.cos(ang),elb[1]+50*math.sin(ang))
        return dict(stand=True,head=head,shoulder=sh,hip=hip,elbow=elb,wrist=wr,
                    torso=(sh,hip),thighF=((cx,H*0.58),(cx+30,H*0.76)),shankF=((cx+30,H*0.76),(cx+35,H*0.93)),
                    thighB=(hip,(cx-30,H*0.76)),shankB=((cx-30,H*0.76),(cx-35,H*0.93)),
                    ua=(sh,elb),fa=(elb,wr),cable=(wr,(cx,H*0.02)),bar=(wr[0]-60,wr[1]))
    if cls=="fly":
        ang=math.radians(20+95*a)
        elb=(sh[0]+80*math.cos(ang),sh[1]+80*math.sin(ang)); wr=(elb[0]+45*math.cos(ang),elb[1]+45*math.sin(ang))
        return dict(stand=True,head=head,shoulder=sh,hip=hip,elbow=elb,wrist=wr,
                    torso=(sh,hip),thighF=((cx,H*0.58),(cx+30,H*0.76)),shankF=((cx+30,H*0.76),(cx+35,H*0.93)),
                    thighB=(hip,(cx-30,H*0.76)),shankB=((cx-30,H*0.76),(cx-35,H*0.93)),
                    ua=(sh,elb),fa=(elb,wr),dumb=(wr[0]+8,wr[1]+12))
    # press واقف (كتف/أكتاف)
    ang=math.radians(35+105*a)
    elb=(sh[0]+52*math.cos(ang),sh[1]+52*math.sin(ang)); wr=(elb[0]+48*math.cos(ang),elb[1]+48*math.sin(ang))
    return dict(stand=True,head=head,shoulder=sh,hip=hip,elbow=elb,wrist=wr,
                torso=(sh,hip),thighF=((cx,H*0.58),(cx+30,H*0.76)),shankF=((cx+30,H*0.76),(cx+35,H*0.93)),
                thighB=(hip,(cx-30,H*0.76)),shankB=((cx-30,H*0.76),(cx-35,H*0.93)),
                ua=(sh,elb),fa=(elb,wr),bar=(wr[0]-60,wr[1]))

SEG_KEY = {"ua":"ua","fa":"fa","thigh":"thighF","shank":"shankF","torso":"torso","head":"head"}
def draw_frame(e, cls, frame, n):
    img = Image.new("RGB",(W,H),(13,17,23)); d = ImageDraw.Draw(img)
    for gy in range(H//2,H,28):  # أرضية النادي
        d.line([(0,gy),(W,gy)],fill=(22,27,34))
    F = figure(frame/n, cls)
    hl = {SEG_KEY.get(k,k) for k,_ in MUSCLE_SEG.get(cls,[("ua",1)])}
    def seg(a,b,key,width=7,color=(200,205,212)):
        if a is None or b is None: return
        c=(255,120,60) if key in hl else color
        d.line([a,b],fill=c,width=width)
    if F.get("bench"): d.rectangle([F["bench"][0],F["bench"][1"]"] if False else (*F["bench"][0],*F["bench"][1]),fill=(48,54,61))
    if F.get("stand"): d.line([(W*0.5-120,H*0.93),(W*0.5+120,H*0.93)],fill=(48,54,61),width=6)
    for key in ("torso","thighF","shankF","thighB","shankB","ua","fa"):
        if key in F and isinstance(F[key],tuple): seg(*F[key],key)
    for p in (F.get("head"),F.get("elbow"),F.get("wrist"),F.get("kneeF"),F.get("hip"),F.get("shoulder")):
        if p: d.ellipse([p[0]-5,p[1]-5,p[0]+5,p[1]+5],fill=(230,235,240))
    if F.get("head"): d.ellipse([F["head"][0]-13,F["head"][1]-13,F["head"][0]+13,F["head"][1]+13],fill=(230,235,240))
    if F.get("bar"): d.line([(F["bar"][0]-55,F["bar"][1]),(F["bar"][0]+55,F["bar"][1])],fill=(160,165,172),width=6)
    if F.get("dumb"): d.rectangle([F["dumb"][0]-12,F["dumb"][1]-18,F["dumb"][0]+12,F["dumb"][1]+18],fill=(160,165,172))
    if F.get("cable"): d.line([F["cable"][0],F["cable"][1]],fill=(88,166,255),width=2)
    if F.get("rope_arc"):
        x,y,rx,ry=F["rope_arc"]; d.arc([x-rx,y-ry,x+rx,y+ry],200,340,fill=(88,166,255),width=3)
    return img

def render(e):
    cls = classify(e); out = os.path.join(MEDIA, f"ex-{e['id']}.mp4")
    if os.path.exists(out) and os.path.getsize(out) > 10000: return cls, "skipped-existing"
    tmp = os.path.join(MEDIA, f"_f{e['id']}"); os.makedirs(tmp,exist_ok=True)
    n = FPS*SECONDS
    for i in range(n):
        draw_frame(e,cls,i,n).save(f"{tmp}/{i:04d}.png")
    r = subprocess.run(["ffmpeg","-y","-loglevel","error","-framerate",str(FPS),"-i",f"{tmp}/%04d.png",
        "-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart","-crf","26",out],capture_output=True,text=True)
    for f in os.listdir(tmp): os.remove(os.path.join(tmp,f))
    os.rmdir(tmp)
    return cls, "ok" if r.returncode==0 else "ffmpeg-error:"+r.stderr[:120]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--start",type=int,default=0); ap.add_argument("--count",type=int,default=50)
    a = ap.parse_args()
    batch = EXERCISES[a.start:a.start+a.count]
    rows, done = [], 0
    for e in batch:
        try: cls, status = render(e)
        except Exception as ex: cls, status = classify(e), "error:"+str(ex)[:80]
        rows.append({"id":e["id"],"en":e["en"],"ar":e["ar"],"class":cls,"file":f"ex-{e['id']}.mp4","status":status})
        if status in ("ok","skipped-existing"): done += 1
        print(f"[{done}/{len(batch)}] id={e['id']} {e['en']} -> {cls} ({status})", flush=True)
    m = os.path.join(ROOT,"exercise-animation-map.csv")
    old = []
    if os.path.exists(m):
        old = [r for r in csv.DictReader(open(m,encoding="utf-8"))]
        old = [r for r in old if int(r["id"]) not in {x["id"] for x in rows}]
    with open(m,"w",newline="",encoding="utf-8") as f:
        w = csv.DictWriter(f,fieldnames=["id","en","ar","class","file","status"]); w.writeheader()
        for r in sorted(old+rows,key=lambda x:int(x["id"])): w.writerow(r)
    print(f"REPORT: batch {a.start}..{a.start+len(batch)}, done {done}/{len(batch)}, total mapped {len(old)+len(rows)}/{len(EXERCISES)}")

if __name__ == "__main__": main()
