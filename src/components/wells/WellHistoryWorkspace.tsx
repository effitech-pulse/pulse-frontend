import {useState} from 'react';
import {Alert,Button,Space} from 'antd';
import {useLocation,useNavigate} from 'react-router-dom';
import {useAuth} from '../../auth/AuthProvider';
import {historyLocation,historyMode} from '../../lib/workHistoryRouting';
import {WellHistoryPanel} from './WellHistoryPanel';
import {WorkRecordsPanel} from '../work-records/WorkRecordsPanel';
export function WellHistoryWorkspace({wellId}:{wellId:string}){
 const auth=useAuth(),location=useLocation(),navigate=useNavigate();
 const card=auth.can('wells.history.read'),works=auth.can('work_records.read');
 const mode=historyMode(new URLSearchParams(location.search).get('history_mode'),card,works);
 const [visited,setVisited]=useState<Set<string>>(()=>new Set(mode?[mode]:[]));
 if(mode&&!visited.has(mode))setVisited(previous=>new Set([...previous,mode]));
 if(!mode||auth.privateBlocked)return <Alert type="warning" message="История недоступна"/>;
 return <div className="equipment-passport work-history"><h2>{mode==='works'?'Работы и замены':'История карточки'}</h2><Space wrap role="group" aria-label="Представление истории">
 {card?<Button type={mode==='card'?'primary':'default'} aria-pressed={mode==='card'} onClick={()=>navigate(historyLocation(location,'card'),{state:location.state})}>История карточки</Button>:null}
 {works?<Button type={mode==='works'?'primary':'default'} aria-pressed={mode==='works'} onClick={()=>navigate(historyLocation(location,'works'),{state:location.state})}>Работы и замены</Button>:null}</Space>
 {card&&visited.has('card')?<div hidden={mode!=='card'}><WellHistoryPanel wellId={wellId}/></div>:null}
 {works&&visited.has('works')?<div hidden={mode!=='works'}><WorkRecordsPanel key={`${auth.privateEpoch}:${wellId}`} wellId={wellId}/></div>:null}
 </div>;
}
