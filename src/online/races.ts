export const races=[
 {id:'human',name:'ヒューマン',hair:'brown',trait:'人間族'},
 {id:'drake',name:'ドレイク',hair:'red',trait:'竜血族'},
 {id:'lunar',name:'ルナ',hair:'silver',trait:'月兎族'},
 {id:'prism',name:'プリズム',hair:'blue',trait:'星晶族'},
 {id:'shade',name:'シェイド',hair:'black',trait:'影人族'},
] as const;
export type Race=typeof races[number]['id'];
export const raceOf=(id?:string)=>races.find(r=>r.id===id)??races[0];
