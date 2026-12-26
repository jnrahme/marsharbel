import sys; sys.path.insert(0,'/workspace/marsharbel-designer/drop002-2026-11-26/src')
import sw_mock as M, glob
SW='/workspace/marsharbel-designer/drop002-2026-11-26/preview/streetwear-direction/covered-by-his-blood'
P=SW+'/print/'
def f(pat): return glob.glob(P+pat)[0]
def sleeves(tag,ppi=None): return (f(f'marsharbel_SW1_sleeve-left_{tag}*'),f(f'marsharbel_SW1_sleeve-right_{tag}*'))
jobs=[
 ('MC1087','#363533','vintage-black','Covered By His Blood · Cotton Heritage MC1087 box tee (Printful 917) · Vintage Black #363533',
   'tee_MC1087_vintage-black'),
 ('BC4719','#161816','vintage-black','Covered By His Blood · Bella+Canvas 4719 oversized heavyweight hoodie (Printful 892) · Vintage Black #161816',
   'hoodie_BC4719_vintage-black'),
 ('MC1087','#fff9f2','light','Covered By His Blood · Cotton Heritage MC1087 box tee · Vintage White #fff9f2 (ink + deep gold + red)',
   'tee_MC1087_vintage-white'),
 ('BC4719','#621926','maroon-tonal','Covered By His Blood · Bella+Canvas 4719 hoodie · Maroon #621926 (tonal: bone + ox-gold)',
   'hoodie_BC4719_maroon'),
]
for key,hx,tag,title,name in jobs:
    b=f(f'covered*_back_{tag}*'); fr=f(f'covered*_front*{tag}*')
    S=M.pair(key,hx,b,fr,title,footer='True scale, size M, simplified outline. Print boxes in orange. Area positions are ASSUMED (Printful does not publish them). Mockup only - nothing uploaded.')
    S.save(f'{SW}/COVERED_SW1_{name}_front-back_true-scale_M.png'); print(name,S.size)
