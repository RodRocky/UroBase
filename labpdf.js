/* UroBase – leitor de PDF de exames (TESTE, só chefe).
   Tudo roda no aparelho: o PDF não é enviado a lugar nenhum nem gravado.
   pdf.js hospedado no próprio app (vendor/pdfjs). */
(function(g){
  const semAc=s=>String(s||"").normalize("NFD").replace(/[̀-ͯ]/g,"").toUpperCase();
  const numBR=s=>{ if(s==null) return NaN; let t=String(s).trim();
    if(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t=t.replace(/\./g,"");
    return parseFloat(t.replace(",",".")); };
  const NUM="(\\d+(?:[.,]\\d+)*)";

  /* títulos de seção conhecidos -> chave interna */
  const SECS=[
    [/^HEMOGRAMA/,"hemo"],[/^SODIO\b/,"na"],[/^POTASSIO\b/,"k"],[/^CREATININA\b/,"cr"],[/^UREIA\b/,"ur"],
    [/^(PROTEINA C REATIVA|PCR\b)/,"pcr"],[/^(LACTATO|ACIDO LATICO)/,"lact"],
    [/^GASOMETRIA/,"gaso"],[/^(TEMPO DE PROTROMBINA|TP\b|TAP\b|COAGULOGRAMA)/,"tp"],
    [/^(TEMPO DE TROMBOPLASTINA|TTPA|KTTP|TTP\b)/,"ttpa"],
    [/^(URINA DE ROTINA|URINA TIPO|EAS\b|SUMARIO DE URINA)/,"eas"],
    [/^UROCULTURA/,"urocult"],[/^HEMOCULTURA/,"hemocult"]
  ];
  const NOMES={hb:"Hemoglobina",leuc:"Leucócitos",plaq:"Plaquetas",cr:"Creatinina",ur:"Ureia",na:"Sódio",k:"Potássio",lact:"Lactato",pcr:"PCR",tp:"TAP",inr:"INR",ttpa:"TTPa",ph:"pH venoso"};

  function parse(lines){
    const out=[], ign=[], cult=[], cults=[]; let sec=null, pend=[], cpend=[], cur=null, nomeAtb="", paciente="", nasc="", same="", visto={};
    const push=(k,v,u,orig)=>{ if(isNaN(v)) return; pend.push({k,v,u:u||"",orig}); };
    for(const raw of lines){
      const line=raw.replace(/\s+/g," ").trim(); if(!line) continue;
      const L=semAc(line);
      let m;
      /* SAME (no MV a "Matrícula"/prontuário é o SAME); nunca o nº de atendimento */
      if(!same&&(m=L.match(/(?:^|[^A-Z])(?:SAME|PRONTUARIO|MATRICULA)\s*(?:N[O.\u00BA\u00B0]*\s*)?[:.-]?\s*(\d{3,12})\b/))) same=m[1];
      if((m=L.match(/^PACIENTE:\s*(.+)$/))){ if(!paciente) paciente=line.replace(/^paciente:\s*/i,"").replace(/\s+(SAME|PRONTU[AÁ]RIO|MATR[IÍ]CULA|ATENDIMENTO|DATA|SEXO|IDADE|REGISTRO|CNS)\b.*$/i,"").trim(); continue; }
      if((m=line.match(/Data\s+Nascimento:\s*(\d{2}\/\d{2}\/\d{4})/i))){ nasc=nasc||m[1]; }
      if((m=L.match(/^DATA DE COLETA:\s*(\d{2})\/(\d{2})\/(\d{4})\D+(\d{1,2}):(\d{2})/))){
        const dt=`${m[3]}-${m[2]}-${m[1]}T${m[4].padStart(2,"0")}:${m[5]}`;
        pend.forEach(x=>out.push({...x,coleta:dt})); pend=[]; cpend.forEach(c=>cults.push({...c,coleta:dt})); cpend=[]; cur=null; continue; }
      const s=SECS.find(([re])=>re.test(L));
      if(s&&!L.includes(":")&&L.length<90){
        sec=s[1]; if(sec==="urocult"||sec==="hemocult"){ cur={tipo:sec,status:null,germe:"",ufc:"",atb:[],resist:[]}; cpend.push(cur); nomeAtb=""; } if(sec==="eas"||sec==="urocult"||sec==="hemocult"){ if(!visto[sec]){ (sec==="eas"?ign:cult).push(sec==="eas"?"Urina de rotina (EAS)":sec==="urocult"?"Urocultura":"Hemocultura"); visto[sec]=1; } } continue; }
      if(sec==="hemo"){
        if((m=L.match(new RegExp("^HEMOGLOBINA\\s+"+NUM)))) push("hb",numBR(m[1]),"g/dL",line);
        else if((m=L.match(new RegExp("^LEUCOCITOS\\s+"+NUM)))) push("leuc",numBR(m[1]),"",line);
        else if((m=L.match(new RegExp("^PLAQUETAS\\s+"+NUM)))) push("plaq",numBR(m[1]),"",line);
        continue; }
      if(sec==="tp"||sec==="ttpa"){
        /* valor do paciente em segundos (nunca o controle/normal nem a relação); INR do TAP */
        if(sec==="tp"&&(m=L.match(new RegExp("\\b(INR|RNI)\\b[^\\d]{0,12}"+NUM)))){ push("inr",numBR(m[2]),"",line); continue; }
        if(/CONTROLE|NORMAL|REFERENCIA|RELACAO|ATIVIDADE|%/.test(L)) continue;
        if(!pend.some(x=>x.k===sec)&&(m=L.match(new RegExp("^(?:TEMPO(?: DO PACIENTE)?|PACIENTE|RESULTADO|TAP|TP|TTPA|KTTP)\\b[^\\d]{0,20}"+NUM+"\\s*(?:S|SEG|SEGUNDOS)\\b")))) push(sec,numBR(m[1]),"s",line);
        continue; }
      if(sec==="gaso"){
        if((m=L.match(new RegExp("^PH\\b[^\\d]{0,6}"+NUM)))) push("ph",numBR(m[1]),"",line);
        else if((m=L.match(new RegExp("^(LACTATO|ACIDO LATICO)\\b[^\\d]{0,6}"+NUM)))) push("lact",numBR(m[2]),"",line);
        continue; }
      if((sec==="urocult"||sec==="hemocult")&&cur){
        if((m=L.match(/^RESULTADO\s*:?\s*(POSITIV|NEGATIV)/))){ cur.status=m[1]==="POSITIV"?"Positiva":"Negativa"; continue; }
        if(/NAO HOUVE CRESCIMENTO|SEM CRESCIMENTO|AUSENCIA DE CRESCIMENTO/.test(L)){ cur.status=cur.status||"Negativa"; continue; }
        if((m=line.match(/^(?:germe|microrganismo|microorganismo|organismo)\s*:\s*(.+)$/i))){ cur.germe=m[1].trim(); if(!cur.status) cur.status="Positiva"; continue; }
        if((m=line.match(/^(?:col[oô]nia|contagem)\s*:\s*(.+)$/i))){ cur.ufc=m[1].trim(); continue; }
        if(/\bESBL\b/.test(L)&&!cur.resist.includes("ESBL")) cur.resist.push("ESBL");
        if(/CARBAPENEMASE|\bKPC\b|\bNDM\b/.test(L)&&!cur.resist.includes("Carbapenemase (KPC/NDM)")) cur.resist.push("Carbapenemase (KPC/NDM)");
        if(/^(METODO|NOTA|S - |I - |R - |RESPONSAVEL|NUCLEO|ANTIMICROBIANOS|MATERIAL)/.test(L)){ nomeAtb=""; continue; }
        const R_=x=>/AUMENTANDO|EXPOSICAO/.test(L)?"I":x==="SENSIVEL"?"S":x==="RESISTENTE"?"R":"I";  /* S = sensível, dose padrão; I = sensível aumentando exposição */
        if((m=L.match(/^([A-Z][A-Z0-9 \/+\-]*?)\s+(SENSIVEL|RESISTENTE|INTERMEDIARIO)\b/))){ cur.atb.push({n:m[1].trim(),r:R_(m[2]),orig:line}); nomeAtb=""; continue; }
        if((m=L.match(/^(SENSIVEL|RESISTENTE|INTERMEDIARIO)\b/))&&nomeAtb){ cur.atb.push({n:nomeAtb,r:R_(m[1]),orig:line}); nomeAtb=""; continue; }
        if(/^[A-Z][A-Z \/+\-]{2,40}$/.test(L.trim())){ if(!nomeAtb) nomeAtb=L.trim().replace(/[\s+\/-]+$/,""); continue; }
        continue; }
      if(sec==="eas"||sec==="urocult"||sec==="hemocult") continue;
      if(sec&&(m=L.match(new RegExp("^RESULTADO\\s*:?\\s*"+NUM+"\\s*([^\\s]+)?")))){
        let v=numBR(m[1]); const u=(line.match(/resultado\s*:?\s*[\d.,]+\s*(\S+)?/i)||[])[1]||"";
        if(sec==="pcr"&&/mg\/dl/i.test(u)) v=Math.round(v*10*10)/10; /* app usa mg/L */
        push(sec,v,u,line); sec=null; continue; }
    }
    /* sem "Data de Coleta" no fim: fica sem data */
    pend.forEach(x=>out.push({...x,coleta:null})); cpend.forEach(c=>cults.push({...c,coleta:null}));
    /* fica o mais recente de cada exame */
    const por={}; out.forEach(x=>{ const a=por[x.k]; if(!a||String(x.coleta||"")>String(a.coleta||"")) por[x.k]=x; });
    const itens=Object.values(por);
    const coletas=[...new Set(itens.map(x=>x.coleta).filter(Boolean))].sort();
    /* cultura mais recente de cada tipo, só as que têm resultado */
    const cpor={}; cults.filter(c=>c.status).forEach(c=>{ const a=cpor[c.tipo]; if(!a||String(c.coleta||"")>String(a.coleta||"")) cpor[c.tipo]=c; });
    return {paciente,nasc,same,itens,coletas,ignorados:ign,culturas:cult,cults:Object.values(cpor),nomes:NOMES};
  }

  /* reconstrói linhas a partir das posições do texto (cada página) */
  function linhas(items){
    const rows=[];
    items.filter(i=>i.str!=null).forEach(i=>{ const y=i.transform[5], x=i.transform[4];
      let r=rows.find(r=>Math.abs(r.y-y)<=2.5); if(!r){r={y,its:[]};rows.push(r);} r.its.push({x,w:i.width||0,s:i.str}); });
    rows.sort((a,b)=>b.y-a.y);
    return rows.map(r=>{ r.its.sort((a,b)=>a.x-b.x); let t="", end=null;
      r.its.forEach(it=>{ if(end!=null){ const gap=it.x-end; t+=gap>8?"   ":gap>1.2?" ":""; } t+=it.s; end=it.x+it.w; }); return t; });
  }

  let pdfjs=null;
  async function carregar(){
    if(pdfjs) return pdfjs;
    pdfjs=await import("./vendor/pdfjs/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc=new URL("./vendor/pdfjs/pdf.worker.min.mjs",location.href).href;
    return pdfjs;
  }
  async function textoPDF(buf,lib){
    const doc=await lib.getDocument({data:buf,isEvalSupported:false,disableFontFace:true,useSystemFonts:false}).promise;
    const all=[];
    for(let n=1;n<=doc.numPages;n++){ const pg=await doc.getPage(n); const tc=await pg.getTextContent(); all.push(...linhas(tc.items)); }
    await doc.destroy();
    return all;
  }
  async function read(file){
    if(!file) throw new Error("Nenhum arquivo");
    if(file.size>15*1024*1024) throw new Error("PDF grande demais");
    const buf=new Uint8Array(await file.arrayBuffer());
    const lib=await carregar();
    const ls=await textoPDF(buf,lib);
    if(!ls.join("").trim()) throw new Error("O PDF não tem texto (parece imagem escaneada)");
    return parse(ls);
  }
  g.LabPDF={parse,linhas,textoPDF,read,_numBR:numBR};
})(typeof window!=="undefined"?window:globalThis);
