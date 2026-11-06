import {reportColumns,localReport} from '@/lib/tableReport';
import {LocalEntityTable} from '@/components/common/LocalEntityTable';
import {useAuth} from '@/auth/AuthProvider';
import { Button, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import type { Ngdu } from '@/api/types';
import { useDeleteNgdu, useNgdus } from '@/hooks/useWells';
import { PageSpin } from '@/components/common/PageSpin';
import { NgduModal } from '@/components/structure/NgduModal';

export function NgduPanel() {
  const {can,canFull}=useAuth();
  const { data, isLoading, error, refetch, isFetching } = useNgdus();
  const del = useDeleteNgdu();
  const [editing, setEditing] = useState<Ngdu | null>(null);
  const [open, setOpen] = useState(false);

  const columns: ColumnsType<Ngdu> = [
    { title: 'Код НГДУ', dataIndex: 'id', key: 'id', width: 180 },
    { title: 'Название', dataIndex: 'name', key: 'name' },

  ];

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <Button type="primary" disabled={!canFull('references.create')} icon={<PlusOutlined aria-hidden="true" />} onClick={() => { setEditing(null); setOpen(true); }}>
          Добавить НГДУ
        </Button>
      </div>
      <Typography.Paragraph type="secondary">
        НГДУ — нефтегазодобывающее управление, верхний уровень структуры. <b>Код НГДУ</b> совпадает с
        полем «НГДУ» у скважины: заведите запись с этим кодом, и название будет подтягиваться в
        таблице скважин.
      </Typography.Paragraph>
      <PageSpin keepReport={can('references.read')} loading={isLoading} error={error}>
        <LocalEntityTable loading={isLoading} reportError={(error)?'Не удалось загрузить данные':undefined} shareSelection={can('references.read')} onRefresh={()=>void refetch()} refreshing={isFetching} refreshDisabled={!can('references.read')} tableKey="NgduPanel" exportSpec={localReport('ngdu',data??[],can('references.read'))} rowActionLabel={r=>`Действия с НГДУ ${r.name}`} rowActions={r=>[{key:'edit',label:'Редактировать',disabled:!canFull('references.update'),disabledReason:'Нужно разрешение на редактирование справочников для всей организации',onClick:()=>{setEditing(r);setOpen(true);}},{key:'delete',label:'Удалить',danger:true,disabled:!canFull('references.delete'),disabledReason:'Нужно разрешение на удаление справочников для всей организации',confirmation:{title:'Удалить НГДУ?'},onClick:()=>del.mutate(r.id)}]} fields={[{key:'id',label:'Код НГДУ',kind:'number',read:r=>r.id},{key:'name',label:'Название',kind:'text',read:r=>r.name}]} defaultSort={[{field:'id',direction:'asc'}]} rowKey="id" columns={reportColumns<Ngdu>(columns,[{key:'id',read:r=>r.id},{key:'name',read:r=>r.name}])} dataSource={data ?? []} pagination={false} size="middle" />
      </PageSpin>
      <NgduModal open={open} ngdu={editing} onClose={() => setOpen(false)} />
    </>
  );
}
