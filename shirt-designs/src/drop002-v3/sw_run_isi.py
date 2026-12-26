import sys; sys.path.insert(0,'/workspace/marsharbel-designer/drop002-2026-11-26/src')
import sw_mock as M, glob
SW='/workspace/marsharbel-designer/drop002-2026-11-26/preview/streetwear-direction/it-is-finished'; P=SW+'/print/'
f=lambda pat: glob.glob(P+pat)[0]
FOOT='True scale, size M, simplified outline. Print boxes in orange. Area positions are ASSUMED (Printful does not publish them). Mockup only - nothing uploaded.'
for key,hx,tag,title,name in [
 ('MC1087','#363533','A_gold','It Is Finished · OPTION A (reference adaptation) · Cotton Heritage MC1087 box tee · Vintage Black #363533 · gold hatch + cream + red','A_tee_MC1087_vintage-black'),
 ('BC4719','#161816','B_silver','It Is Finished · OPTION B (reference adaptation) · Bella+Canvas 4719 heavyweight hoodie · Vintage Black #161816 · solid pale-silver + cream + red','B_hoodie_BC4719_vintage-black'),
 ('MC1087','#fff9f2','C_ink','It Is Finished · OPTION C · Cotton Heritage MC1087 box tee · Vintage White #fff9f2 · ink + deep gold + red','C_tee_MC1087_vintage-white')]:
    S=M.pair(key,hx,f(f'*back_{tag}*'),f(f'*front-two*{tag}*'),title,footer=FOOT); S.save(f'{SW}/ISF_SW1_{name}_front-back_true-scale_M.png'); print(name,S.size)
