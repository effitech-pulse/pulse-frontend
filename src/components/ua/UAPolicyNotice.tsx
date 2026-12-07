import {Button} from 'antd';
import {useUAHelp} from './UAHelp';
export function UAPolicyNotice(){const help=useUAHelp();return <Button onClick={help.openPolicy}>Как используются данные</Button>;}
