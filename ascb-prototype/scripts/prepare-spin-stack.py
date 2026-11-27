"""Create display-only WebP planes; original intensities are not modified on disk."""
import sys,json
from pathlib import Path
import numpy as np
import tifffile
from PIL import Image,ImageDraw
source=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
with tifffile.TiffFile(source) as tif:
 assert tif.series[0].axes=='ZCYX' and tif.series[0].shape[:2]==(83,3)
 ranges=np.array(tif.imagej_metadata['Ranges']).reshape(3,2)
 indices=list(range(0,83,2));frames=[]
 for z in indices:
  channels=[]
  for c in range(3):
   raw=tif.pages[z*3+c].asarray()
   small=np.array(Image.fromarray(raw.astype(np.float32)).resize((512,512),Image.Resampling.BOX))
   channels.append(np.uint8(np.clip((small-ranges[c,0])/(ranges[c,1]-ranges[c,0]),0,1)*255))
  rgb=np.stack(channels,axis=-1);frames.append(rgb)
  Image.fromarray(np.concatenate(channels,axis=1)).save(out/f'z{z:03}.webp',quality=88,method=6)
  print(z,flush=True)
 meta={'width':512,'height':512,'sourceWidth':2048,'sourceHeight':2048,'sourceSlices':83,'sourceZStepUm':0.2,'zIndices':indices,'zStepUm':0.4,'spanUm':16.4,'fieldWidthUm':2048*32/4923077*10000,'channelNames':['AF568 · phalloidin','AF488 · WGA','DAPI'],'ranges':ranges.tolist(),'encoding':'Three grayscale channel tiles side by side; 8-bit fixed linear display ranges, WebP quality 88. No RGB channel packing or chroma mixing. Not quantitative data.','sourceName':source.name}
 (out/'metadata.json').write_text(json.dumps(meta,indent=2))
 mip=np.max(frames,axis=0)
 Image.fromarray(np.concatenate([mip[:,:,c] for c in range(3)],axis=1)).save(out/'projection.webp',quality=90,method=6)
 # Local QA sheet only, not a web asset.
 mid=frames[21];sheet=Image.new('RGB',(768,280));draw=ImageDraw.Draw(sheet)
 for c,name in enumerate(meta['channelNames']):
  im=Image.fromarray(mid[:,:,c]).resize((256,256));sheet.paste(im,(c*256,24));draw.text((c*256+8,6),name,fill='white')
 sheet.save('/tmp/spin-channel-check.png')
 print('Web assets bytes',sum(p.stat().st_size for p in out.iterdir()))
