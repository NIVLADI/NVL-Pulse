// Keep the encrypted credential in SillyTavern and the wrapping key on this device.
const slot='nvl-pulse-v1'
async function deviceKey(create){
 let raw=localStorage.getItem(slot+'-device')
 if(!raw&&create){
 raw=JSON.stringify([...crypto.getRandomValues(new Uint8Array(32))])
 localStorage.setItem(slot+'-device',raw)
 }
 if(!raw)throw Error('device')
 return crypto.subtle.importKey('raw',new Uint8Array(JSON.parse(raw)),'AES-GCM',false,['encrypt','decrypt'])
}
const params=(url,iv)=>({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(url)})
export async function storeKey(storage,url,key){
 if(!key){storage?.removeItem(slot);return}
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const sealed=await crypto.subtle.encrypt(params(url,iv),await deviceKey(true),new TextEncoder().encode(key))
 storage.setItem(slot,JSON.stringify({iv:[...iv],data:[...new Uint8Array(sealed)]}))
}
export async function restoreKey(storage,url){
 const saved=storage?.getItem(slot)
 if(!saved)return ''
 const {iv,data}=JSON.parse(saved)
 const value=await crypto.subtle.decrypt(params(url,new Uint8Array(iv)),await deviceKey(false),new Uint8Array(data))
 return new TextDecoder().decode(value)
}
