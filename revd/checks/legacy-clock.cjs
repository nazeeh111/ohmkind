// Isolate only the old C serial fixture from host scheduling, leaving the real HTML,
// real application timers and separately supplied stale-age assertions unchanged.
// Its three queued test frames are intended to represent 50 ms observations.
if(process.argv[1]?.endsWith('/revc/checks/link.cjs')){
 let tick=0
 Object.defineProperty(globalThis,'performance',{value:{now:()=>{tick+=50;return tick}},configurable:true})
}
