// Browser adapter for the shared gallery interface. Files stay on the user's device.
let cacheFolder=null
let webDirectory=null,webFiles=[],webUrls=new Map(),webUrlOwners=new Map(),webEntries=new Map()
let webLoading=false
let webWritePermission=null
function showWebGallery(){
 document.body.classList.remove('web-welcome')
 document.getElementById('webWelcomeStatus').textContent=''
}
function showWebWelcome(){
 if((new URLSearchParams(location.search).get('open')==='gallery'||new URLSearchParams(location.search).get('abrir')==='galeria'))history.replaceState(null,'',location.pathname)
 document.body.classList.add('web-welcome')
 document.getElementById('webChooseOther').hidden=!webDirectory
 document.getElementById('webOpen').focus()
}
function webStatus(message){
 stage.textContent=message
 document.getElementById('webWelcomeStatus').textContent=message
}
document.getElementById('webOpen').addEventListener('click',()=>webDirectory?refresh():loadLibrary(true))
document.getElementById('webChooseOther').addEventListener('click',()=>loadLibrary(true))
document.getElementById('webHome').addEventListener('click',showWebWelcome)
document.addEventListener('DOMContentLoaded',()=>{
 if((new URLSearchParams(location.search).get('open')==='gallery'||new URLSearchParams(location.search).get('abrir')==='galeria'))showWebGallery()
})
async function clearLegacyWebCache(){
 // Remove only the preview cache used by the earlier web release.
 try{
  if(!indexedDB.databases || !(await indexedDB.databases()).some(db=>db.name==='quadrevo'))return
  const old=await new Promise((resolve,reject)=>{
   const request=indexedDB.open('quadrevo')
   request.onupgradeneeded=()=>request.transaction.abort()
   request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)
  })
  if(old.objectStoreNames.contains('gifs'))await new Promise((resolve,reject)=>{
   const transaction=old.transaction('gifs','readwrite')
   transaction.objectStore('gifs').clear()
   transaction.oncomplete=resolve;transaction.onabort=()=>reject(transaction.error)
  })
  old.close()
  for(const key of Object.keys(localStorage))if(key.startsWith('retry:'))localStorage.removeItem(key)
 }catch(error){console.warn(t("Could not clear the previous web cache"),error)}
}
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
 }catch(error){console.warn(t("Could not remember the folder"),error)}
}
async function forgetFolder(){
 if(webLoading)return
 webLoading=true
 try{
  const db=await database
  await new Promise((resolve,reject)=>{
   const transaction=db.transaction('pastas','readwrite')
   transaction.objectStore('pastas').delete('web-root')
   transaction.oncomplete=resolve;transaction.onabort=()=>reject(transaction.error)
  })
  await clearGallery()
  releaseWebUrls()
  webDirectory=null;webFiles=[];webEntries.clear();webWritePermission=null
  showWebWelcome()
 }finally{webLoading=false}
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
  setFolderSelected(true)
  document.getElementById('webChooseOther').hidden=false
  if(await dir.queryPermission({mode:'readwrite'})==='granted')await refresh()
  else webStatus(t("Grant access to the remembered folder to open the gallery."))
 }catch(error){console.warn(t("Could not restore the folder"),error)}
}

function source(file){
 const url=URL.createObjectURL(file.blob)
 if(!webUrls.has(file.id))webUrls.set(file.id,new Set())
 webUrls.get(file.id).add(url)
 webUrlOwners.set(url,file.id)
 return url
}
function releaseWebMediaUrl(url){
 const owner=webUrlOwners.get(url)
 if(owner!==undefined){
  webUrls.get(owner)?.delete(url)
  if(!webUrls.get(owner)?.size)webUrls.delete(owner)
  webUrlOwners.delete(url)
 }
 URL.revokeObjectURL(url)
}
function releaseWebUrls(){
 for(const urls of webUrls.values())for(const url of urls)URL.revokeObjectURL(url)
 webUrls.clear();webUrlOwners.clear()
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
async function loadLibrary(pick){
 if(!pick)return restoreWebDirectory()
 if(webLoading)return
 webLoading=true
 try{
  if(typeof window.showDirectoryPicker!=='function'){
   webStatus(t("Use Chrome or Edge to access the folder and save its cache."));return
  }
  const dir=await window.showDirectoryPicker({id:'quadrevo-library',mode:'readwrite'})
  const diskCache=await dir.getDirectoryHandle('.quadrevo-cache',{create:true})
  stage.textContent=t("Reading folder…")
  const selected=await scanWebDirectory(dir)
  releaseWebUrls()
  webDirectory=dir;webFiles=selected;cacheFolder=diskCache
  setFolderSelected(true)
  await clearLegacyWebCache()
  if(dir)await rememberWebDirectory(dir)
  pathPanel.hidden=true
  display(selected)
  showWebGallery()
  webStatus(selected.length?t("Library opened"):t("No videos found"))
 }catch(error){
  if(error.name!=='AbortError')webStatus(t("Could not open the folder: ")+error.message)
 }finally{webLoading=false}
}
function choose(){return loadLibrary(true)}
function openPath(event){event.preventDefault();return loadLibrary(true)}
async function refresh(){
 if(!webDirectory)return loadLibrary(true)
 if(webLoading)return
 webLoading=true
 try{
  if(typeof webDirectory.requestPermission==='function' && await webDirectory.requestPermission({mode:'readwrite'})!=='granted'){
   webStatus(t("Grant folder access or choose another folder"));return
  }
  cacheFolder=await webDirectory.getDirectoryHandle('.quadrevo-cache',{create:true})
  await clearLegacyWebCache()
  const selected=await scanWebDirectory(webDirectory)
  releaseWebUrls();webFiles=selected;display(selected)
  showWebGallery();webStatus(t("Library refreshed"))
 }catch(error){webStatus(t("Could not refresh: ")+error.message)}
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
 if(command==='read_metadata_cache'){
  const result={}
  if(!cacheFolder)return result
  await Promise.all(args.names.map(async name=>{
   try{result[name]=JSON.parse(await (await (await cacheFolder.getFileHandle(name)).getFile()).text())}catch{}
  }))
  return result
 }
 if(command==='delete_video'){
  const file=webFiles.find(item=>item.id===args.id),parent=webEntries.get(args.id)
  if(!file||!parent)throw Error(t("This browser cannot delete files from the selected folder."))
  if(webWritePermission && await webWritePermission!=='granted'){
   throw Error(t("Write permission was not granted."))
  }
  await parent.removeEntry(file.name)
  const warnings=[]
  for(const name of args.cacheNames||[]){
   if(!/^[a-f0-9]{64}\.(jpg|gif|json)$/.test(name))continue
   try{await cacheFolder?.removeEntry(name)}catch(error){
    if(error.name!=='NotFoundError')warnings.push(t("Could not remove ")+name)
   }
  }
  webFiles=webFiles.filter(item=>item!==file);webEntries.delete(file.id)
  if(webUrls.has(file.id)){
   for(const url of webUrls.get(file.id))releaseWebMediaUrl(url)
   webUrls.delete(file.id)
  }
  return warnings
 }
 throw Error(t("Operation unavailable in the browser: ")+command)
}
