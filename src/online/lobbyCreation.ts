// A disconnected dungeon client can leave its presence behind in the lobby.
export async function createFromLobby<T>(
  send:(action:string,payload?:Record<string,unknown>)=>Promise<T>,
  payload:Record<string,unknown>,
  active:()=>boolean
):Promise<T>{
  try{return await send('create_character',payload)}
  catch(error){
    // Only this explicit rejection guarantees no character was saved.
    if(!(error instanceof Error)||error.message!=='町へ戻って操作してください。'||!active())throw error;
    await send('leave');
    if(!active())throw error;
    return send('create_character',payload);
  }
}
