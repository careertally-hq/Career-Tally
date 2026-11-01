// Synthetic in-memory data access. NOT database RLS or production security.
export function createTenantScopedStore({records=[]}={}) {
  const privateRows=new Map(records.map(r=>[r.id,structuredClone(r)]));
  return Object.freeze({
    getForPrincipal(principal,id) {
      if(!principal || typeof principal.tenant_id!=='string' || !principal.tenant_id ||
         typeof principal.id!=='string' || !principal.id ||
         typeof id!=='string' || !id) return null;
      const row=privateRows.get(id);
      if(!row || row.tenant_id!==principal.tenant_id || row.owner_id!==principal.id) return null;
      return structuredClone(row);
    }
  });
}
