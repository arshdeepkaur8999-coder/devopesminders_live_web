import json, pathlib, subprocess, tempfile, hashlib
base=pathlib.Path(__file__).resolve().parent.parent
out=base/'public/voice-demo'
texts=json.loads((base/'scripts'/'voice-demo-answer-texts.json').read_text())
out.mkdir(parents=True,exist_ok=True)
rate=16000
manifest={}
# The same public company text is synthesized in two distinct offline voices.
for name, voice in [('demo-bright','slt'), ('demo-deep','rms')]:
    clips={}
    pcm=bytearray()
    with tempfile.TemporaryDirectory() as tmp:
        f=pathlib.Path(tmp)/'speech.txt'
        for text in texts:
            f.write_text(text.replace('DevOpsMinders','DevOps Minders').replace('RAG','R A G').replace('LLM','L L M'),encoding='utf8')
            samples=subprocess.check_output(['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-f','lavfi','-i',f'flite=voice={voice}:textfile={f}','-ar',str(rate),'-ac','1','-f','s16le','-'])
            if len(samples)<rate*2: raise RuntimeError('Speech unexpectedly empty')
            start=len(pcm)/(2*rate)
            pcm.extend(samples)
            # An intentional gap keeps neighbouring utterances distinct during media playback.
            end=len(pcm)/(2*rate)+0.08
            pcm.extend(b'\x00'*(int(1.25*rate)*2))
            clips[text]=[round(start,3),round(end,3)]
    file=out/(name+'.mp3')
    subprocess.run(['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y','-f','s16le','-ar',str(rate),'-ac','1','-i','-','-codec:a','libmp3lame','-b:a','24k','-write_xing','1',str(file)],input=pcm,check=True)
    manifest[name]={'url':'/voice-demo/'+file.name,'clips':clips}
    print(name, 'seconds', round(len(pcm)/(2*rate),1), 'bytes', file.stat().st_size)
(base/'src/components/home/browserVoiceAudio.js').write_text('/* Offline-synthesized company answer audio cache. */\nexport const BUNDLED_VOICES = '+json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
