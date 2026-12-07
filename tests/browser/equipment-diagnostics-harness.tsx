import React from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {App as AntApp} from 'antd';
import {AuthProvider} from '../../src/auth/AuthProvider';
import {ThemeProvider} from '../../src/theme/ThemeProvider';
import {FileCheckResult,type UploadResult} from '../../src/pages/UploadCheckPage';
import {SavedFileCheckResult} from '../../src/components/telemetry/FileJobResult';
import {ManualChecks} from '../../src/components/telemetry/ManualChecks';
import {MlRiskPage} from '../../src/pages/MlRiskPage';
import type {FileSavedCheck} from '../../src/api/fileJobs';
import {EquipmentDiagnostics} from '../../src/components/telemetry/EquipmentDiagnostics';
import {equipmentView} from '../../src/lib/equipmentDiagnostics';
import norm from '../fixtures/equipment/upload-norm.json';
import insufficient from '../fixtures/equipment/upload-insufficient.json';
import fileNorm from '../fixtures/equipment/file-norm.json';
import fileInsufficient from '../fixtures/equipment/file-insufficient.json';
import 'antd/dist/reset.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '../../src/index.css';
const params=new URLSearchParams(location.search),kind=params.get('reader')??'component';
localStorage.setItem('pulse-theme',params.get('theme')??'light');
const raw=structuredClone(params.get('verdict')==='insufficient'?insufficient:norm) as unknown as UploadResult;
const d=raw.equipment_diagnostics!;
if(params.get('state')==='invalid'){raw.last_window_data_ok=false;d.quality[0].validity='INVALID';d.assessment_validity='unreliable';}
if(params.get('state')==='unknown'){raw.last_window_data_ok=null;d.quality[0].validity='UNKNOWN';d.assessment_validity='unavailable';}
if(params.get('state')==='partial'){d.equipment[1].severity='SKIP';d.equipment[1].assessment_validity='unavailable';}
if(params.get('state')==='old')raw.equipment_diagnostics=null;
if(params.get('state')==='mismatch')d.identity.input_sha256='0'.repeat(64);
if(params.get('state')==='policy')d.policy_sha256='a'.repeat(64);
const file=structuredClone((params.get('verdict')==='insufficient'?fileInsufficient:fileNorm).check) as unknown as FileSavedCheck;
file.job_id='a'.repeat(32);
const route=kind==='manual'?'/wells/101?tab=checks&check='+ 'b'.repeat(32):`/ml-risk${params.get('query')??'?model=all&diagnostics=attention'}`;
const content=kind==='upload'?<FileCheckResult result={raw}/>:kind==='file'?<SavedFileCheckResult check={file}/>:kind==='manual'?<ManualChecks wellId="101"/>:kind==='cohort'?<MlRiskPage/>:<EquipmentDiagnostics view={equipmentView(raw)}/>;
createRoot(document.getElementById('root')!).render(<ThemeProvider><AntApp><QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false,refetchOnWindowFocus:false}}})}><AuthProvider><MemoryRouter initialEntries={[route]}><main style={{padding:innerWidth<640?16:32,maxWidth:'100%',boxSizing:'border-box'}}><p>Синтетические HTTP fixtures · isolated A3 QA</p>{content}</main></MemoryRouter></AuthProvider></QueryClientProvider></AntApp></ThemeProvider>);
