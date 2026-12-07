export function historyMode(requested:string|null,card:boolean,works:boolean):'card'|'works'|null{
 if(requested==='works'&&works)return 'works';if(requested==='card'&&card)return 'card';return card?'card':works?'works':null;
}
export function historyLocation(location:{pathname:string;search:string;hash:string},mode:'card'|'works'){
 const query=new URLSearchParams(location.search);query.set('history_mode',mode);return {pathname:location.pathname,search:`?${query}`,hash:location.hash};
}
