// All derived video data is stored in the selected directory's .quadrevo-cache.
// There is deliberately no IndexedDB or localStorage fallback for video data.
async function indexCache(items){
 if(!cacheFolder)throw Error('Pasta de cache indisponível')
 const names=new Set()
 for await(const entry of cacheFolder.values())if(entry.kind==='file')names.add(entry.name)
 const keys=items.map(posterId),hits=new Set()
 for(let i=0;i<keys.length;i+=32){
  const batch=keys.slice(i,i+32),hashed=await Promise.all(batch.map(diskName))
  batch.forEach((key,index)=>{if(names.has(hashed[index]))hits.add(key)})
 }
 return hits
}
async function readCache(key){
 if(!cacheFolder)return null
 try{return await (await cacheFolder.getFileHandle(await diskName(key))).getFile()}
 catch(error){if(error.name==='NotFoundError')return null;throw error}
}
async function saveCache(key,blob){
 if(blockedCacheKeys.has(key))return
 const write=writeCacheData(key,blob)
 cacheWrites.set(key,write)
 try{await write}finally{if(cacheWrites.get(key)===write)cacheWrites.delete(key)}
}
async function writeCacheData(key,blob){
 if(!cacheFolder)throw Error('Pasta de cache indisponível')
 const handle=await cacheFolder.getFileHandle(await diskName(key),{create:true})
 const stream=await handle.createWritable()
 try{await stream.write(blob);await stream.close()}
 catch(error){try{await stream.abort()}catch{};throw error}
}
