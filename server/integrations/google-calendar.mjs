export function createGoogleCalendarAdapter({clientId,clientSecret}){
  const configured=Boolean(clientId&&clientSecret);
  return {
    status(){return {configured,provider:'google-calendar',writesEnabled:false};},
    async connect(){return {status:'not_implemented',error:'OAuth de Google Calendar no está implementado.'};},
    async syncConfirmedPlan({planStatus}){
      if(planStatus!=='confirmed')return {status:'blocked',error:'La familia debe confirmar el calendario primero.'};
      if(!configured)return {status:'unconfigured',error:'Faltan credenciales OAuth de Google.'};
      return {status:'not_implemented',error:'El adaptador OAuth y la escritura idempotente aún requieren implementación.'};
    },
    async disconnect(){return {status:'not_implemented',error:'La desconexión OAuth aún requiere implementación.'};},
  };
}
