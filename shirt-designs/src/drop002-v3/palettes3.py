from d2lib import CREAM, INK, RED, SILVER, GOLD, PALE_SILVER, PALE_GOLD, DEEP_GOLD, GREY
ORDER=('rays','bg','hero','text','text2','accent')
FAMILY={6:'gold',7:'silver',8:'silver',9:'gold',10:'silver',11:'silver',12:'gold',13:'red',14:'silver',15:'gold',16:'gold',17:'gold'}
_D={'gold':dict(rays=GOLD,hero=CREAM,text=CREAM,text2=PALE_GOLD,accent=RED),
    'silver':dict(rays=PALE_SILVER,hero=CREAM,text=CREAM,text2=SILVER,accent=RED),
    'red':dict(rays=SILVER,hero=CREAM,text=CREAM,text2=SILVER,accent=RED)}
DARK={n:dict(_D[f]) for n,f in FAMILY.items()}
DARK[9]['hero']=GOLD; DARK[9]['rays']=PALE_GOLD; DARK[10]['hero']=SILVER        # v2 hero inks kept (Madonna gold, St George silver)
PALNAME={n:{'gold':'gold-tones','silver':'silver-tones','red':'red-silver'}[f] for n,f in FAMILY.items()}
FRONT_DARK={n:{'text2':_D[f]['text2']} for n,f in FAMILY.items()}
def light(n):
    f=FAMILY[n]; return dict(rays=DEEP_GOLD if f=='gold' else GREY,bg=INK,hero=INK,text=INK,text2=GREY,accent=RED)
