import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import ts from 'typescript';
const matrix=[
 [
  "pages/WellsPage.tsx",
  [
   "well_number",
   "id"
  ]
 ],
 [
  "pages/MlRiskPage.tsx",
  [
   "number",
   "id"
  ]
 ],
 [
  "pages/MlRiskPage.tsx",
  [
   "window_end",
   "reason"
  ]
 ],
 [
  "pages/IntegrationsPage.tsx",
  [
   "name",
   "kind"
  ]
 ],
 [
  "pages/EventsPage.tsx",
  [
   "well_number",
   "well_id"
  ]
 ],
 [
  "pages/EventsPage.tsx",
  [
   "actor_name",
   "actor_kind"
  ]
 ],
 [
  "pages/EventsPage.tsx",
  [
   "verdict",
   "review_status",
   "conclusion"
  ]
 ],
 [
  "pages/PeoplePage.tsx",
  [
   "workplace_organization",
   "workplace_division",
   "workplace_department",
   "workplace_ngdu",
   "workplace_cdng"
  ]
 ],
 [
  "components/work-records/WorkRecordsPanel.tsx",
  [
   "description",
   "source_namespace"
  ]
 ],
 [
  "components/access/AccessPreview.tsx",
  [
   "before_organization",
   "after_organization"
  ]
 ],
 [
  "components/access/AccessPreview.tsx",
  [
   "before_active",
   "after_active"
  ]
 ],
 [
  "components/access/AccessPreview.tsx",
  [
   "added_permissions",
   "removed_permissions"
  ]
 ],
 [
  "components/access/AccessPreview.tsx",
  [
   "source_role_ids",
   "source_group_ids"
  ]
 ],
 [
  "components/access/UsersPanel.tsx",
  [
   "name",
   "login"
  ]
 ],
 [
  "components/access/UsersPanel.tsx",
  [
   "role_ids",
   "group_ids"
  ]
 ],
 [
  "components/access/UsersPanel.tsx",
  [
   "organization_kind",
   "ngdu_id",
   "department_id"
  ]
 ],
 [
  "components/access/GroupEditor.tsx",
  [
   "name",
   "login"
  ]
 ],
 [
  "components/access/GroupEditor.tsx",
  [
   "organization_kind",
   "ngdu_id",
   "department_id"
  ]
 ],
 [
  "components/access/RolesPanel.tsx",
  [
   "permission_count",
   "permission_keys"
  ]
 ]
];
// Frozen before-split contracts: schema readers/options/loaders and export descriptors.
const baseline={
 "pages/WellsPage.tsx": {
  "fields": [
   "9a85ff2cdef9d2e315f9c36416fe8c5d0c46f07233b7cfb32b63fab800caf9cb",
   "a9c9fd6993a90c9cbb86f37e5d6bc2e9bca2999a50d2b4985fd1f81a28be122d",
   "32fb30cb1e16e5e46aa63e31c2c61a2e399790ba68b7cdcd56bbe449b768df28",
   "87da326a38113e4c8a4173ad96e41ca7f44714b777061cc00d5fb3a9b92b4e69",
   "c5bb1e9ee6e7440865729e75165bf75b6a67da5ed32abf20be24df7e8e61dae6",
   "bba5b8b15ac9a061a027aa0d9bea25ceba30f0b692a0a26456b8422104c7e85e",
   "80296d5d00f1974b35ac254502d3feb2e9de78762f650115da1b0c7d9d03abe3",
   "c93dfa1053438085ec19c30e432f9e698112e9f68998b0d4db1d5a61de5ed951",
   "af39afd7e26f57d82dd5284e01266de10a18b0b6777bd043cf514bdd0ca637bc",
   "263cbbed5b9ea27aceea5397223c1c2aec95ffdd3a0808fca20428c7dbcc440b",
   "7182cd53c65ac8b82562571b49b9a13c15f9dacde858cf5bde4fe5a3c9a3fa1f"
  ],
  "exports": [
   [
    "e00ba3607ad09c4b0c6db88c0e010f99e29c3e975a8e833ffe906cdd70ccbb4e",
    "93ac7c256b8641f226a11a3f03f63b8a6c8caeec053578654bc6869f1c199055",
    "427aa39e760f8619d548f5f7614ca32567d9982a03edd462f7813e48c714ea8d",
    "0537c60080169be52244c89ca7931e3d3c6fcb19e06e69134181e8dfa0a248d4",
    "f2ebc0f425ae55fdfa085ee87a87ffbec98a329ddce1e29a2d125931b1f38285",
    "48556c3f02a18a91fd500fdd1f2471c291c2f86a5e31c6b08d0ebac95f4de1b2",
    "6917a59db8644e68efd1340720f3afabf32b69dd0f87204de60b1fec336569d2"
   ],
   [
    "2f789ec47d94c8d59aca089fa372413312f60871caf9574e7169759777c91b85",
    "f2ebc0f425ae55fdfa085ee87a87ffbec98a329ddce1e29a2d125931b1f38285",
    "0537c60080169be52244c89ca7931e3d3c6fcb19e06e69134181e8dfa0a248d4",
    "48556c3f02a18a91fd500fdd1f2471c291c2f86a5e31c6b08d0ebac95f4de1b2",
    "5f010d95468e5cc126f6df8a7f5dca63e188e0688b338ae9196fa2990be620d6",
    "765ecebeafbcac089d709b234c05ace450d57d3b9f341c7f266a678fd043f2b2",
    "2ee8e1570f08d03b3ec22e369bb9cd5293cdb8743acc8d3511ad2c5fb84a275c",
    "586c28a9d345e9c92b1bc45637ebb397e0751d020f1b57c390849b4719681bde"
   ]
  ]
 },
 "pages/MlRiskPage.tsx": {
  "fields": [
   "cdc8dbf55761aacda4c7b5e5446b3a219de8506a7496903f34231b707e4d489a",
   "0a4e742e6a141823aa89a21fa91a8897e46d4cf9d985ca577a125ca458afd8b4",
   "5e525eacae7299e6e73f90277b3f45bd9578d7f85107ef8b80c62cb7144da9d9",
   "6e4895489ebb5e528b9f5497055f14b6de6f1f24a6ad92aae18a19b3497cdeb0",
   "7989626fafd94fad11878eb967e520ddad3c8892cf0d4689caf0fc374b48cb01",
   "670eb4a91c96864e4966ec1cb7e4124b6a02d7bea0e17da3982f7e32aa053ba3",
   "8f06167521de218da2af8f3e1000c9c11345fe1a4822deed91dca3d4f85cd799",
   "6651c61dfbacc6a79d77e4413ba94c5b00fdb99569346875124240088dda6f44",
   "3c246f8d500c46cccded15b355b8fa22b265abc1d67a38c4bd24864a6300ec29"
  ],
  "exports": [
   [
    "b4e15e15d5f423082480ea92f7dc3a2d540102e03bbf5f0d3ae7465f7e0fcbfd",
    "2e84c0a34152f23b5ca32a1c42bf748fd3f3f5bc08cf999920621aca61899521",
    "e56bbedbffbba4aecfd9f9e905adc56a11f25e969c48ea82a661582a2ac66db5",
    "66b6499a9c99c747caa079051fb36679a7d4ece624389e9bc452c57b3e0778f9",
    "05f98b55b40dd36f6ed4b4c0aac703350eb4bb115982beb3470928178907bfc7",
    "1bedcbb7564c53bcb3980591dc7d7e9f75a21653072ac9f386fe869d4b8ce5ce",
    "91b7cbd0cc7378c4aac9aaba567d10931be7c2522abd3e8cd1813579df418c4a"
   ]
  ]
 },
 "pages/IntegrationsPage.tsx": {
  "fields": [
   "39295ea207e8be8736ceab7bc320526459e8d675146eb1827297c68d06a610ab",
   "4f8cb69b89634f53f5537c382e5d007eb7b9d1bf8cdcfc2f217f3cf449b3b948",
   "0a4e8666f778dbdcf0bb1506e93a9932a3b753927cb3aff8f83caefcd5b9b5c3",
   "6b80fbf39be9023adfcd38c513d3eb0616c6c2dde31cc5490f8d4f99f93118dd",
   "691da6823c7a05241dad39acb3acfa77ab3a69cdf0964fe1a62b0937121dffe9",
   "dc5093b25be44275401ac18f96f3cf453fee48d84c5653e01b29c5ad3b17e933",
   "e82bcce41a749a71da782f50a7dd4077d057dced81771d1923131a53c279fe6a",
   "330b2154f34ef355127384077a2e9cf230391a1d582d257c1a78a962a4aeb604",
   "713e33601cef979526b0dfb8cb9614d441634df8c4928f8f338bf68bc5e1204e",
   "24876348169e79591fa7e6a2662319bdcb4216a0ccf9bd7fd07aeb6e65007667",
   "b731bc0642affee66dcc29fb183f360a7e33e04ab64d60302bb19b3569deecad",
   "237b346e00bf1a85ceaf83413e3d77f7bd27282338ab46f98615774a6e5fface",
   "9874a202b75d0cb7fbbfac9f4f24ea42390ab8feff8836a9317d8e916720ffae"
  ],
  "exports": [
   [
    "a27f4c7b510d992fc363fa97aa889642c1788d7ba4308569d102ce0ae018c96b",
    "8d9360518573d5ed4c969fba3c6ffb5ca32b63a5d7de28afcb679831bb175f3c",
    "2eb93e436e18b3c96449ef187c233e931115502df68a6f5950d561b7b3ec1708",
    "b28680488c2ed74824031bd546436cf1f049ccca5e1d13b455fd3493c446a217"
   ],
   [
    "1d52d8d18d805c3f2f1a727e9349989d6026eebe760aa69e90e6ae21bad7c800",
    "688a5705885352645176e192ea91dad34219c28a64638a74074066dc078ddc0f",
    "f4764fc7a8ddd588131ac81064f2e5acf9c4711f133f7962a91f1f7650d0e586",
    "cfd9c354454fc342d23708aa9377e7872c99782bc2f87b0f548ee6763fc40132",
    "d5feaf829c444494ca3e1d6be16f4bfce85ae9f9d787c7616e2202cd4a51ddea",
    "e9fc92682a8d724f8cbf176c9b4eccfdbb20d21f1ebf14376b3bd28ab068ae4b"
   ]
  ]
 },
 "pages/EventsPage.tsx": {
  "fields": [
   "681ac709232572a8bb239fb569e7521ed472ae4a59937649d9c981888b6a3005",
   "7ba8e83a273328072995ca850c24bf333308276b5064b177b436fbe59dfdfb81",
   "0fa7cd96946f2bbc59818d3bed838772ea4427a766d8dbf0e6d9df545afdcc51",
   "1668caa5a146bdb219a83cf4b3619573439e959004e71a5d11abe01c66145981",
   "311452d0c22eb3a02133b3acd83c30e58217fbc7e3773be7340259865cf9d865",
   "1435805e529ed2ea2d41606d702575bd0d0f4445348eb53135259bdbbef8fef6",
   "9fd2adaa5677986e819567ce5c575cbcdc461f94ba817d079df2da2017e6db1f",
   "652b63271bdcac76a679e13c40345ec257fdd730ee0be5e6816b8cdf7cbe7494",
   "21a7bda03afee409f45127b1049bf066d25a8af21370db975f5dcd12cccf2679",
   "6eb14e826c553b248b29e4b764b75ad603ef4db6754e9d4c24b9d87a2b576d24"
  ],
  "exports": [
   [
    "3a6b8d3a73f04da3fbc9dbd8f0040516c353cdf57c1e4b5ee00e5756536e804e",
    "4d495891a2e44d95b0e0ef67a06399d65cda1bcb26a769d9350148245b57ed19",
    "821692079d4e96ad62c263c375341e5d696a01f33212fcd5eecf632bec50b1e0",
    "5898a0f7c7241ff59dcbb7e16a285fa1e557d8fabd5e8af2fcaa04b2bb6d44fc",
    "3b66dd7bb57fb1b58475523f44060071299615a2e57e1917a14f4b0f6343a500",
    "1515daf599e4c8cebdd211f1d8fadafd0bcd3aeaf283245e1eafb25d180c7bdd"
   ]
  ]
 },
 "pages/PeoplePage.tsx": {
  "fields": [
   "b5fd9fbb62fccc82c584d766317156f0d663e5fe7a1d44372686c145b6498683",
   "8e34dc80f40e10e63d2bcbeb3acb62d80dd5e2da76fe88b7642e083821df9cc3",
   "24dcda70cdb7fa39349cc6aabd2c91a520b23f350abc7633ede41331aeea3a42",
   "c37ea9b5ed1a3d78317a5de933caeeebf02cbc50ef285265dcdc5e8a3356b26c",
   "e29840665b9cbf4e6feabd2e802dccd08d092e3f83ef0ad9a2c2f11a39f96f05",
   "1d900a8c592b8cd02d0c9d4820482c999f4bc9fcb18eb9bb77a6351c484679a4",
   "63278243533844ca27b8e5313b3edaaca169a51ebc6578addb4cd4fd1b89c7ba",
   "d641d6b0a900ea4d1daff4429516bc52124b7057879cd01875acf3dfeee17df3",
   "c64b5e3b3ea07d83e3ca2e8cb825362cadba4984d54112b3191e2aef11ecf8c1"
  ],
  "exports": [
   [
    "59d5864a425a302f40ebf65023ddb5e32cb683bd071f8e7efe7fa2237f36e3b9",
    "6d3a436fd74e7915b59038eccc3259649f8da2aa193929d021364e35f664b070",
    "2d3a1e282a787705a55234293a60775b6e279b5e9862f4592d92eb997c937994",
    "d4b9ac1b442636781c73592314eb37f79ac671605839c8b89d6c758a82980c2c",
    "80cb3514323be0e280ab9f21ec85a2a5bcd95d639b3ce8debe57b377884db489"
   ]
  ]
 },
 "components/work-records/WorkRecordsPanel.tsx": {
  "fields": [
   "9703f6cf1df7aa5249484315f21f33dd388868fb6c63a8e0984e6129cf0cf0ca",
   "cb94c8405a2ccd63038527b32873c0b61624a83343e8eb4a3b722ef9c27b0472",
   "c48c6c04838ee32e3bf32af5769ca63b36b3f36c4b6323d99fe635f0ccae9085",
   "5dd683b0bc3278e19d441e2e96bdf5d5227c4da4c0221f438e95cefe6db40f2a",
   "3bf40196689cca966ac662bc156e1a16f4c8860ab8f648617ab92fef72f70291",
   "7009a8d1d8424ef5d6127ffe5d73bc1b00b7d1d8a97e53abef06c2dcfd604aeb"
  ],
  "exports": [
   [
    "b5db5112c1b37af05b0b55f1d2af26e2f7349864e03549b114822d81d3c9e2b8",
    "395e9db9adfff255e9ed4ed9fda95d9facb3206607b21d691adb9ebb38ae08e7",
    "fa8319a14e0f5488960130a320d5fa580fdd8723c94c77cda7561b5b40dbedb2",
    "1e5d490fbdacd24e5f0090b1fbec00f43ed3425f265d78c305b0a49ea03fc014",
    "27bb977bac886d427d29a23f20e8bea05979e9158f7b823f136549680a6b657e"
   ]
  ]
 },
 "components/access/AccessPreview.tsx": {
  "fields": [
   "ea2501c1f1e512b14fd3cc90cd3df6a2e4824b21e1e1f648da12fe103099657d",
   "ecc4ae7cea44867fc4ac06396cbbe497cc679d2bba4886bb047e4816f903db43",
   "1651dfac3e444124e26defa57883598ec9439f8de68421a2b8aae28b2c134917",
   "90aadf1fc8cc62ff62d2b2f140b155ceb744602a653e281334934aa1dc0b094b",
   "089099d844626503110391f0cf9c3c477234b67d21bda9d874163c438b2e9f54",
   "38e06e4e77294edef46b546ccd43d65eb857ecbdea59a6c827d0689b73acc227",
   "a339407daec8aebbde0cf0f1c058c02db53d13f4d5ad4d70e23f8830d03ec7a8",
   "da46cc41f06d0500511f15889d9dcb9ef3423846c837c0f8a4517100e2b9264a",
   "6ca47893445378768c34adf145c388d36591fa5ae7cbf8294a25265f58493f6f"
  ],
  "exports": []
 },
 "components/access/UsersPanel.tsx": {
  "fields": [],
  "exports": [
   [
    "55d4c73f02df736a81631c6ff67b676e756ea8161c7a7641ff3d11228855ec7f",
    "4455a693289675513bac80d850779dd0c1356ed342c9076a5de358f3d5667394",
    "41b223e58f9bdc586bcb2b2e365353094462bc147ae170883c897b3b9e977f87",
    "da662d7e786f5da078976c5113fd54aa19d1ff4f868e7b671bca60351390a61f"
   ]
  ]
 },
 "components/access/GroupEditor.tsx": {
  "fields": [],
  "exports": []
 },
 "components/access/RolesPanel.tsx": {
  "fields": [
   "8e093996c4f812c3bc4f7e02b928fd4adc352093843b6aeb1a2e49e73760d81a",
   "c48c6c04838ee32e3bf32af5769ca63b36b3f36c4b6323d99fe635f0ccae9085",
   "2ab495ac3508f8e0686598eaa42128c5d19ace60dcaf9d315a05922c317fa599",
   "7a7280a2aa5d1cb05bac5695d82b68d02fbe5031a8f41892ef51751b3cb9f99a"
  ],
  "exports": [
   [
    "842367b7691727955570cb8e32e8bb9ccd9a73803dcf32232ce0fb9616c72606",
    "fa8319a14e0f5488960130a320d5fa580fdd8723c94c77cda7561b5b40dbedb2",
    "b19ad5c406159f84ecd65a8495e99e87851bc1be8e24535b2fa8a79e98f288c9",
    "c5b949a85217c28987d26a9e59e320bf3c8d3d765e65a3e4b99e1e46703b6835"
   ]
  ]
 },
 "components/access/tableFields.ts": {
  "fields": [
   "2ef37189c5ed59177a0a0868099af2708b5fd3780fa13647f1f8cce82477598d",
   "b3c54d5fb5897b811a76e9a5362c53b663dc8223c1c368867a3b4c5edf3b9b43",
   "cfc1e2276d8cb3d1f6fbc1097d28245405c2578a5f67b226683319b1be0550cf",
   "4152ead94a1899c64fb98247e052acc6311e0741cba59486a52ccfb8265122d4",
   "366f0cebf3bb6d302378be83fe57a9cee7f2fac51d9bd5c7ceab892149d6ca0c",
   "c2aa6c48f462879374bf1ed4b0d594748dce13bc5b2a30a24cbd3a4a75f8ed27",
   "d1c8c269824ed37b2fd70d735c45faab53fd4dc7140d65b1840b5bd52226dc0c",
   "f1453bfd88b64ab636afa690a93575b073ad6bafb0047e6af0088d3b3cc46914"
  ],
  "exports": []
 }
};
const hash=s=>createHash('sha256').update(s.replace(/\s/g,'')).digest('hex');
function inspect(file){
 const source=readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
 const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const fields=[],exports=[],columns=[];
 function visit(n){
  if(ts.isObjectLiteralExpression(n)){
   const props=Object.fromEntries(n.properties.filter(ts.isPropertyAssignment).map(p=>[p.name.getText(ast),p.initializer]));
   if(props.kind&&props.read)fields.push(n.getText(ast));
   if(props.filterKey&&ts.isStringLiteral(props.filterKey))columns.push({field:props.filterKey.text,sort:props.sortKey?.getText(ast),key:props.key?.getText(ast)});
  }
  if(ts.isCallExpression(n)&&['reportColumns','serverColumns'].includes(n.expression.getText(ast))&&n.arguments[1]&&ts.isArrayLiteralExpression(n.arguments[1]))exports.push(n.arguments[1].elements.filter(e=>e.kind!==ts.SyntaxKind.FalseKeyword).map(e=>e.getText(ast)));
  ts.forEachChild(n,visit);
 }visit(ast);return {fields,exports,columns};
}
for(const [file,keys] of matrix)test(file+' maps '+keys.join('/')+' to separate columns without new sort',()=>{
 const {columns}=inspect(file);
 for(const [index,key] of keys.entries()){
  const matches=columns.filter(c=>c.field===key);
  assert.equal(matches.length,1,key+' must have exactly one column');
  assert.equal(matches[0].sort,index===0?JSON.stringify(key).replaceAll('"',"'"):'false',key+' sort availability');
 }
});
for(const [file,want] of Object.entries(baseline))test(file+' preserves field readers, kinds, remote options and export order',()=>{
 const actual=inspect(file);
 // A3 adds one independent diagnostics field and export column; all old readers stay exact.
 if(file==='pages/MlRiskPage.tsx'){actual.fields=actual.fields.filter(f=>!/^\{key:'diagnostics',/.test(f));actual.exports=actual.exports.map(items=>items.filter(f=>!/^\{key:'diagnostics',/.test(f)));}
 assert.deepEqual(actual.fields.map(hash),want.fields,'field schema including null/false and array readers is unchanged');
 assert.deepEqual(actual.exports.map(a=>a.map(hash)),want.exports,'only false entries may be added to export projections');
});

import {fileURLToPath} from 'node:url';
import {loadDependency} from './load-dependency.mjs';
const {entityColumns}=loadDependency('@/components/common/LocalEntityTable',fileURLToPath(import.meta.url));
// Run the adapter on the actual caller metadata. A mistaken false fallback would
// reintroduce sort affordances on the secondary server columns.
for(const [file,keys] of matrix)test(file+' adapter preserves one filter and original sort per split',()=>{
 const columns=inspect(file).columns.filter(c=>keys.includes(c.field)).map(c=>({key:c.key?c.key.slice(1,-1):c.field,title:'Old grouped heading',filterKey:c.field,sortKey:c.sort==='false'?false:c.field}));
 const fields=keys.map(key=>({key,label:key,column:'Old grouped heading',kind:'text',read:row=>row[key]}));
 const mapped=entityColumns(columns,fields);
 assert.deepEqual(mapped.map(c=>c.filterKey).sort(),[...keys].sort());
 assert.equal(mapped.filter(c=>c.sortKey!==false).length,1);
 assert.equal(mapped.find(c=>c.sortKey!==false)?.sortKey,keys[0]);
});
function reader(file,key){
 const source=readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
 const ast=ts.createSourceFile(file,source,99,true,ts.ScriptKind.TSX);let expression;
 function visit(n){if(ts.isObjectLiteralExpression(n)){
  const props=Object.fromEntries(n.properties.filter(ts.isPropertyAssignment).map(p=>[p.name.getText(ast),p.initializer]));
  if(props.key&&ts.isStringLiteral(props.key)&&props.key.text===key&&props.kind&&props.read)expression=props.read.getText(ast);
 }ts.forEachChild(n,visit);}visit(ast);
 assert.ok(expression,key);
 return Function(ts.transpileModule('return ('+expression+');',{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText)();
}
test('existing account readers keep opaque string IDs, null, false and array membership fields',()=>{
 const file='components/access/tableFields.ts';
 const row={name:'Сотрудник',login:'worker',active:false,role_ids:['0','9007199254740993'],group_ids:['opaque:g'],organization_scope:{kind:'ngdu',ngdu_id:'0',department_id:null}};
 assert.equal(reader(file,'active')(row),false);
 assert.equal(reader(file,'ngdu_id')(row),'0');
 assert.equal(reader(file,'department_id')(row),null);
 assert.equal(reader(file,'role_ids')(row),'0,9007199254740993');
 assert.equal(reader(file,'group_ids')(row),'opaque:g');
});
test('preview before/after status and permission delta readers retain independent semantics',()=>{
 const file='components/access/AccessPreview.tsx';
 const row={before:{active:false,permission_keys:['old','retained']},after:{active:true,permission_keys:['new','retained']}};
 assert.equal(reader(file,'before_active')(row),false);assert.equal(reader(file,'after_active')(row),true);
 assert.equal(reader(file,'added_permissions')(row),'new');assert.equal(reader(file,'removed_permissions')(row),'old');
});
