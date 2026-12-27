const fs=require('node:fs')
const path=require('node:path')
const {spawnSync}=require('node:child_process')
const root=__dirname
const cargo=process.platform==='win32'&&process.env.USERPROFILE
 ? path.join(process.env.USERPROFILE,'.cargo','bin','cargo.exe')
 : 'cargo'
const command=fs.existsSync(cargo)?cargo:'cargo'
require('./sync.cjs')
const result=spawnSync(command,['build','--manifest-path','src-tauri/Cargo.toml','--features','custom-protocol'],{cwd:root,stdio:'inherit'})
if(result.error)throw result.error
if(result.status!==0)process.exit(result.status||1)
const bin=process.platform==='win32'?'galeria.exe':'galeria'
const target=path.join(root,process.platform==='win32'?'Galeria.exe':'Galeria')
fs.copyFileSync(path.join(root,'src-tauri','target','debug',bin),target)
console.log('Atualizado: '+target)
