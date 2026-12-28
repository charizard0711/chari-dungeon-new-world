type Ink=CanvasRenderingContext2D;
type Sheets=HTMLImageElement[]|undefined;
type Cells={x:number;y:number}[];
export function sky(c:Ink,sheets:Sheets,w:number,h:number,bx:number,by:number,x:number,y:number,cells:Cells,t:number,age:number,simple:boolean):void;
export function strike(c:Ink,sheets:Sheets,cells:Cells,t:number,simple:boolean):void;
