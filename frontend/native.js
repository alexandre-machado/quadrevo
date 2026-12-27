const {invoke, convertFileSrc}=window.__TAURI__.core
let cacheFolder=null
let loading=false
async function loadLibrary(choose,folderPath=null){
 if(loading)return
 loading=true
 try{
  stage.textContent=choose?t("Waiting for folder selection…"):t("Searching subfolders for videos…")
  const collection=await invoke("library",{choose,folderPath})
  if(!collection){
   stage.textContent=files.length?t("Selection canceled"):t("Choose a video folder")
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
  setFolderSelected(true)
  display(collection.videos.map(video=>({
   ...video,
   type:"video/local",
   webkitRelativePath:video.relative,
   slice:(start,end)=>({arrayBuffer:()=>invoke("read_video",{id:video.id,start,length:Math.max(0,Math.min(end,video.size)-start)})})
  })))
 }catch(error){
  warn("Falha ao abrir biblioteca",error)
  stage.textContent=t("Could not open the folder. Check the path and permissions.")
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
function refresh(){if(!document.getElementById("removeFolder").hidden)return loadLibrary(false);pathPanel.hidden=false;folderInput.focus()}
async function forgetFolder(){
 if(loading)return
 await invoke("forget_library")
 await clearGallery()
 pathPanel.hidden=true
}
function source(file){return convertFileSrc(file.path)}
