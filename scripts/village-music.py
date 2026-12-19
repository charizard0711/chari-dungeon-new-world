"""Original village loops. Reuse the field orchestration and mastering."""
import runpy
from pathlib import Path
engine=runpy.run_path(str(Path(__file__).with_name('render-deep-music.py')))
for i,(name,key,a,b,c,score) in enumerate([
 ('human',59,'flute','reed','harp',('Waterwheel Waltz',93,6,'3761376V 6347317V','578 942 681 53 759 427 865 52+ | 683 75a 864 792 a85 531 479 +25')),
 ('drake',55,'horn','bow','steel',('Coal and Copper',102,8,'1156417V 6137465V','1535 813 25 683 468 531 797 +25 | 865 813 75a 974 681 638 52 5+9+')),
 ('lunar',62,'reed','flute','harp',('Lantern Petals',76,6,'17654151 47163571','125 754 81 52 458 521 275 81 | 458 975 825 68 758 52 742 81')),
 ('prism',64,'bell','flute','keys',('First Light over Glass',86,8,'6371637V 4367145V','681a 975 429 853 368 75a 974 +52 | 68b 975 8a8 742 358 64 592 5+')),
 ('shade',57,'bow','duduk','bell',('Violet Watch',72,6,'1473651V 4615734V','315 684 74 537 863 52 318 +5 | 468 a86 853 592 74 a75 486 52+'))
],31):
 engine['SUITES'][i]=(name,None,key,a,b,c,score,None)
 engine['render'](i,False)
