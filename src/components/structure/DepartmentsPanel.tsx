import {reportColumns,localReport} from '@/lib/tableReport';
import {LocalEntityTable} from '@/components/common/LocalEntityTable';
import {useAuth} from '@/auth/AuthProvider';
import { Button, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import type { Department } from '@/api/types';
import { useDeleteDepartment, useDepartments } from '@/hooks/useWells';
import { PageSpin } from '@/components/common/PageSpin';
import { DepartmentModal } from '@/components/departments/DepartmentModal';

export function DepartmentsPanel() {
  const {can,canFull}=useAuth();
  const { data, isLoading, error, refetch, isFetching } = useDepartments();
  const del = useDeleteDepartment();
  const [editing, setEditing] = useState<Department | null>(null);
  const [open, setOpen] = useState(false);

  const columns: ColumnsType<Department> = [
    { title: 'Код цеха (CEX)', dataIndex: 'id', key: 'id', width: 180 },
    { title: 'Название', dataIndex: 'name', key: 'name' },

  ];

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <Button type="primary" disabled={!canFull('references.create')} icon={<PlusOutlined aria-hidden="true" />} onClick={() => { setEditing(null); setOpen(true); }}>
          Добавить цех
        </Button>
      </div>
      <Typography.Paragraph type="secondary">
        Цех (ЦДНГ) — низовое подразделение НГДУ. <b>Код цеха (CEX)</b> совпадает с полем «Цех» у
        скважины: заведите запись с этим кодом, и название будет подтягиваться в таблице скважин.
      </Typography.Paragraph>
      <PageSpin keepReport={can('references.read')} loading={isLoading} error={error}>
        <LocalEntityTable loading={isLoading} reportError={(error)?'Не удалось загрузить данные':undefined} shareSelection={can('references.read')} onRefresh={()=>void refetch()} refreshing={isFetching} refreshDisabled={!can('references.read')} tableKey="DepartmentsPanel" exportSpec={localReport('departments',data??[],can('references.read'))} rowActionLabel={r=>`Действия с цех ${r.name}`} rowActions={r=>[{key:'edit',label:'Редактировать',disabled:!canFull('references.update'),disabledReason:'Нужно разрешение на редактирование справочников для всей организации',onClick:()=>{setEditing(r);setOpen(true);}},{key:'delete',label:'Удалить',danger:true,disabled:!canFull('references.delete'),disabledReason:'Нужно разрешение на удаление справочников для всей организации',confirmation:{title:'Удалить цех?'},onClick:()=>del.mutate(r.id)}]} fields={[{key:'id',label:'Код цеха (CEX)',kind:'number',read:r=>r.id},{key:'name',label:'Название',kind:'text',read:r=>r.name}]} defaultSort={[{field:'id',direction:'asc'}]} rowKey="id" columns={reportColumns<Department>(columns,[{key:'id',read:r=>r.id},{key:'name',read:r=>r.name}])} dataSource={data ?? []} pagination={false} size="middle" />
      </PageSpin>
      <DepartmentModal open={open} dept={editing} onClose={() => setOpen(false)} />
    </>
  );
}
