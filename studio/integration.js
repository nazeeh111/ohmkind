// Inductor branch currents have a negative dynamic diagonal in this MNA
// formulation. First-order stepping can bias the initial voltage when
// L/R is close to the sample interval. Integrate two complete histories
// and cancel their leading time-step error only at the output. No corrected
// observation becomes a state or an input to either implicit solver.
function transitionD(sys,delta,steps=1024,all=false){
 const coarse=implicitD(sys,delta,steps,all)
 const inductive=sys.m.dynamic.some((row,i)=>i>=sys.m.names.length&&row[i]<0)
 // Preserve the explicit low-resolution study schedules and the 2^20 cap.
 if(!inductive||steps<1024||steps>2**19)return coarse
 const fine=implicitD(sys,delta,2*steps,all)
 const correct=(a,b)=>{
    const z=b+(b-a)
    requireBG(finite(z)&&Math.abs(z)<1e12,'Unstable model or excessive dynamic range.')
    return z
 }
 return v=>{
    const lo=coarse(v),hi=fine(v)
    if(!all)return correct(lo,hi)
    for(let i=0;i<hi.length;i++)hi[i]=correct(lo[i],hi[i])
    return hi
 }
}
