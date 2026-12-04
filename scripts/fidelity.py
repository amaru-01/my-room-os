# Samples 3x3-averaged colours at the DESIGN.md section 1 reference points.
# Usage: python scripts/fidelity.py design-refs/obsidian-home.jpeg
# Coordinates assume a 511x1023 image; scale screenshots to that size first.
import sys
from PIL import Image
im=Image.open(sys.argv[1]).convert('RGB')
def avg(x,y,r=1):
    px=[im.getpixel((i,j)) for i in range(x-r,x+r+1) for j in range(y-r,y+r+1)]
    return tuple(sum(p[k] for p in px)//len(px) for k in range(3))
def hx(c): return '#%02X%02X%02X'%c
pts={
'canvas_gap_h':(250,466),'canvas_gap_v':(258,560),'canvas_top':(250,8),'canvas_left':(6,300),'canvas_bottom_gap':(250,918),
'hero_face_tl':(45,140),'hero_face_c':(100,400),'hero_face_br':(470,430),
'card_face_tl':(40,500),'card_face_c':(130,545),'card_face_br':(225,655),
'card2_face':(380,560),'sec_card_face':(380,780),
'round_btn_face':(441,171),'round_btn_edge_tl':(424,153),'bell_face':(447,48),
'toggle_track':(186,519),'toggle_knob':(212,519),'toggle_knob_hi':(207,513),
'slider_fill':(110,640),'slider_fill_l':(80,640),'slider_track':(185,640),'slider_thumb':(155,640),
'seg_well':(460,641),'seg_active':(352,641),'seg_active_text':(345,641),
'arc_mid':(320,170),'arc_start':(260,150),'arc_end_low':(372,300),'arc_thumb':(339,187),'arc_thumb_core':(340,187),
'groove':(160,300),'groove2':(140,250),'dial_disc':(200,230),'dial_disc_c':(250,320),'dial_rim':(175,265),
'tick':(186,200),
'alex':(296,44),'title_white':(120,577),'sub_text':(70,599),'tiny_label':(55,258),
'cyan_dot':(205,431),'cyan_text':(270,431),'secure_dot':(297,810),'shield':(318,742),
'lamp_glow':(70,538),'icon_well':(71,520),
'dock_face':(150,985),'dock_active':(87,975),'dock_active_ring':(70,960),'dock_dot':(87,1019),
'eyebrow_dash':(45,6),'eyebrow_text':(110,6),
}
for k,(x,y) in pts.items(): print(f'{k:20s}',hx(avg(x,y)))
print('--- vertical profile x=130, y 440..500 (hero bottom -> gap -> card top)')
print(' '.join(f'{y}:{hx(avg(130,y,0))}' for y in range(440,500,3)))
print('--- horizontal x 238..276 at y=580 (card1 right edge -> gap -> card2 left)')
print(' '.join(f'{x}:{hx(avg(x,580,0))}' for x in range(238,276,2)))
print('--- vertical below card x=130, y 655..700')
print(' '.join(f'{y}:{hx(avg(130,y,0))}' for y in range(655,700,3)))
print('--- top edge of card x=130 y 470..492')
print(' '.join(f'{y}:{hx(avg(130,y,0))}' for y in range(470,492,1)))
