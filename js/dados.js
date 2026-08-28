/*
  Valieri Odontologia — dados da clínica.

  Único arquivo que precisa ser editado para trocar telefone, endereço ou
  medição. Os dois números abaixo são os que estão publicados hoje no site
  antigo da clínica e no Google.

  O que NÃO está aqui, de propósito: o nome do profissional e o número do CRO.
  Eles ficam escritos no index.html porque a Resolução CFO-196/2019 exige que
  apareçam na publicidade — e isso não pode depender de um script carregar.
*/
window.VALIERI = {

  /* Só dígitos: país + DDD + número. Sai daqui todo link de conversa. */
  whatsapp: '5567999316023',
  telefone: '556733210406',

  recado: 'Olá! Vim pelo site e gostaria de agendar uma avaliação.',

  /*
    Cada serviço abre a conversa já dizendo do que se trata. É a diferença
    entre a recepção receber "oi" e receber "quero avaliar um implante".
  */
  recadoServico: 'Olá! Vim pelo site e gostaria de saber sobre ',

  /* Deixe vazio e nenhum script de terceiro entra na página. Preenchendo com
     o domínio, o main.js carrega o Plausible e passa a registrar cada clique
     de WhatsApp como o evento `zap`. */
  medicao: { plausivel: '' }
};
