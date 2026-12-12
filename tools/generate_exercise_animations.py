import argparse, json, math, re, shutil, subprocess, tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/"exercises-media"
W,H,FPS,SECONDS=640,360,12,3

def exercises():
    s=(ROOT/"exercises.js").read_text(encoding="utf-8")
    m=re.search(r"const\s+EXERCISES\s*=\s*(\[.*?\])\s*;?",s,re.S)
    if not m: raise RuntimeError("EXERCISES array not found")
    return json.loads(m.group(1))

def kind(e):
    n=(str(e.get("en",""))+" "+str(e.get("ar",""))).lower()
    groups={
      "squat":["squat","سكوات","leg press"],"hinge":["deadlift","romanian","rdl","hip thrust"],
      "pull":["row","pulldown","pull-up","chin-up","عقلة","سحب","تجديف"],
      "curl":["curl","باي"],"fly":["fly","crossover","فلاي"],
      "leg":["lunge","step-up","calf","leg extension","leg curl"],
      "core":["plank","crunch","sit-up","leg raise","بلانك","كرنش"],
      "dip":["dip","متوازي"],"press":["press","push-up","ضغط","extension","pushdown"]
    }
    for k,words in groups.items():
        if any(x in n for x in words): return k
    return "press"

def font(sz):
    p="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    return ImageFont.truetype(p,sz) if Path(p).exists() else ImageFont.load_default()

def frame(ex,k,t,path):
    im=Image.new("RGB",(W,H),(13,19,30)); d=ImageDraw.Draw(im)
    d.rounded_rectangle((18,14,622,53),10,fill=(28,38,54))
    d.text((30,24),str(ex.get("en") or "Exercise")[:52],font=font(17),fill=(245,246,249))
    d.text((30,66),"COACH SHSHTAWY  |  MOVEMENT GUIDE",font=font(10),fill=(156,174,198))
    d.line((30,320,610,320),fill=(64,76,94),width=3)
    pulse=math.sin(t*2*math.pi)
    hip=(320,205); sh=(320,132); head=(320,91)
    elbow=(282,164); wrist=(260,198); knee=(300,263); ankle=(296,316)
    elbow2=(358,164); wrist2=(380,198); knee2=(346,263); ankle2=(352,316)
    if k in ("press","fly","dip"):
        reach=45*pulse if k!="dip" else 24*pulse
        elbow=(282-reach,160-12*pulse); wrist=(250-2*reach,190-25*pulse)
        elbow2=(358+reach,160-12*pulse); wrist2=(390+2*reach,190-25*pulse)
    elif k=="curl":
        lift=42*(1-pulse)/2
        wrist=(265,198-lift); wrist2=(375,198-lift)
    elif k=="pull":
        lift=28*(1-pulse)/2
        elbow=(282+20*lift/28,150-lift); wrist=(270+45*lift/28,120+lift/2)
        elbow2=(358-20*lift/28,150-lift); wrist2=(370-45*lift/28,120+lift/2)
    elif k in ("squat","leg"):
        drop=26*(1-pulse)/2
        hip=(320,205+drop); knee=(296,263+drop); knee2=(346,263+drop)
    elif k=="hinge":
        sh=(320,145+12*pulse); hip=(320,210+10*pulse); wrist=(260,220+18*pulse); wrist2=(380,220+18*pulse)
    elif k=="core":
        sh=(320,155+8*pulse); head=(320,99+8*pulse)
    # equipment hints
    gold=(235,177,72); gray=(102,119,142)
    if k in ("pull",): d.line((235,82,405,82),fill=gray,width=8)
    if k in ("press","fly","curl","dip"): d.line((145,245,495,245),fill=gray,width=7)
    if k in ("squat","leg","hinge"): d.line((250,316,390,316),fill=gray,width=7)
    def line(a,b,c=(218,225,235),w=12):
        d.line((int(a[0]),int(a[1]),int(b[0]),int(b[1])),fill=c,width=w)
        r=w//2
        for x,y in (a,b): d.ellipse((x-r,y-r,x+r,y+r),fill=c)
    line(sh,hip,(191,202,218),24)
    line(sh,elbow); line(elbow,wrist,w=9); line(sh,elbow2); line(elbow2,wrist2,w=9)
    line(hip,knee,w=15); line(knee,ankle,w=11); line(hip,knee2,w=15); line(knee2,ankle2,w=11)
    d.ellipse((head[0]-17,head[1]-17,head[0]+17,head[1]+17),fill=(224,229,238))
    target=str(ex.get("primary") or "").lower()
    if any(x in target for x in ("chest","صدر")):
        region=(sh[0]-22,sh[1]+7,sh[0]+22,sh[1]+38)
    elif any(x in target for x in ("biceps","triceps","باي","تراي","ذراع","arm")):
        region=(sh[0]-34,sh[1]+12,sh[0]-12,sh[1]+48)
    elif any(x in target for x in ("quad","hamstring","glute","calf","ساق","فخذ","أرداف","سمانة")):
        region=(hip[0]-24,hip[1]+15,hip[0]+7,hip[1]+60)
    elif any(x in target for x in ("back","lat","ظهر")):
        region=(sh[0]-16,sh[1]+15,sh[0]+17,hip[1]-10)
    else:
        region=(sh[0]-15,sh[1]-9,sh[0]+15,sh[1]+17)
    d.ellipse(region,fill=(228,112,64),outline=gold,width=3)
    d.rounded_rectangle((18,332,622,355),8,fill=(28,38,54))
    d.text((30,337),("TARGET: "+str(ex.get("primary") or "Working muscles"))[:76],font=font(10),fill=gold)
    im.save(path)

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--limit",type=int,default=0)
    ap.add_argument("--skip-existing",action="store_true")
    a=ap.parse_args()
    if not shutil.which("ffmpeg"): raise SystemExit("FFmpeg is required")
    rows=exercises()
    if a.limit: rows=rows[:a.limit]
    OUT.mkdir(exist_ok=True)
    manifest={"format":"mp4","style":"2D instructional mannequin","count":0,"files":[]}
    for idx,e in enumerate(rows,1):
        eid=int(e["id"]); dest=OUT/f"ex-{eid}.mp4"
        if a.skip_existing and dest.exists():
            manifest["files"].append(eid); continue
        with tempfile.TemporaryDirectory() as td:
            td=Path(td); total=FPS*SECONDS
            for n in range(total):
                t=n/total
                phase=(1-math.cos(t*2*math.pi))/2
                frame(e,kind(e),phase,td/f"{n:04d}.png")
            subprocess.run(["ffmpeg","-loglevel","error","-y","-framerate",str(FPS),"-i",str(td/"%04d.png"),"-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart",str(dest)],check=True)
        manifest["files"].append(eid); print(f"{idx}/{len(rows)}: {dest.name}")
    manifest["count"]=len(manifest["files"])
    (OUT/"manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding="utf-8")
    print("Generated",manifest["count"],"exercise videos")

if __name__=="__main__": main()
