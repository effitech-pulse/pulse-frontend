/** Retired Connector bookmarks resolve to the ordinary source list. */
export function integrationTab(value:string|null):'sources'|'mapping'|'logs'|'wells'{
 return value==='mapping'||value==='logs'||value==='wells'?value:'sources';
}
