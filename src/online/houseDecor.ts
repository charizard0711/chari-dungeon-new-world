export const fixedDecor=['bed','bed-luxe','desk','desk-luxe','desk-chair','bookcase','crystal','plant','sofa','piano','rug','exit'];
export function furnitureBounds(key:string,area:{x:number;y:number;w:number;h:number},ratio:number) {
 const {x,y,w,h}=area;
 const height=Math.min(h+(key==='bookcase'?.9:key==='stool'?.12:1.05),(w+.09)/ratio,y+h-.08);
 const width=height*ratio;
 return {left:x+(w-width)/2,top:y+h-height-.04,width,height};
}
