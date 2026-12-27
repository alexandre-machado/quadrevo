const fs=require('node:fs')
const path=require('node:path')
const {spawnSync}=require('node:child_process')
const root=__dirname
const cargo=process.platform==='win32'&&process.env.USERPROFILE
 ? path.join(process.env.USERPROFILE,'.cargo','bin','cargo.exe')
 : 'cargo'
const command=fs.existsSync(cargo)?cargo:'cargo'
// The checked-in frontend is the source of truth. Run npm run sync explicitly to import legacy HTML.
const result=spawnSync(command,['build','--manifest-path','src-tauri/Cargo.toml','--features','custom-protocol'],{cwd:root,stdio:'inherit'})
if(result.error)throw result.error
if(result.status!==0)process.exit(result.status||1)
const bin=process.platform==='win32'?'quadrevo.exe':'quadrevo'
const target=path.join(root,process.platform==='win32'?'Quadrevo.exe':'Quadrevo')
fs.copyFileSync(path.join(root,'src-tauri','target','debug',bin),target)
console.log('Atualizado: '+target)
