import struct
def vlq(b,i):
    v=0
    while True:
        c=b[i]; i+=1; v=(v<<7)|(c&127)
        if c<128: return v,i
def parse(path):
    b=open(path,'rb').read()
    assert b[:4]==b'MThd'
    fmt,ntr,div=struct.unpack('>HHH',b[8:14])
    i=8+struct.unpack('>I',b[4:8])[0]
    tracks=[];tempos=[];sigs=[];keys=[]
    for tn in range(ntr):
        while b[i:i+4]!=b'MTrk': i+=1
        ln=struct.unpack('>I',b[i+4:i+8])[0]; j=i+8; end=j+ln; i=end
        t=0; run=None; on={}; notes=[]; name=''
        while j<end:
            dt,j=vlq(b,j); t+=dt
            st=b[j]
            if st==0xFF:
                typ=b[j+1]; l,k=vlq(b,j+2); data=b[k:k+l]; j=k+l
                if typ==0x51: tempos.append((t,int.from_bytes(data,'big')))
                elif typ==0x58: sigs.append((t,data[0],2**data[1]))
                elif typ==0x59: keys.append((t,int.from_bytes(data[:1],'big',signed=True),data[1]))
                elif typ==3: name=data.decode('latin1')
                continue
            if st in (0xF0,0xF7):
                l,k=vlq(b,j+1); j=k+l; continue
            if st&0x80: run=st; j+=1
            ev=run&0xF0; ch=run&15
            if ev in (0xC0,0xD0): d=(b[j],); j+=1
            else: d=(b[j],b[j+1]); j+=2
            if ev==0x90 and d[1]>0: on.setdefault((ch,d[0]),[]).append(t)
            elif ev==0x80 or (ev==0x90 and d[1]==0):
                k2=(ch,d[0])
                if on.get(k2):
                    s=on[k2].pop(0); notes.append((s,t-s,d[0],ch))
        tracks.append(dict(name=name,notes=sorted(notes)))
    return dict(div=div,tracks=tracks,tempos=sorted(tempos),sigs=sorted(sigs),keys=keys)
