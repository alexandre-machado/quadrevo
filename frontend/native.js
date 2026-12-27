const {invoke, convertFileSrc}=window.__TAURI__.core
let cacheFolder=null
let loading=false
async function loadLibrary(choose,folderPath=null){
 if(loading)return
 loading=true
 try{
  stage.textContent=choose?"Aguardando seleção de pasta…":"Procurando vídeos nas subpastas…"
  const collection=await invoke("library",{choose,folderPath})
  if(!collection){
   stage.textContent=files.length?"Seleção cancelada":"Escolha uma pasta de vídeos"
   return
  }
  pathPanel.hidden=true
  folderInput.value=""
  if(modal.open)modal.close()
  cacheFolder=collection.cache?{
   keys:()=>invoke("cache_names"),
   getFileHandle:async(name,options)=>({
    name,
    getFile:async()=>new Blob([await invoke("read_cache",{name})],{type:name.endsWith(".jpg")?"image/jpeg":"image/gif"}),
    createWritable:async()=>({
     write:async blob=>invoke("write_cache",await blob.arrayBuffer(),{headers:{"x-cache-name":name}}),
     close:async()=>{}
    })
   })
  }:null
  display(collection.videos.map(video=>({
   ...video,
   type:"video/local",
   webkitRelativePath:video.relative,
   slice:(start,end)=>({arrayBuffer:()=>invoke("read_video",{id:video.id,start,length:Math.max(0,Math.min(end,video.size)-start)})})
  })))
 }catch(error){
  warn("Falha ao abrir biblioteca",error)
  stage.textContent="Não foi possível abrir a pasta. Verifique o caminho e as permissões."
  pathPanel.hidden=false
 }finally{loading=false}
}

function choose(){
 pathPanel.hidden=!pathPanel.hidden
 if(!pathPanel.hidden)folderInput.focus()
}
function openPath(event){
 event.preventDefault()
 const path=folderInput.value.trim().replace(/^"|"$/g,"")
 if(path)loadLibrary(true,path)
}
function refresh(){if(files.length)return loadLibrary(false);pathPanel.hidden=false;folderInput.focus()}
function source(file){return convertFileSrc(file.path)}
