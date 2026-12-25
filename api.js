let token=sessionStorage.getItem("gm-session") || "";
async function request(path, data, method=data===undefined?"GET":"POST"){
  const headers={"Content-Type":"application/json"};
  if(token) headers.Authorization="Bearer "+token;
  const response=await fetch("/api/"+path,{method,headers,body:JSON.stringify(data),cache:"no-store"});
  if(response.status===401){
    sessionStorage.removeItem("gm-session");
    location.reload();
    throw Error("Sign in again.");
  }
  const result=await response.json();
  if(!response.ok) throw Error(result.error || "Server unavailable. Reconnect and retry.");
  return result;
}
export const api={
  async signIn(){
    const box=document.getElementById("access");
    if(token) return;
    box.showModal();
    box.oncancel=e=>e.preventDefault();
    await new Promise(resolve=>{
      const form=box.querySelector("form");
      form.onsubmit=async e=>{
        e.preventDefault();
        if(form.busy)return;
        form.busy=true;
        try{
          const r=await request(e.submitter?.value||"login",Object.fromEntries(new FormData(form)));
          token=r.token;
          sessionStorage.setItem("gm-session",token);
          form.reset();
          box.close();
          resolve();
        }catch(err){box.querySelector("output").textContent=err.message}
        finally{form.busy=false}
      };
    });
  },
  async exit(remove=false){
    await request(remove?"account":"logout",{});
    sessionStorage.removeItem("gm-session");
    location.reload();
  },
  getHealth:()=>request("health"),
  getVehicles:()=>request("vehicles"),
  addVehicle:d=>request("vehicles",d),
  connectVehicle:id=>request("vehicles/"+id+"/connect",{}),
  deleteVehicle:id=>request("vehicles/"+id,undefined,"DELETE"),
  getRides:()=>request("rides"),
  getRideDetail:id=>request("rides/"+id),
  startRide:d=>request("rides/start",d),
  logPothole:(id,d)=>request("rides/"+id+"/potholes",d),
  endRide:(id,d)=>request("rides/"+id+"/end",d),
  deleteRide:id=>request("rides/"+id,undefined,"DELETE"),
  getPotholes:f=>request("potholes?"+new URLSearchParams(f)),
  getClaims:()=>request("claims"),
  submitClaim:d=>request("claims/submit",d),
  getSummary:()=>request("summary")
};
