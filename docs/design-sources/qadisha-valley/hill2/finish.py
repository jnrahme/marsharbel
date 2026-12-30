"""finish.py : how the finished pictures are rendered so that the near slope looks photographed and not brushed.
    import finish; finish.picture('wide','day','/path/out.png', samples=400)            # instead of the rendering in bake.picture
1. rendered 1.5 times larger with a sharper filter and reduced with Lanczos, 2. on the near things (nearer than 330 m) part of the picture without denoising is mixed back in, 3. one fine grain over the whole picture, so that near and far have the same surface.
The mixing happens in the compositor group LENS of light.py, before the glare, so the exposure and the look stay those of light.py."""
import bpy, numpy as np, os, frame, OpenImageIO as oiio
NEAR=330.
def raw(share=.30):
    """puts the mixing before the glare of LENS (light.set_hour makes that group); share 0 takes it out of action"""
    s=bpy.context.scene; v=s.view_layers[0]; v.use_pass_z=True; v.cycles.denoising_store_passes=True; g=s.compositing_node_group
    if g is None: return
    n=g.nodes; r=next(x for x in n if x.type=='R_LAYERS'); q=n['GLARE']; m=n.get('RAW')
    if m is None:
        m=n.new('ShaderNodeMix'); m.name='RAW'; m.data_type='RGBA'; lt=n.new('ShaderNodeMath'); lt.operation='LESS_THAN'; lt.inputs[1].default_value=NEAR; k=n.new('ShaderNodeMath'); k.name='RAW_SHARE'; k.operation='MULTIPLY'; g.links.new(r.outputs['Depth'],lt.inputs[0]); g.links.new(lt.outputs[0],k.inputs[0]); g.links.new(k.outputs[0],m.inputs[0]); g.links.new(r.outputs['Image'],m.inputs[6]); g.links.new(r.outputs['Noisy Image'],m.inputs[7]); g.links.new(m.outputs[2],q.inputs['Image'])
    n['RAW_SHARE'].inputs[1].default_value=share
def reduce(src,w,h,grain=.012,seed=1):
    """16 bit picture to w x h with Lanczos, and the grain"""
    a=oiio.ImageBuf(src); b=oiio.ImageBufAlgo.resize(a,'lanczos3',roi=oiio.ROI(0,w,0,h,0,1,0,3)); x=b.get_pixels(oiio.FLOAT).reshape(h,w,3)
    if grain:
        r=np.random.default_rng(seed); n=r.normal(size=(h,w)).astype(np.float32); p=np.pad(n,1,'wrap'); n=.60*n+.10*(p[:-2,1:-1]+p[2:,1:-1]+p[1:-1,:-2]+p[1:-1,2:]); n/=n.std(); L=x@np.array((.299,.587,.114),np.float32); x=x+(n*grain*(.45+1.1*np.sqrt(np.clip(L,0,1))*(1-.45*np.clip(L,0,1))))[...,None]*np.array((1.,.97,1.05),np.float32)
    return np.clip(x,0,1)
def picture(cam,hour,out,samples=400,scale=1.,over=1.5,share=.30,grain=.012,fw=1.1,threshold=.01,crop=None):
    """renders what set_hour has prepared. crop: x0,x1,y0,y1 in parts of the picture"""
    s=bpy.context.scene; c=s.cycles; i=s.render.image_settings; frame.aim(cam,scale*over); w,h=[int(v*scale) for v in frame.CAMS[cam][:2]]; keep=(c.samples,c.adaptive_threshold,c.filter_width); c.samples=samples; c.use_adaptive_sampling=True; c.adaptive_threshold=threshold; c.use_denoising=True; c.pixel_filter_type='BLACKMAN_HARRIS'; c.filter_width=fw; raw(share)
    if hasattr(i,'media_type'): i.media_type='IMAGE'
    i.file_format='PNG'; i.color_mode='RGB'; i.color_depth='16'; tmp=out+'.big.png'; s.render.filepath=tmp; s.render.use_border=s.render.use_crop_to_border=crop is not None
    if crop: s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=crop[0],crop[1],1-crop[3],1-crop[2]
    bpy.ops.render.render(write_still=True); a=oiio.ImageBuf(tmp).spec(); x=reduce(tmp,round(a.width/over),round(a.height/over),grain,{'dawn':1,'day':2,'evening':3,'night':4}.get(hour,5)); os.remove(tmp); c.samples,c.adaptive_threshold,c.filter_width=keep; q=np.clip(x*255+.5,0,255).astype(np.uint8); o=oiio.ImageOutput.create(out); sp=oiio.ImageSpec(q.shape[1],q.shape[0],3,'uint8'); sp.attribute('Compression','jpeg:93'); o.open(out,sp); o.write_image(np.ascontiguousarray(q)); o.close(); return out
