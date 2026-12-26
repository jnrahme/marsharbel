from d2lib import CREAM, INK, RED, SILVER, GOLD
# per design: dark palette (role -> ink) ; light = INK everywhere except the accent (RED)
DARK={
 6: dict(bg=GOLD,  hero=CREAM, text=CREAM, accent=RED),
 7: dict(bg=SILVER,hero=CREAM, text=CREAM, accent=RED),
 8: dict(bg=SILVER,hero=CREAM, text=CREAM, accent=RED),
 9: dict(bg=CREAM, hero=GOLD,  text=CREAM, accent=RED),
 10:dict(bg=CREAM, hero=SILVER,text=CREAM, accent=RED),
 11:dict(bg=SILVER,hero=CREAM, text=CREAM, accent=RED),
 12:dict(bg=GOLD,  hero=CREAM, text=CREAM, accent=RED),
 13:dict(bg=RED,   hero=CREAM, text=CREAM, text2=SILVER, accent=RED),
 14:dict(bg=SILVER,hero=CREAM, text=CREAM, accent=RED),
 15:dict(bg=GOLD,  hero=CREAM, text=CREAM, accent=RED),
 16:dict(bg=GOLD,  hero=CREAM, text=CREAM, accent=RED),
 17:dict(bg=GOLD,  hero=CREAM, text=CREAM, accent=RED),
}
PALNAME={6:'gold-glory',7:'silver-cedar',8:'silver-prayer',9:'gold-madonna',10:'silver-armour',11:'silver-friends',12:'gold-wounds',13:'red-stripes',14:'silver-cross',15:'gold-risen',16:'gold-cross',17:'gold-crux'}
def light(n): return dict(bg=RED if n==13 else INK,hero=INK,text=INK,text2=INK,accent=RED)
