/* UroBase – leitor da ficha "Pedido de parecer em Urologia" (PDF preenchível, campos com nome fixo).
   Sem IA: só lê os valores dos campos do formulário. O mesmo código roda no app (teste) e no servidor (Node).
   Entrada: objeto {nomeDoCampo: valor} (texto; caixas marcadas = true; opções = "sim"/"nao"/"na").
   Saída: {ok, pedido, faltam:[...], alertas:[...]} */
(function(g){
  const T=v=>v==null?"":String(v).replace(/\s+/g," ").trim();
  const on=v=>v===true||/^(yes|sim|on|true|1|x)$/i.test(String(v||"").replace(/^\//,""));
  const opt=v=>String(v||"").replace(/^\//,"").toLowerCase();
  const dataISO=s=>{ const m=T(s).match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/); if(!m) return ""; const a=m[3].length===2?"20"+m[3]:m[3]; return `${a}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`; };
  const horaHM=s=>{ const m=T(s).match(/(\d{1,2})[:h](\d{2})/); return m?`${m[1].padStart(2,"0")}:${m[2]}`:""; };
  const dataHoraISO=s=>{ const d=dataISO(s); if(!d) return ""; const h=horaHM(T(s).slice(8))||"00:00"; return `${d}T${h}`; };
  const Q1={q1_instab:"Instabilidade, sepse ou rebaixamento",q1_hematuria:"Hematúria grave",q1_torcao:"Torção < 24 h",q1_anuria:"Anúria",q1_infeccao:"Infecção em rim único/transplante/oncológico",
    q1_hidro_febre:"Hidronefrose com febre/pielonefrite",q1_abscesso:"Abscesso renal/perirrenal",q1_calculo_grave:"Cálculo bilateral/rim único/IRA",q1_falha_sondagem:"Falha de sondagem fora do horário",q1_outros:"Priapismo/Fournier/parafimose/fratura/trauma"};
  const Q13={q13_rim_unico:"Rim único",q13_transplante:"Transplante renal",q13_cancer:"Câncer",q13_dj_nefrostomia:"Duplo J ou nefrostomia",q13_cirurgia_previa:"Cirurgia urológica prévia"};
  function lerFicha(F){
    F=F||{}; const f=k=>T(F[k]);
    if(!("pac_nome" in F)&&!("origem" in F)) return {ok:false,erro:"Este PDF não é a ficha preenchível de pedido de parecer (sem os campos do formulário). Ficha escaneada ou impressa não é lida."};
    const p={origem:f("origem"),data:dataISO(f("ped_data")),hora:horaHM(f("ped_hora")),medico:f("med_nome"),crm:f("med_crm"),tel:f("med_tel"),
      nome:f("pac_nome"),nasc:dataISO(f("pac_nasc")),sexo:f("pac_sexo"),prontOrig:f("pac_pront"),cns:f("pac_cns"),
      setor:f("obs_setor"),leito:f("obs_leito"),obsDesde:dataHoraISO(f("obs_desde")),duvida:f("duvida"),queixa:f("queixa"),meds:f("meds"),atb:f("atb"),sonda:f("sondagem"),comorb:f("comorb"),
      anticoag:opt(F.q12_anticoag)==="sim"?(f("anticoag_qual")||"Sim (não especificado)"):opt(F.q12_anticoag)==="nao"?"Não":"",
      cond13:Object.keys(Q13).filter(k=>on(F[k])).map(k=>Q13[k]),cond13det:f("q13_detalhes"),
      gest:({na:"Não se aplica",nao:"Não",sim:"Sim"})[opt(F.q14_gestante)]||"",
      sv:{pa:f("sv_pa"),fc:f("sv_fc"),fr:f("sv_fr"),t:f("sv_temp"),sat:f("sv_sat"),dor:f("sv_dor"),diur:f("sv_diurese"),horas:f("sv_diurese_h"),hora:horaHM(f("sv_hora")),consc:f("sv_consciencia")},
      exfis:f("exame_fisico"),
      lab:{data:dataHoraISO(f("lab_data")||f("lab_data_hemo")||f("lab_data_bioq")),hb:f("lab_hb"),ht:f("lab_ht"),leuc:f("lab_leuc").replace(/\./g,""),plaq:f("lab_plaq").replace(/\./g,""),cr:f("lab_cr"),crb:f("lab_cr_basal"),ur:f("lab_ureia"),na:f("lab_na"),k:f("lab_k"),
        pcr:f("lab_pcr"),lact:f("lab_lactato"),inr:(f("lab_coag").match(/INR\s*([\d.,]+)/i)||[])[1]||"",coag:f("lab_coag"),bhcg:f("lab_bhcg"),eas:f("lab_eas"),urocult:({sim:"Sim",nao:"Não"})[opt(F.q17_urocultura)]||""},
      img:{tipo:f("img_tipo"),data:dataISO(f("img_data")),laudo:""},hd:f("hipotese"),
      triagem:{q1:Object.keys(Q1).filter(k=>on(F[k])).map(k=>Q1[k]),q1r:opt(F.q1_resposta),q2r:opt(F.q2_resposta),q3r:opt(F.q3_resposta)}};
    const faltam=[]; [["origem","Unidade de origem"],["med_nome","Médico solicitante"],["med_crm","CRM"],["med_tel","Telefone da unidade"],["pac_nome","Nome do paciente"],["pac_nasc","Data de nascimento"],["pac_cns","Cartão SUS"],
      ["duvida","Dúvida (pergunta 8)"],["queixa","Queixa e início"],["sv_pa","Pressão arterial"],["sv_fc","Frequência cardíaca"],["sv_temp","Temperatura"],["lab_cr","Creatinina"],["lab_hb","Hemoglobina"],["hipotese","Hipótese diagnóstica"]].forEach(([k,n])=>{ if(!f(k)) faltam.push(n); });
    if(!opt(F.q12_anticoag)) faltam.push("Anticoagulante (pergunta 12)");
    if(f("img_tipo")&&!f("img_data")) faltam.push("Data da imagem");
    const alertas=[];
    if(p.triagem.q1.length) alertas.push("A unidade marcou sinal de gravidade na pergunta 1 ("+p.triagem.q1.join(", ")+"): o caso deveria ter sido discutido por telefone com o plantão.");
    if(p.gest==="Sim") alertas.push("Paciente gestante: o HBDF não é referência (HRAN, HUB ou HRSM).");
    if(p.triagem.q2r==="sim") alertas.push("A unidade respondeu SIM na pergunta 2: o caso tinha outra orientação (urologia de origem, TC no HRSM ou SISREG).");
    return {ok:true,pedido:p,faltam,alertas};
  }
  const api={lerFicha,dataISO,horaHM};
  if(typeof module!=="undefined"&&module.exports) module.exports=api; else g.PextParse=api;
})(typeof window!=="undefined"?window:globalThis);
