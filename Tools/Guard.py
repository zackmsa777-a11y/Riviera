"""Set all hard roadside rocks behind the contact envelope, retaining the talus below it."""
from Clearance import *
import os
os.environ['OPENBLAS_NUM_THREADS']='1'
for group in ['Ledge0','Ledge1','Ledge2','Ledge3','Ochre','rock','Chips']:
    f=files/('Detail_'+group+'.rix')
    a=np.fromfile(f,dtype='<f4').reshape(-1,11)
    for attempt in range(5):
        report=clear(group)
        if not report or min(report)[0]>8.174:break
        moved=0
        for d,j,s,g,h in report:
            if d<8.192:
                extra=(8.211-d)*np.sign(g)*100.
                a[j,0]-=math.sin(axis(s))*extra
                a[j,1]+=math.cos(axis(s))*extra
                moved+=1
        print('relocated',moved,'instances')
        a.tofile(f)
    else: raise ValueError('Ground transition for '+group)
