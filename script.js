const STORAGE_KEY = "taskflow_ayman_tasks_v1";
let tasks = loadTasks();
let currentView = "all";
let currentCategory = null;
let toastTimer;
const $ = (id) => document.getElementById(id);

function loadTasks() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch { return []; }
}
function saveTasks() { localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)); }
function makeId() { return (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random())); }
function dateOnly(date) { const d = new Date(date); d.setHours(0,0,0,0); return d; }
function localISO(date = new Date()) {
  const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return d.toISOString().slice(0,10);
}
function formatDate(value) {
  if (!value) return "No due date";
  return new Intl.DateTimeFormat("en-GB", {day:"2-digit", month:"short", year:"numeric"}).format(new Date(value + "T00:00:00"));
}
function showToast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}
function isOverdue(task) { return !task.completed && task.dueDate && dateOnly(task.dueDate) < dateOnly(new Date()); }
function isToday(task) { return task.dueDate === localISO(); }
function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}
function setHeader() {
  const names = {all:"Dashboard",today:"Today",upcoming:"Upcoming",completed:"Completed"};
  const title = currentCategory || names[currentView] || "Dashboard";
  $("breadcrumbTitle").textContent = title;
  $("listHeading").textContent = currentCategory ? `${currentCategory} tasks` : (names[currentView] === "Dashboard" ? "Your tasks" : names[currentView] + " tasks");
  $("pageTitle").innerHTML = `${greeting()}, Ayman <span>✦</span>`;
}
function getVisibleTasks() {
  const search = $("searchInput").value.trim().toLowerCase();
  const priority = $("priorityFilter").value;
  const category = $("categoryFilter").value;
  return tasks.filter(task => {
    if (currentCategory && task.category !== currentCategory) return false;
    if (currentView === "today" && !isToday(task)) return false;
    if (currentView === "upcoming" && (task.completed || !task.dueDate || task.dueDate < localISO())) return false;
    if (currentView === "completed" && !task.completed) return false;
    if (currentView !== "completed" && currentView !== "all" && task.completed) return false;
    if (search && !(task.title + " " + task.description).toLowerCase().includes(search)) return false;
    if (priority !== "All" && task.priority !== priority) return false;
    if (category !== "All" && task.category !== category) return false;
    return true;
  }).sort((a,b) => Number(a.completed)-Number(b.completed) || a.dueDate.localeCompare(b.dueDate) || (a.createdAt-b.createdAt));
}
function renderStats() {
  const total = tasks.length, completed = tasks.filter(t=>t.completed).length;
  const pending = total - completed, overdue = tasks.filter(isOverdue).length;
  $("totalCount").textContent = total;
  $("completedCount").textContent = completed;
  $("pendingCount").textContent = pending;
  $("overdueCount").textContent = overdue;
  const percent = total ? Math.round(completed/total*100) : 0;
  $("progressPercent").textContent = percent + "%";
  $("progressRing").style.background = `conic-gradient(var(--purple) ${percent*3.6}deg, #eeeff6 0deg)`;
  $("progressCaption").textContent = total ? `${completed} of ${total} tasks completed. Keep going!` : "Your progress will appear here.";
}
function renderTasks() {
  const list = $("taskList"), visible = getVisibleTasks();
  list.innerHTML = "";
  $("visibleCount").textContent = `${visible.length} ${visible.length===1?"task":"tasks"}`;
  $("emptyState").style.display = visible.length ? "none" : "block";
  visible.forEach(task => {
    const row = document.createElement("article"); row.className = "task-row";
    const check = document.createElement("input"); check.type="checkbox"; check.className="task-check"; check.checked=task.completed; check.setAttribute("aria-label","Mark task completed");
    check.addEventListener("change",()=>toggleTask(task.id));
    const body = document.createElement("div");
    const title = document.createElement("p"); title.className = "task-title" + (task.completed?" done":""); title.textContent=task.title;
    body.appendChild(title);
    if (task.description) { const desc=document.createElement("p");desc.className="task-desc";desc.textContent=task.description;body.appendChild(desc); }
    const meta=document.createElement("div");meta.className="task-meta";
    const cat=document.createElement("span");cat.className="pill";cat.textContent=task.category;
    const pri=document.createElement("span");pri.className=`pill priority-${task.priority.toLowerCase()}`;pri.textContent=task.priority+" priority";
    const due=document.createElement("span");due.textContent="Due "+formatDate(task.dueDate);if(isOverdue(task))due.className="overdue-text";
    meta.append(cat,pri,due);body.appendChild(meta);
    const actions=document.createElement("div");actions.className="task-actions";
    const edit=document.createElement("button");edit.textContent="✎";edit.title="Edit task";edit.setAttribute("aria-label","Edit task");edit.addEventListener("click",()=>openModal(task));
    const del=document.createElement("button");del.textContent="×";del.title="Delete task";del.setAttribute("aria-label","Delete task");del.addEventListener("click",()=>deleteTask(task.id));
    actions.append(edit,del);row.append(check,body,actions);list.appendChild(row);
  });
}
function renderReminders() {
  const box=$("reminderList");box.innerHTML="";
  const upcoming=tasks.filter(t=>!t.completed && t.dueDate && t.dueDate>=localISO()).sort((a,b)=>a.dueDate.localeCompare(b.dueDate)).slice(0,4);
  if(!upcoming.length){box.innerHTML='<p class="hint">No upcoming reminders. Add a due date to a task to see it here.</p>';return;}
  upcoming.forEach(t=>{
    const item=document.createElement("div");item.className="reminder-item";
    const dot=document.createElement("i");dot.className="reminder-dot";
    const text=document.createElement("div");const strong=document.createElement("strong");strong.textContent=t.title;
    const small=document.createElement("small");small.textContent=(isToday(t)?"Due today":`Due ${formatDate(t.dueDate)}`)+(t.reminderMinutes?` · Reminder set`:"");
    text.append(strong,small);item.append(dot,text);box.appendChild(item);
  });
}
function render() { setHeader();renderStats();renderTasks();renderReminders(); }
function openModal(task=null) {
  $("taskForm").reset();$("taskId").value=task?.id||"";
  $("modalTitle").textContent=task?"Edit task":"Create a task";
  $("taskTitle").value=task?.title||"";$("taskDescription").value=task?.description||"";
  $("taskCategory").value=task?.category||"Study";$("taskPriority").value=task?.priority||"Medium";
  $("taskDue").value=task?.dueDate||localISO();$("taskReminder").value=String(task?.reminderMinutes||0);
  $("modalBackdrop").hidden=false;$("taskTitle").focus();
}
function closeModal(){ $("modalBackdrop").hidden=true; }
function toggleTask(id) {
  const task=tasks.find(t=>t.id===id);if(!task)return;
  task.completed=!task.completed;task.completedAt=task.completed?Date.now():null;
  saveTasks();render();showToast(task.completed?"Task completed. Great work!":"Task moved back to pending.");
}
function deleteTask(id) {
  if(!confirm("Delete this task? This action cannot be undone."))return;
  tasks=tasks.filter(t=>t.id!==id);saveTasks();render();showToast("Task deleted.");
}
$("taskForm").addEventListener("submit",e=>{
  e.preventDefault();
  const id=$("taskId").value;
  const data={title:$("taskTitle").value.trim(),description:$("taskDescription").value.trim(),category:$("taskCategory").value,priority:$("taskPriority").value,dueDate:$("taskDue").value,reminderMinutes:Number($("taskReminder").value)};
  if(!data.title||!data.dueDate){showToast("Please complete the required fields.");return;}
  if(id){const task=tasks.find(t=>t.id===id);if(task)Object.assign(task,data);}
  else tasks.push({id:makeId(),...data,completed:false,createdAt:Date.now(),notified:false});
  saveTasks();closeModal();render();showToast(id?"Task updated.":"Task added successfully.");
});
$("openAdd").addEventListener("click",()=>openModal());
$("emptyAdd").addEventListener("click",()=>openModal());
$("closeModal").addEventListener("click",closeModal);
$("cancelModal").addEventListener("click",closeModal);
$("modalBackdrop").addEventListener("click",e=>{if(e.target===$("modalBackdrop"))closeModal();});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal();});
$("searchInput").addEventListener("input",renderTasks);
$("priorityFilter").addEventListener("change",renderTasks);
$("categoryFilter").addEventListener("change",renderTasks);
document.querySelectorAll("[data-view]").forEach(btn=>btn.addEventListener("click",()=>{
  currentView=btn.dataset.view;currentCategory=null;
  document.querySelectorAll(".nav-item").forEach(x=>x.classList.remove("active"));btn.classList.add("active");
  $("categoryFilter").value="All";render();
}));
document.querySelectorAll("[data-category]").forEach(btn=>btn.addEventListener("click",()=>{
  currentCategory=btn.dataset.category;currentView="all";
  document.querySelectorAll(".nav-item").forEach(x=>x.classList.remove("active"));btn.classList.add("active");
  $("categoryFilter").value="All";render();
}));
$("notifyBtn").addEventListener("click",async()=>{
  if(!("Notification" in window)){showToast("This browser does not support notifications.");return;}
  const result=await Notification.requestPermission();
  showToast(result==="granted"?"Notifications enabled.":"Notification permission was not granted.");
});
$("mobileMenu").addEventListener("click",()=>$("sidebar").classList.toggle("open"));
function checkReminders() {
  if(!("Notification" in window)||Notification.permission!=="granted")return;
  const now=Date.now();
  tasks.forEach(task=>{
    if(task.completed||!task.dueDate||!task.reminderMinutes||task.notified)return;
    const due=new Date(task.dueDate+"T09:00:00").getTime();
    const trigger=due-task.reminderMinutes*60000;
    if(now>=trigger&&now<=due+60*60000){
      new Notification("TaskFlow reminder",{body:`${task.title} · Due ${formatDate(task.dueDate)}`});
      task.notified=true;saveTasks();
    }
  });
}
$("todayDate").textContent=new Intl.DateTimeFormat("en-GB",{weekday:"short",day:"2-digit",month:"short"}).format(new Date());
$("year").textContent=new Date().getFullYear();
render();checkReminders();setInterval(checkReminders,60000);
