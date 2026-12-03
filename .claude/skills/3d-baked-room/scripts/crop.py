# 여러 장의 같은 자리를 잘라 나란히 붙인다. 고치기 전/후, 앱 화면/블렌더 참고 그림 비교용
#   python crop.py <결과.png> <그림>@<x0,y0,x1,y1> [<그림>@<x0,y0,x1,y1> ...]
#   그림마다 자를 자리를 따로 준다. 앱 화면(2880x1800, 머리글 포함)과 참고 그림(1500x920, 방만)은 같은 물건도 좌표가 다르다
import sys
from PIL import Image
out,*items=sys.argv[1:]; tiles=[]
for it in items:
    p,b=it.rsplit('@',1); x0,y0,x1,y1=map(int,b.split(',')); t=Image.open(p).convert('RGB').crop((x0,y0,x1,y1)); tiles.append(t.resize((max(1,int(500*t.width/t.height)),500)))
o=Image.new('RGB',(sum(t.width for t in tiles)+10*(len(tiles)-1),500),'white'); x=0
for t in tiles: o.paste(t,(x,0)); x+=t.width+10
o.save(out); print(out)
