import {reportColumns,localReport} from '@/lib/tableReport';
import {LocalEntityTable} from '@/components/common/LocalEntityTable';
import {useAuth} from '@/auth/AuthProvider';
import {
  Button,
  Card,
  DatePicker,
  Form,
  InputNumber,
  Select,
} from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import type { Incident } from '@/api/types';
import {
  useCreateIncident,
  useDeleteIncident,
  useIncidents,
} from '@/hooks/useIncidents';
import { PageSpin } from '@/components/common/PageSpin';

const FAILURE_TYPES = [
  'отложение на приеме',
  'утечка снизу',
  'утечка сверху',
  'отложение АСПО/солей',
  'нормальный режим',
].map((v) => ({ value: v, label: v }));

export function IncidentsTab({ wellId }: { wellId: number|string }) {
  const {can}=useAuth();
  const { data, isLoading, error, refetch, isFetching } = useIncidents(wellId);
  const create = useCreateIncident(wellId);
  const del = useDeleteIncident(wellId);
  const [form] = Form.useForm();

  const submit = async () => {
    const v = await form.validateFields();
    await create.mutateAsync({
      failure_type: v.failure_type,
      failure_date: v.failure_date.format('YYYY-MM-DD'),
      days_before: v.days_before,
    });
    form.resetFields();
  };

  const columns: ColumnsType<Incident> = [
    { title: 'Тип поломки', dataIndex: 'failure_type', key: 'failure_type' },
    { title: 'Дата отказа', dataIndex: 'failure_date', key: 'failure_date', width: 140 },
    { title: 'История, дней', dataIndex: 'days_before', key: 'days_before', width: 130 },

  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {can('incidents.create') && <Card size="small" title="Новый отказ (конфигурация инцидента)">
        <Form form={form} layout="inline" initialValues={{ days_before: 60 }}>
          <Form.Item name="failure_type" label="Тип" rules={[{ required: true, message: '' }]}>
            <Select options={FAILURE_TYPES} style={{ width: 220 }} placeholder="класс отказа" />
          </Form.Item>
          <Form.Item name="failure_date" label="Дата" rules={[{ required: true, message: '' }]}>
            <DatePicker format="YYYY-MM-DD" />
          </Form.Item>
          <Form.Item name="days_before" label="История, дней">
            <InputNumber min={1} max={365} />
          </Form.Item>
          <Form.Item>
            <Button type="primary" icon={<PlusOutlined />} loading={create.isPending} onClick={submit}>
              Добавить
            </Button>
          </Form.Item>
        </Form>
      </Card>}

      <PageSpin keepReport={can('incidents.read')} loading={isLoading} error={error}>
        <LocalEntityTable loading={isLoading} reportError={(error)?'Не удалось загрузить данные':undefined} shareSelection={can('incidents.read')} onRefresh={()=>void refetch()} refreshing={isFetching} refreshDisabled={!can('incidents.read')||Number(wellId)<=0} tableKey={`incidents-${wellId}`} exportSpec={localReport('incidents',data??[],can('incidents.read'),'default',{well_id:String(wellId)})} rowActions={r=>[{key:'delete',label:'Удалить отказ',danger:true,disabled:!can('incidents.delete'),disabledReason:'Недостаточно прав для удаления отказа',confirmation:{title:'Удалить отказ?'},onClick:()=>del.mutate(r.id)}]} fields={[
 {key:'failure_type',label:'Тип поломки',kind:'enum',options:FAILURE_TYPES,read:r=>r.failure_type},
 {key:'failure_date',label:'Дата отказа',kind:'date',read:r=>r.failure_date},
 {key:'days_before',label:'История, дней',kind:'number',unit:'дней',read:r=>r.days_before},
 ]} defaultSort={[{field:'failure_date',direction:'desc'}]} rowKey="id" columns={reportColumns<Incident>(columns,[{key:'failure_type',read:r=>r.failure_type},{key:'failure_date',read:r=>r.failure_date},{key:'days_before',read:r=>r.days_before}])} dataSource={data ?? []} pagination={false} size="small" />
      </PageSpin>
    </div>
  );
}
