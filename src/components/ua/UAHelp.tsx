import {createContext,useContext,useState,type ReactNode} from 'react';
import {Alert,Button,Dropdown,Modal,Spin} from 'antd';
import {QuestionCircleOutlined} from '@ant-design/icons';
import {useUA} from '../../hooks/useUA';
import {UAFeedbackForm} from './UAFeedbackForm';
import {UAReadRetry} from './UAReadRetry';
import './ua.css';
const Help=createContext({openFeedback:()=>{},openPolicy:()=>{}});
export const useUAHelp=()=>useContext(Help);
export function UAHelpProvider({children}:{children:ReactNode}){
 const ua=useUA(),[feedback,setFeedback]=useState(false),[policy,setPolicy]=useState(false);
 const openPolicy=()=>{setPolicy(true);void ua.controller.loadPolicy();};
 const openFeedback=()=>{if(ua.capabilities?.feedback.enabled)setFeedback(true);};
 const error=ua.policyError??(ua.error&&[0,401,403].includes(ua.error.status)?ua.error:null),data=ua.policy;
 return <Help.Provider value={{openFeedback,openPolicy}}>{children}
 <Modal className="ua-modal" title="Предложить улучшение" open={feedback} width={720} footer={null} onCancel={()=>setFeedback(false)} forceRender><UAFeedbackForm enabled={ua.capabilities?.feedback.enabled===true} onClose={()=>setFeedback(false)}/></Modal>
 <Modal className="ua-modal" title="Как используются данные" open={policy} width={720} onCancel={()=>setPolicy(false)} footer={<div className="ua-modal-footer"><Button onClick={()=>setPolicy(false)}>Закрыть</Button>{data&&!ua.policyLoading&&!error&&ua.capabilities?.notice.required&&data.version===ua.capabilities.notice.version&&<Button type="primary" loading={ua.pending} onClick={()=>void ua.controller.acknowledge()}>Ознакомился</Button>}</div>}>
 <div className="ua-view ua-modal-body" tabIndex={-1}>{ua.policyLoading?<div role="status"><Spin/> Загрузка политики</div>:error?<Alert type="warning" message={error.message} action={<UAReadRetry scope="policy" onRetry={()=>void ua.controller.loadPolicy()}>Повторить</UAReadRetry>}/>:data?<><p>Версия {data.version}</p><h3>Цель</h3><p className="ua-plain">{data.purpose}</p><h3>Какие сведения и правила</h3><p className="ua-plain">{data.notice_text}</p><h3>Получатели</h3>{data.employee_recipients.map((s,i)=><p key={i}>{s}</p>)}<h3>Сроки хранения</h3><p>Использование: {data.retention.usage_full_days} полных UTC-дней и текущий день. Завершённые задания: {data.retention.terminal_task_days} дней. Обратная связь: {data.retention.feedback_days} дней.</p><p>Удаление: до {data.retention.erasure_max_days} дней. Резервные копии: до {data.retention.backup_max_days} дней.</p><h3>Контакт</h3><p className="ua-plain">{data.contact_text}</p><p>Сбор использования {ua.capabilities?.collection.enabled?'включён':'выключен'} · статус определяет сервер</p><p>Ознакомление не является согласием. Статус сбора определяет сервер; в разрешённом пилоте ознакомление может снять блокировку сбора.</p></>:<UAReadRetry scope="policy" onRetry={()=>void ua.controller.loadPolicy()}>Загрузить политику</UAReadRetry>}</div>
 </Modal></Help.Provider>;
}
export function UAHelpMenu(){const help=useUAHelp(),ua=useUA();return <Dropdown trigger={['click']} menu={{items:[...(ua.capabilities?.feedback.enabled?[{key:'feedback',label:'Предложить улучшение',onClick:help.openFeedback}]:[]),{key:'policy',label:'Как используются данные',onClick:help.openPolicy}]}}><Button className="app-icon-button ua-help-trigger" aria-label="Справка" icon={<QuestionCircleOutlined/>}><span>Справка</span></Button></Dropdown>;}
export function UARequiredNotice(){const ua=useUA(),help=useUAHelp();return ua.capabilities?.notice.required?<div className="ua-view ua-global-notice"><Alert type="info" message="Нужно ознакомиться с использованием данных" description="Прочитайте действующую версию политики и явно подтвердите ознакомление." action={<Button onClick={help.openPolicy}>Открыть политику</Button>}/></div>:null;}
