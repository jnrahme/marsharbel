#!/bin/bash
# proofs.sh : the final pictures of the hillside, one after the other (about 6 to 12 minutes). Started with away.sh
D=/marsharbel-work/Motion-2026-12-29/terrain/hill2; B="/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python $D/proof.py --"
$B hours=evening,night cams=wide,tall scale=1 spp=320 thr=.01 lamps=1 out=proof/hill
$B hours=dawn,day cams=wide,tall scale=1 spp=320 thr=.01 lamps=0 out=proof/hill
$B hours=night cams=wide,tall scale=1 spp=400 thr=.006 only=1 valley=0 out=proof/lanterns-only
