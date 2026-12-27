// Browser adapter for the shared gallery interface. Files stay on the user's device.
let cacheFolder=null
let webDirectory=null,webFiles=[],webUrls=new Map(),webEntries=new Map()
let webLoading=false
let webWritePermission=null
document.getElementById('confirmDelete').addEventListener('click',()=>{
 // Request write access while the confirmation click still grants user activation.
 if(webDirectory&&typeof webDirectory.requestPermission==='function'){
  webWritePermission=webDirectory.requestPermission({mode:'readwrite'}).catch(()=> 'denied')
 }
},true)

async function rememberWebDirectory(directory){
 try{
  const db=await database
  await new Promise((resolve,reject)=>{
   const transaction=db.transaction('pastas','readwrite')
   transaction.objectStore('pastas').put(directory,'web-root')
   transaction.oncomplete=resolve;transaction.onabort=()=>reject(transaction.error)
  })
 }catch(error){console.warn('Não foi possível lembrar a pasta',error)}
}
async function restoreWebDirectory(){
 try{
  const db=await database
  const dir=await new Promise((resolve,reject)=>{
   const request=db.transaction('pastas').objectStore('pastas').get('web-root')
   request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)
  })
  if(!dir||webDirectory)return
  webDirectory=dir
  if(await dir.queryPermission({mode:'read'})==='granted')await refresh()
  else stage.textContent='Clique em Atualizar para autorizar a pasta lembrada'
 }catch(error){console.warn('Não foi possível restaurar a pasta',error)}
}

function source(file){
 if(!webUrls.has(file.id))webUrls.set(file.id,URL.createObjectURL(file.blob))
 return webUrls.get(file.id)
}
function releaseWebUrls(){
 for(const url of webUrls.values())URL.revokeObjectURL(url)
 webUrls.clear()
}
function wrapWebFile(blob,relative,parent=null){
 const id=relative
 const file={id,name:blob.name,size:blob.size,lastModified:blob.lastModified,type:blob.type,
  webkitRelativePath:relative,blob,slice:(...args)=>blob.slice(...args)}
 if(parent)webEntries.set(id,parent)
 return file
}
async function scanWebDirectory(directory){
 const found=[]
 async function visit(dir,prefix){
  for await(const entry of dir.values()){
   if(entry.kind==='directory'){
    if(!entry.name.startsWith('.'))await visit(entry,prefix+entry.name+'/')
   }else if(/\.(mp4|mkv|mov|avi|webm|m4v|flv|wmv|mpg|mpeg|ts|3gp|ogv|vob)$/i.test(entry.name)){
    found.push(wrapWebFile(await entry.getFile(),prefix+entry.name,dir))
   }
  }
 }
 webEntries.clear()
 await visit(directory,directory.name+'/')
 return found
}
function selectWebFiles(){
 return new Promise(resolve=>{
  const input=document.createElement('input')
  input.type='file';input.webkitdirectory=true;input.multiple=true;input.hidden=true
  document.body.append(input)
  const finish=value=>{input.remove();resolve(value)}
  input.onchange=()=>finish(Array.from(input.files||[]))
  input.oncancel=()=>finish(null)
  input.click()
 })
}
async function loadLibrary(pick){
 if(!pick)return restoreWebDirectory()
 if(webLoading)return
 webLoading=true
 try{
  let selected,dir=null
  if(typeof window.showDirectoryPicker==='function'){
   dir=await window.showDirectoryPicker({id:'quadrevo-library',mode:'read'})
   stage.textContent='Lendo a pasta…'
   selected=await scanWebDirectory(dir)
  }else{
   const blobs=await selectWebFiles()
   if(!blobs)return
   webEntries.clear()
   selected=blobs.map(blob=>wrapWebFile(blob,blob.webkitRelativePath||blob.name))
  }
  releaseWebUrls()
  webDirectory=dir;webFiles=selected
  if(dir)await rememberWebDirectory(dir)
  pathPanel.hidden=true
  display(selected)
  stage.textContent=selected.length?'Biblioteca aberta':'Nenhum vídeo encontrado'
 }catch(error){
  if(error.name!=='AbortError')stage.textContent='Não foi possível abrir a pasta: '+error.message
 }finally{webLoading=false}
}
function choose(){return loadLibrary(true)}
function openPath(event){event.preventDefault();return loadLibrary(true)}
async function refresh(){
 if(!webDirectory)return loadLibrary(true)
 if(webLoading)return
 webLoading=true
 try{
  if(typeof webDirectory.requestPermission==='function' && await webDirectory.requestPermission({mode:'read'})!=='granted'){
   stage.textContent='Autorize o acesso à pasta ou escolha outra pasta';return
  }
  const selected=await scanWebDirectory(webDirectory)
  releaseWebUrls();webFiles=selected;display(selected)
  stage.textContent='Biblioteca atualizada'
 }catch(error){stage.textContent='Não foi possível atualizar: '+error.message}
 finally{webLoading=false}
}
async function invoke(command,args={}){
 if(command==='display_preferences'){
  try{return JSON.parse(localStorage.getItem('quadrevo-display')||'null')}catch{return null}
 }
 if(command==='save_display_preferences'){
  localStorage.setItem('quadrevo-display',JSON.stringify(args.preferences));return
 }
 if(command==='window_is_maximized')return false
 if(command==='window_action'||command==='resize_window')return
 if(command==='delete_video'){
  const file=webFiles.find(item=>item.id===args.id),parent=webEntries.get(args.id)
  if(!file||!parent)throw Error('Este navegador não permite excluir arquivos da pasta selecionada.')
  if(webWritePermission && await webWritePermission!=='granted'){
   throw Error('Permissão de gravação não concedida.')
  }
  await parent.removeEntry(file.name)
  webFiles=webFiles.filter(item=>item!==file);webEntries.delete(file.id)
  if(webUrls.has(file.id)){URL.revokeObjectURL(webUrls.get(file.id));webUrls.delete(file.id)}
  return []
 }
 throw Error('Operação indisponível no navegador: '+command)
}
