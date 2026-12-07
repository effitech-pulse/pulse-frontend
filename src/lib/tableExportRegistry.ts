import {tableExportSchemas} from './tableExportSchemas.generated';
import type {ExportColumn,TableExportSpec} from './tableExport';
export function tableExportColumns<T>(spec:TableExportSpec<T>):ExportColumn[]{
 const schema=tableExportSchemas.reports.find(report=>report.report_key===spec.reportKey&&report.view===spec.view&&report.schema_version===spec.schemaVersion);
 if(!schema)throw new Error('Схема экспорта недоступна');
 const keys=new Set<string>();return spec.columns.map(descriptor=>{if(keys.has(descriptor.key))throw new Error('Повтор колонки экспорта');keys.add(descriptor.key);const column=schema.columns.find(column=>column.key===descriptor.key);if(!column)throw new Error(`Неизвестная колонка экспорта: ${descriptor.key}`);return column as ExportColumn;});
}

export function tableExportTitle<T>(spec:TableExportSpec<T>):string{return tableExportSchemas.reports.find(report=>report.report_key===spec.reportKey&&report.view===spec.view)?.title??spec.reportKey;}
