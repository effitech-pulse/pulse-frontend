import {Alert,Button} from 'antd';
import {TableActionMenu} from './TableActionMenu';
import type {useTableExport} from '../../hooks/useTableExport';
type Controller=ReturnType<typeof useTableExport>;
export function TableExportButton({controller,disabled=false,disabledReason}:{controller:Controller;disabled?:boolean;disabledReason?:string}){return <TableActionMenu kind="export" label="Экспорт текущей выборки" busy={controller.busy} disabled={disabled} disabledReason={disabledReason} actions={[{key:'xlsx',label:'Excel (.xlsx)',onClick:()=>void controller.start('xlsx')},{key:'csv',label:'CSV (.csv)',onClick:()=>void controller.start('csv')}]}/>;}
export function TableExportFeedback({controller}:{controller:Controller}){return <>{controller.error?<Alert type="error" message={controller.error} action={<Button onClick={controller.clearError}>Закрыть</Button>}/>:null}{controller.busy?<div role="status">Подготовка файла… <Button onClick={controller.cancel}>Отменить экспорт</Button></div>:controller.status?<span role="status">{controller.status}</span>:null}</>;}
