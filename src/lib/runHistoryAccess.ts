import axios from 'axios';
/** A denied scope closes every concurrent reader until an explicit verified retry. */
export class RunHistoryAccess {
 private generation=0;
 private denied=false;
 constructor(private capture:()=>{current:()=>boolean},private onDeny:()=>void){}
 get blocked():boolean{return this.denied;}
 reset():void{this.generation++;this.denied=false;}
 async read<T>(load:()=>Promise<T>,signal:AbortSignal):Promise<T>{
  const generation=this.generation,ticket=this.capture();
  const current=()=>!signal.aborted&&ticket.current()&&generation===this.generation&&!this.denied;
  if(!current())throw new DOMException('Устаревший доступ','AbortError');
  try{const result=await load();if(!current())throw new DOMException('Устаревший доступ','AbortError');return result;}
  catch(error){
   if(current()&&axios.isAxiosError(error)&&[401,403].includes(error.response?.status??0)){
    this.denied=true;this.generation++;this.onDeny();
   }
   throw error;
  }
 }
}
