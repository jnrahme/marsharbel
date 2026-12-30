"""use.py : brings the chapel and the cedars into the open scene. In the script that joins the parts, after hill.blend is open or appended:

    import sys; sys.path.insert(0, D+'/terrain/cedar'); import use
    use.chapel()            # the house at (28,177,-3)
    use.cedars()            # seven cedars on the ground of hill.blend (object HILL_GROUND, by ray cast); others: use.cedars(plan=[(name,x,y,height,turn),...])
    use.lit(True | False)   # light in the house on or off (bake.glow does the same)

Build again (seconds, no graphics card needed): python3 fetch.py ; Blender -b --factory-startup --python cedar.py ; the same with chapel.py ; looks: proof.py.

CHAPEL (chapel.blend, 0.66 million triangles): 10 x 6 m, wall with parapet 4.6 m, top of the cross 8.4 m above the ground. All hangs on the empty CHAPEL_ROOT, which already has the turn of 12 degrees and the
  shift (0.4,0.2): placed at (28,177,-3) the door stands on the end of the way (27.6,173.95), one sees the front and the left side, and the line of sight goes through the open door to the altar and the
  cross on the wall behind it. Another turn hides that cross (SIGHT in chapel.py). z = 0 is the ground outside, the walls go 1.05 m deeper.
  Lights CHAPEL_LIGHT_ROOM, _DOOR, _WINDOW_1, _WINDOW_2 and _BELL (a spot from the left in front: without it bell and cross drown at night in the lights of Hasroun behind them); panes and flames are the object CHAPEL_GLOW with the material GLOW_CHAPEL (one Principled node, emission 2.4: bake.glow finds it).
CEDARS (cedar.blend): height x width in metres: 1_YOUNG 8.9 x 8, 2_YOUNG 8.6 x 9, 3_GROWN 13 x 13, 4_GROWN 12 x 12, 5_TALL 19 x 21, 6_OLD 17 x 26, 7_VETERAN 22 x 24 (not planted: a spare).
  0.17 to 0.95 million triangles of wood each, the needles are 8000 to 53000 instances of twelve small sprays. Origin at the foot, the trunk goes 0.6 to 1.2 m deeper.
Memory: Cycles takes 7.6 GB on this graphics card before the first object, chapel and seven cedars add about 2 GB, hillside about 5, valley about 5 (19 GB together).
Traps
  - The seven stand in CEDARS behind the eye at y = -300. Do not link that collection to the scene, take copies (use.cedars does).
  - The needles are switched off for the viewport (modifier `needles`) and on for renders, so ray casts such as bake.way stay quick. In an open window the trees look bare.
  - The empties CEDAR_SPOT_nn of hill.blend stand a little elsewhere; PLAN below was chosen by eye so that the sky around the bell stays free and no tree stands before the way.
  - The pictures of the stone and the wood lie in terrain/assets (fetch.py), the blend files point to them.
  - bake.glow keeps the strength of the first shader node it finds in a GLOW material, therefore GLOW_CHAPEL has only one.
Sources: Poly Haven, CC0 (worn_rock_natural_01, medieval_wood). Everything else is made here. Photographs on Wikimedia Commons (Cedars of God, Shouf, Tannourine, Qannoubine) were only looked at."""
import bpy, math, os
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
#      tree            x      y    height turn   (compared from eight sides and in three plantings: the outline is right from the eye, the sky around the bell stays free)
PLAN=[('CEDAR_5_TALL', 40.0,180.0,17.5,270),     # beside the chapel, on the right
      ('CEDAR_6_OLD',  12.0,192.5,14.5, 90),     # the group behind it, on the left
      ('CEDAR_3_GROWN',19.8,190.5,12.5, 45),
      ('CEDAR_4_GROWN',22.0,197.5,11.5, 90),
      ('CEDAR_1_YOUNG',42.5,147.0, 8.0,  0),     # single ones on the slope
      ('CEDAR_4_GROWN',59.0,170.0,11.0,180),
      ('CEDAR_2_YOUNG',-17.5,153.0,8.5,225)]
def _bring(file,name):
    if name in bpy.data.collections: return bpy.data.collections[name]
    with bpy.data.libraries.load(HERE+file) as (a,b): b.collections=[name]
    return b.collections[0]
def chapel(x=28.,y=177.,z=-3.):
    c=_bring('chapel.blend','CHAPEL'); s=bpy.context.scene.collection
    if c.name not in s.children: s.children.link(c)
    e=bpy.data.objects.get('CHAPEL_PLACE') or bpy.data.objects.new('CHAPEL_PLACE',None)
    if e.name not in s.objects: s.objects.link(e)
    e.location=(x,y,z); bpy.data.objects['CHAPEL_ROOT'].parent=e; return c
def _hill(x,y):
    """height of the ground of hill.blend"""
    o=bpy.data.objects.get('HILL_GROUND'); hit=o.ray_cast((x,y,300),(0,0,-1)) if o else (False,)
    return hit[1].z if hit[0] else None
def cedars(ground=None,plan=None):
    """copies of the trees at their places; copies share their mesh, so each costs almost nothing in the file"""
    P=_bring('cedar.blend','CEDARS'); s=bpy.context.scene.collection; g=bpy.data.collections.get('CEDARS_PLANTED') or bpy.data.collections.new('CEDARS_PLANTED'); out=[]
    if g.name not in s.children: s.children.link(g)
    for i,(n,x,y,h,turn) in enumerate(plan or PLAN):
        z=ground(x,y) if ground else _hill(x,y)
        if z is None: print('use.cedars: no ground under',n,x,y); z=-5.
        o=P.objects[n].copy(); o.name=f'{n}_{i:02d}'; k=h/o['height_m']; o.location=(x,y,float(z)-.12*k); o.rotation_euler=(0,0,math.radians(turn)); o.scale=(k,)*3; g.objects.link(o); out.append(o)
    return out
def lit(on=True):
    for o in bpy.data.objects:
        if o.name.startswith('CHAPEL_LIGHT_'): o.hide_render=not on
    m=bpy.data.materials['GLOW_CHAPEL']; e=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Emission Strength']; m['full']=m.get('full',e.default_value) or 2.4; e.default_value=m['full'] if on else 0
