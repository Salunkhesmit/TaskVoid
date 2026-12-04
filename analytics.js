document.addEventListener("DOMContentLoaded",()=>{
 const target=document.querySelector("[data-analytics]");if(!target)return;
 const tasks=TV_STORE.tasks(),sessions=TV_STORE.sessions(),done=tasks.filter(t=>t.completed).length;
 document.querySelector("[data-analytics-total]").textContent=tasks.length;
 document.querySelector("[data-analytics-done]").textContent=done;
 document.querySelector("[data-analytics-pending]").textContent=tasks.length-done;
 document.querySelector("[data-analytics-sessions]").textContent=sessions.length;
 const mins=sessions.reduce((sum,s)=>sum+(Number(s.minutes)||0),0);document.querySelector("[data-analytics-minutes]").textContent=mins;
 const st=document.querySelector("[data-analytics-streak]");if(st)st.textContent=TV_STATS.streak();
 const ctx=document.querySelector("#productivityChart");
 if(ctx&&window.Chart){const days=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);days.push(TV_DATE.key(d));}
  const values=days.map(day=>sessions.filter(s=>TV_DATE.key(new Date(s.date))===day).reduce((sum,s)=>sum+s.minutes,0));
  new Chart(ctx,{type:"bar",data:{labels:days.map(d=>new Date(d+"T12:00:00").toLocaleDateString(undefined,{weekday:"short"})),datasets:[{label:"Focus minutes",data:values,backgroundColor:"rgba(167,139,250,.6)",borderColor:"#a78bfa",borderRadius:4}]},options:{responsive:true,plugins:{legend:{display:false}},scales:{x:{grid:{display:false},ticks:{color:"#85858c"}},y:{beginAtZero:true,grid:{color:"rgba(128,128,128,.18)"},ticks:{color:"#85858c"}}}}});
 }
});
