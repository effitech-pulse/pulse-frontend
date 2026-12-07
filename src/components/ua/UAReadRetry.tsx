import {Button} from 'antd';
import {useUA,useUARetrySeconds} from '../../hooks/useUA';
import type {UAReadScope} from '../../lib/uaController';
export function UAReadRetry({scope,onRetry,disabled=false,children}:{scope:UAReadScope;onRetry:()=>void;disabled?:boolean;children:string}){const {controller}=useUA(),seconds=useUARetrySeconds(scope);return <div className="ua-retry"><Button disabled={disabled||seconds>0} onClick={()=>{if(controller.canRead(scope))onRetry();}}>{children}</Button>{seconds>0&&<span className="ua-meta" role="status">Повтор через {seconds} сек.</span>}</div>;}
