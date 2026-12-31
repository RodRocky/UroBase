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
  // Ficha v4 (antes de 21/12/2026) tinha nomes automáticos cb_N/tx_N: converte para os nomes fixos.
  const LEGADO={"cb_1":"q1_instab","cb_2":"q1_hematuria","cb_3":"q1_torcao","cb_4":"q1_anuria","cb_5":"q1_infeccao","cb_6":"q1_hidro_febre","cb_7":"q1_abscesso","cb_8":"q1_calculo_grave","cb_9":"q1_falha_sondagem","cb_10":"q1_outros","cb_11":"q2_calculo48h","cb_12":"q2_sem_imagem","cb_13":"q2_sondagem_hematuria","cb_14":"q2_nao_complicado","tx_15":"origem","tx_16":"ped_data","tx_17":"ped_hora","tx_18":"med_nome","tx_19":"med_crm","tx_20":"med_tel","tx_21":"pac_nome","tx_22":"pac_nasc","tx_23":"pac_sexo","tx_24":"pac_pront","tx_25":"pac_cns","tx_26":"obs_setor","tx_27":"obs_leito","tx_28":"obs_desde","tx_29":"duvida","tx_30":"queixa","tx_31":"meds","tx_32":"atb","tx_33":"sondagem","tx_34":"comorb","tx_35":"anticoag_qual","cb_36":"q13_rim_unico","cb_37":"q13_transplante","cb_38":"q13_cancer","cb_39":"q13_dj_nefrostomia","cb_40":"q13_cirurgia_previa","tx_41":"q13_detalhes","tx_42":"sv_pa","tx_43":"sv_fc","tx_44":"sv_fr","tx_45":"sv_temp","tx_46":"sv_sat","tx_47":"sv_dor","tx_48":"sv_diurese","tx_49":"sv_diurese_h","tx_50":"sv_hora","tx_51":"sv_consciencia","tx_52":"exame_fisico","tx_53":"lab_data","tx_54":"lab_hb","tx_55":"lab_ht","tx_56":"lab_leuc","tx_57":"lab_plaq","tx_58":"lab_data_hemo","tx_59":"lab_cr","tx_60":"lab_cr_basal","tx_61":"lab_ureia","tx_62":"lab_na","tx_63":"lab_k","tx_64":"lab_data_bioq","tx_65":"lab_pcr","tx_66":"lab_lactato","tx_67":"lab_coag","tx_68":"lab_bhcg","tx_69":"lab_data_outros","tx_70":"lab_eas","tx_71":"img_tipo","tx_72":"img_data","tx_73":"hipotese","tx_74":"sol_assinatura","tx_75":"sol_data","tx_76":"sol_hora","tx_77":"resp_urologista","tx_78":"resp_crm","tx_79":"resp_data","tx_80":"resp_hora","tx_81":"resp_enc_data","tx_82":"resp_enc_hora","tx_83":"resp_local","tx_84":"resp_trazer","tx_85":"resp_conduta"};
  function normalizar(F){ F=F||{}; if(("pac_nome" in F)||!("tx_21" in F)) return F; const o={}; for(const k in F) o[LEGADO[k]||k]=F[k]; return o; }
  function lerFicha(F){
    F=normalizar(F); const f=k=>T(F[k]);
    if(!("pac_nome" in F)&&!("origem" in F)) return {ok:false,erro:"Este PDF não é a ficha preenchível de pedido de parecer (sem os campos do formulário). Ficha escaneada ou impressa não é lida."};
    const p={origem:f("origem"),data:dataISO(f("ped_data")),hora:horaHM(f("ped_hora")),medico:f("med_nome")||f("sol_assinatura"),crm:f("med_crm"),tel:f("med_tel"),
      /* ficha nova (30/12): sem seção do médico; pac_nome = iniciais; pac_pront = SAME/SES */
      ini:!("med_nome" in F),nome:f("pac_nome"),nasc:dataISO(f("pac_nasc")),sexo:f("pac_sexo"),prontOrig:f("pac_pront"),cns:f("pac_cns"),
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
    const nova=!("med_nome" in F), faltam=[]; [["origem","Unidade de origem"],...(nova?[["sol_assinatura","Assinatura e carimbo (ou nome e CRM)"],["med_tel","Telefone da unidade"],["pac_nome","Iniciais do paciente"]]:[["med_nome","Médico solicitante"],["med_crm","CRM"],["med_tel","Telefone da unidade"],["pac_nome","Nome do paciente"]]),["pac_nasc","Data de nascimento"],["pac_cns","Cartão SUS"],
      ["duvida","Dúvida (pergunta 8)"],["queixa","Queixa e início"],["sv_pa","Pressão arterial"],["sv_fc","Frequência cardíaca"],["sv_temp","Temperatura"],["lab_cr","Creatinina"],["lab_hb","Hemoglobina"],["hipotese","Hipótese diagnóstica"]].forEach(([k,n])=>{ if(!f(k)) faltam.push(n); });
    if(!opt(F.q12_anticoag)) faltam.push("Anticoagulante (pergunta 12)");
    if(f("img_tipo")&&!f("img_data")) faltam.push("Data da imagem");
    const alertas=[];
    if(p.triagem.q1.length) alertas.push("A unidade marcou sinal de gravidade na pergunta 1 ("+p.triagem.q1.join(", ")+"): o caso deveria ter sido discutido por telefone com o plantão.");
    if(p.gest==="Sim") alertas.push("Paciente gestante: o HBDF não é referência (HRAN, HUB ou HRSM).");
    if(p.triagem.q2r==="sim") alertas.push("A unidade respondeu SIM na pergunta 2: o caso tinha outra orientação (urologia de origem, TC no HRSM ou SISREG).");
    return {ok:true,pedido:p,faltam,alertas};
  }
  const api={lerFicha,normalizar,dataISO,horaHM};
  if(typeof module!=="undefined"&&module.exports) module.exports=api; else g.PextParse=api;
})(typeof window!=="undefined"?window:globalThis);
