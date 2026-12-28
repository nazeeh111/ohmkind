// The physical scene illustrations follow the application in the offline file.
// Decode individual images only if a visible scene asks for them.
const artworkWantedBG=new Set(),artworkSetBG=new Set()
let artworkStoreBG=null
function bindArtworkBG(key){
 if(!photoLibraryF)return
 if(artworkSetBG.has(key))return
 if(!photosF[key]?.data){artworkWantedBG.add(key);return}
 try{
    const image=document.createElementNS('http://www.w3.org/2000/svg','image')
    image.setAttribute('id','ohm-sample-'+key)
    image.setAttribute('width','1');image.setAttribute('height','1')
    image.setAttribute('preserveAspectRatio','none')
    image.setAttributeNS('http://www.w3.org/1999/xlink','xlink:href',photosF[key].data)
    image.addEventListener('error',()=>{photoLibraryF=false},{once:true})
    artworkStoreBG.appendChild(image)
    artworkSetBG.add(key)
 }catch{photoLibraryF=false}
}
function acceptArtworkBG(data){
 const values=JSON.parse(data)
 const keys=Object.keys(photosF)
 if(keys.length!==Object.keys(values).length||!keys.every(key=>typeof values[key]==='string'&&values[key].startsWith('data:image/jpeg;base64,')))throw Error('Incomplete illustrations. Reopen the complete offline file.')
 for(const key of keys)photosF[key].data=values[key]
 for(const key of artworkWantedBG)bindArtworkBG(key)
 artworkWantedBG.clear()
}
function beginArtworkBG(paint){
 if(typeof document==='undefined'||typeof document.addEventListener!=='function')return
 artworkStoreBG=document.getElementById('ohm-photo-defs')
 photoLibraryF=!!artworkStoreBG&&typeof document.createElementNS==='function'&&typeof window.SVGUseElement!=='undefined'
 const load=()=>{
    const bank=document.getElementById('benchguide-illustrations')
    if(!bank)return
    try{
       acceptArtworkBG(bank.textContent)
       bank.remove()
       if(!photoLibraryF)paint()
    }catch(e){
       const notice=document.getElementById('bg-media-warning')
       if(notice)notice.hidden=false
    }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',load,{once:true})
 else load()
}
