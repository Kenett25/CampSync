export function createWebSearchProvider({provider,apiKey}){
  const configured=Boolean(provider&&apiKey);
  return {
    status(){return {configured,provider:provider||null};},
    async search(){return {status:'unconfigured',sources:[],error:configured?'Proveedor de búsqueda pendiente de implementar.':'La búsqueda web no está configurada.'};},
  };
}
